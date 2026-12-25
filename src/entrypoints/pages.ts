import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import fastifyStatic from '@fastify/static';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { type Language, LANGUAGES } from '../modules/accounts/index.ts';

export const WEB_ROOT = fileURLToPath(new URL('../../web/dist', import.meta.url));

/** From what the person chose, or else from the browser. */
export function languageOf({ cookie = '', 'accept-language': accepted = '' }: FastifyRequest['headers']): Language {
  const chosen = cookie.split('; ').find((pair) => pair.startsWith('language='))?.slice('language='.length);
  const exact = LANGUAGES.find((language) => language === chosen);
  if (exact) return exact;
  // Browsers send them in order of preference.
  for (const tag of accepted.toLowerCase().split(',')) {
    const found = LANGUAGES.find((language) => language.slice(0, 2).toLowerCase() === tag.trim().slice(0, 2));
    if (found) return found;
  }
  return 'en';
}

/** The website, and the pages of the panels. Missing while the site has not been built. */
export async function registerPages(app: FastifyInstance): Promise<void> {
  const hasSite = existsSync(`${WEB_ROOT}/index.html`);
  const inLanguage = (page: string, request: FastifyRequest, reply: FastifyReply, language = languageOf(request.headers)) =>
    reply.header('Vary', 'Accept-Language, Cookie').sendFile(`${page}/${language}.html`);

  if (hasSite) {
    await app.register(fastifyStatic, {
      root: WEB_ROOT, cacheControl: false,
      // Pages always revalidate; their assets carry a version in the address.
      setHeaders: (reply, path) => void reply.header('Cache-Control', path.endsWith('.html') ? 'no-cache' : 'public, max-age=86400'),
    });
    // Every view of a panel has an address, and all of them are the same page.
    for (const panel of ['app', 'admin']) {
      const send = async (request: FastifyRequest, reply: FastifyReply) => {
        if (request.url.startsWith('/app/api/')) return reply.callNotFound();
        return inLanguage(panel, request, reply);
      };
      app.get(`/${panel}`, { schema: { hide: true } }, send);
      app.get(`/${panel}/*`, { schema: { hide: true } }, send);
    }
    // Where these pages were before.
    for (const part of ['docs', 'legal']) {
      app.get<{ Params: { '*': string } }>(`/${part}/pt-br/*`, { schema: { hide: true } }, async ({ params }, reply) => reply.redirect(`/pt-br/${part}/${params['*']}`, 301));
      app.get(`/${part}/pt-br`, { schema: { hide: true } }, async (_request, reply) => reply.redirect(`/pt-br/${part}/`, 301));
    }
  }

  app.setNotFoundHandler((request, reply) => {
    const isPage = hasSite && request.method === 'GET' && !/^\/(v1|app\/api)\//.test(request.url) && request.headers.accept?.includes('text/html');
    if (!isPage) return reply.code(404).send({ error: { code: 'not_found', message: 'Route not found' } });
    const inPath = LANGUAGES.find((language) => request.url.startsWith(`/${language.toLowerCase()}/`));
    return inLanguage('404', request, reply.code(404), inPath);
  });
}
