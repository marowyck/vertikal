import type { FastifyInstance, preHandlerAsyncHookHandler } from 'fastify';
import { z } from 'zod';
import { AppError } from '../../../shared/errors.ts';
import type { TemplateRegistry } from '../../catalog/index.ts';
import { type CreateVideos, toFieldErrors } from '../application/create-videos.ts';
import type { GetVideo } from '../application/get-video.ts';
import { batchSchemas, createSchemas, getSchemas } from './openapi.ts';

export const MAX_BATCH = 100;

const videoRequest = z.strictObject({ template: z.string().max(100), data: z.unknown(), webhookUrl: z.string().max(2048).optional() });
const batchRequest = z.strictObject({ videos: z.array(videoRequest).min(1).max(MAX_BATCH) });
const idempotencyKey = z.string().regex(/^[\x21-\x7e]{1,255}$/).optional();
const videoId = z.uuid();

function parse<T>(schema: z.ZodType<T>, value: unknown, path: string[] = []): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new AppError('validation_failed', 'Some fields are invalid', toFieldErrors(result.error, path));
  return result.data;
}

export interface VideoRoutesOptions {
  templates: TemplateRegistry;
  createVideos: CreateVideos;
  getVideo: GetVideo;
  authenticate: preHandlerAsyncHookHandler;
}

export async function videoRoutes(app: FastifyInstance, options: VideoRoutesOptions): Promise<void> {
  const { templates, createVideos, getVideo, authenticate } = options;
  // Before the body is read: strangers do not get to upload megabytes.
  app.addHook('onRequest', authenticate);

  app.post('/v1/videos', { schema: createSchemas(templates), bodyLimit: 64 * 1024 }, async (request, reply) => {
    const body = parse(videoRequest, request.body);
    const key = parse(idempotencyKey, request.headers['idempotency-key'], ['Idempotency-Key']);
    const { videos, replayed } = await createVideos.execute(request.caller, [body], { idempotencyKey: key, batch: false });
    if (replayed) reply.header('Idempotency-Replayed', 'true');
    return reply.code(202).header('Location', `/v1/videos/${videos[0]!.id}`).send(videos[0]);
  });

  app.post('/v1/videos/batch', { schema: batchSchemas(), bodyLimit: 2 * 1024 * 1024 }, async (request, reply) => {
    const body = parse(batchRequest, request.body);
    const key = parse(idempotencyKey, request.headers['idempotency-key'], ['Idempotency-Key']);
    const { videos, replayed } = await createVideos.execute(request.caller, body.videos, { idempotencyKey: key, batch: true });
    if (replayed) reply.header('Idempotency-Replayed', 'true');
    return reply.code(202).send({ videos });
  });

  app.get<{ Params: { id: string } }>('/v1/videos/:id', { schema: getSchemas }, async (request, reply) => {
    const id = videoId.safeParse(request.params.id);
    if (!id.success) throw new AppError('not_found', 'Video not found');
    reply.header('Cache-Control', 'no-store');
    return getVideo.execute(request.caller.clientId, id.data);
  });
}
