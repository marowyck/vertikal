import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import Fastify, { type FastifyError, type FastifyRequest } from 'fastify';
import { accountRoutes, memberOf, SessionGuard } from '../modules/accounts/index.ts';
import { accessPanelRoutes, createAuthenticate, usageRoutes } from '../modules/access/index.ts';
import { brandRoutes } from '../modules/brands/index.ts';
import { FORMATS } from '../modules/catalog/index.ts';
import { fileRoutes } from '../modules/files/index.ts';
import { type Action, adminRoutes } from '../modules/operations/index.ts';
import { templateFields, videoPanelRoutes, videoRoutes } from '../modules/videos/index.ts';
import { legalIdentity } from '../shared/config.ts';
import { AppError, type ErrorCode } from '../shared/errors.ts';
import type { Container } from './container.ts';
import { registerPages, WEB_ROOT } from './pages.ts';

const STATUS: Record<ErrorCode, number> = {
  validation_failed: 422, unauthorized: 401, rate_limited: 429, monthly_limit_reached: 402, idempotency_conflict: 409, not_found: 404,
  video_rendering: 409, preview_unavailable: 503, media_blocked: 422, media_unavailable: 422, media_invalid: 422, render_failed: 500,
  account_suspended: 403, forbidden: 403, link_invalid: 400, email_taken: 409, email_unavailable: 503, last_owner: 409,
  file_in_use: 409, storage_full: 507, too_many_brands: 409, too_many_keys: 409,
};

export async function createServer(container: Container) {
  const { config, db, templates, access, limiter, usage, createVideos, getVideo, listVideos, eraseVideos, previewVideo, accounts, signIn, team, brands, fileLibrary, panelVideos, batches, clientDesk, history } = container;
  const guard = new SessionGuard(signIn, access, limiter, config.PUBLIC_URL);
  const app = Fastify({
    logger: { level: config.LOG_LEVEL, redact: ['req.headers.authorization', 'req.headers.cookie'] },
    trustProxy: (_address, hop) => hop < config.TRUSTED_PROXIES,
    routerOptions: { ignoreTrailingSlash: true },
  });

  // JSON Schemas on the routes only feed the documentation. Zod validates, with the same schema the worker trusts.
  app.setValidatorCompiler(() => (value) => ({ value }));
  app.setSerializerCompiler(() => (value) => JSON.stringify(value));

  const storageOrigin = new URL(config.S3_PUBLIC_ENDPOINT ?? config.S3_ENDPOINT).origin;
  app.addHook('onSend', async (request, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff').header('Referrer-Policy', 'strict-origin-when-cross-origin').header('X-Frame-Options', 'DENY');
    if (!request.url.startsWith('/docs/api')) {
      reply.header(
        'Content-Security-Policy',
        `default-src 'self'; media-src 'self' ${storageOrigin}; img-src 'self' data: ${storageOrigin}; style-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`,
      );
    }
  });

  app.setErrorHandler((error: FastifyError | AppError, request, reply) => {
    if (error instanceof AppError) {
      return reply.code(STATUS[error.code]).send({ error: { code: error.code, message: error.message, fields: error.fields } });
    }
    const status = error.statusCode ?? 500;
    if (status < 500) return reply.code(status).send({ error: { code: 'invalid_request', message: error.message } });
    request.log.error({ err: error }, 'unexpected error');
    return reply.code(500).send({ error: { code: 'internal_error', message: 'Something went wrong on our side' } });
  });

  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Vertikal API',
        version: '1.2.0',
        description: 'Send JSON, get an MP4 for Reels, TikTok, Shorts and the feed. Drawn by code: the same request always gives the same video.',
      },
      servers: [{ url: config.PUBLIC_URL }],
      tags: [{ name: 'Templates' }, { name: 'Videos' }, { name: 'Previews' }, { name: 'Files' }, { name: 'Brands' }, { name: 'Account' }],
      components: {
        securitySchemes: {
          apiKey: { type: 'http', scheme: 'bearer', description: 'vk_live_... or vk_test_... Test keys add a watermark.' },
        },
      },
    },
  });
  const hasSite = existsSync(WEB_ROOT);
  await app.register(swaggerUi, {
    routePrefix: '/docs/api', staticCSP: true, uiConfig: { layout: 'BaseLayout' },
    theme: {
      title: 'API reference · Vertikal',
      ...(hasSite ? {
        css: [{ filename: 'reference.css', content: await readFile(`${WEB_ROOT}/assets/reference.css`, 'utf8') }],
        js: [{ filename: 'reference.js', content: await readFile(`${WEB_ROOT}/assets/reference.js`, 'utf8') }],
        favicon: [{ filename: 'icon.png', rel: 'icon', type: 'image/png', sizes: '64x64', content: await readFile(`${WEB_ROOT}/assets/icon.png`) }],
      } : {}),
    },
  });

  // Where the document lived in version 1.0.
  app.get('/docs/json', { schema: { hide: true } }, async () => app.swagger());

  const catalog = templates.all().map((template) => ({
    id: template.id, name: template.name, description: template.description, format: template.format,
    formats: Object.entries(FORMATS).map(([id, { width, height }]) => ({ id, width, height })),
    fields: templateFields(template), example: template.example,
  }));
  app.get('/v1/templates', {
    schema: {
      tags: ['Templates'], summary: 'List templates',
      description: 'Every template with its fields, as JSON Schema, and a working example. Needs no API key.',
      response: {
        200: {
          description: 'Templates', type: 'object',
          properties: {
            templates: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' }, name: { type: 'string' }, description: { type: 'string' },
                  format: { type: 'object', properties: { width: { type: 'integer' }, height: { type: 'integer' }, fps: { type: 'integer' } }, description: 'The default format.' },
                  formats: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, width: { type: 'integer' }, height: { type: 'integer' } } } },
                  fields: { type: 'object', additionalProperties: true }, example: { type: 'object', additionalProperties: true },
                },
              },
            },
          },
        },
      },
    },
  }, async () => ({ templates: catalog }));

  const authenticate = createAuthenticate(access, limiter);
  const videoOptions = { templates, createVideos, getVideo, listVideos, eraseVideos, previewVideo, limiter, previewsPerMinute: config.PREVIEWS_PER_MINUTE };
  await app.register(videoRoutes, { ...videoOptions, authenticate });
  const maxFileBytes = Math.max(config.MAX_IMAGE_MB, config.MAX_AUDIO_MB) * 1024 * 1024;
  await app.register(fileRoutes, { library: fileLibrary, maxBytes: maxFileBytes, authenticate });
  await app.register(brandRoutes, { brands, authenticate });
  await app.register(usageRoutes, { db: db.pool, usage, authenticate });

  // What the pages of the panel use. Not part of the public API.
  const record = (request: FastifyRequest, action: Action, details: Record<string, string | number | null> = {}) => {
    const { email, clientId } = memberOf(request);
    return history.record({ actor: { kind: 'member', email }, action, clientId, details });
  };
  await app.register(async (panel) => {
    panel.addHook('onRoute', (route) => { route.schema = { ...route.schema, hide: true }; });
    panel.addHook('onRequest', guard.sameOrigin);
    panel.addHook('onSend', async (_request, reply) => void reply.header('Cache-Control', 'no-store'));
    await panel.register(accountRoutes, { signIn, team, accounts, guard, limiter, clientName: (id) => access.clientName(id), maxFileBytes, record });
    // The same use cases as the API, for whoever is signed in instead of whoever has a key.
    await panel.register(videoRoutes, { ...videoOptions, authenticate: guard.member });
    await panel.register(fileRoutes, { library: fileLibrary, maxBytes: maxFileBytes, authenticate: guard.member });
    await panel.register(brandRoutes, { brands, authenticate: guard.member });
    await panel.register(usageRoutes, { db: db.pool, usage, authenticate: guard.member });
    await panel.register(videoPanelRoutes, { videos: panelVideos, batches, limiter, member: guard.member });
    await panel.register(accessPanelRoutes, { db: db.pool, access, usage, member: guard.member, owner: guard.owner, record });
    await panel.register(adminRoutes, { prefix: '/admin', db: db.pool, desk: clientDesk, history, usage, admin: guard.admin });
  }, { prefix: '/app/api' });

  app.get('/health', { schema: { hide: true } }, async (_request, reply) => {
    try {
      await Promise.all([container.db.pool.query('SELECT 1'), container.redis.ping()]);
      return { status: 'ok' };
    } catch {
      return reply.code(503).send({ status: 'unavailable' });
    }
  });
  app.get('/site-config.json', { schema: { hide: true } }, async () => ({
    contactEmail: config.CONTACT_EMAIL || null, demoKey: config.PUBLIC_DEMO_KEY || null, legal: legalIdentity(config),
  }));

  await registerPages(app);
  return app;
}
