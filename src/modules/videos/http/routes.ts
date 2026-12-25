import type { FastifyInstance, preHandlerAsyncHookHandler } from 'fastify';
import { z } from 'zod';
import { AppError } from '../../../shared/errors.ts';
import type { RateLimiter } from '../../access/index.ts';
import { ASPECT_RATIOS, type TemplateRegistry } from '../../catalog/index.ts';
import type { CreateVideos } from '../application/create-videos.ts';
import type { EraseVideos } from '../application/erase-videos.ts';
import type { GetVideo } from '../application/get-video.ts';
import type { ListVideos } from '../application/list-videos.ts';
import type { PreviewVideo } from '../application/preview-video.ts';
import { toFieldErrors } from '../application/request-validator.ts';
import { VIDEO_STATUSES } from '../domain/video.ts';
import { batchSchemas, createSchemas, deleteSchemas, getSchemas, listSchemas, previewSchemas } from './openapi.ts';

export const MAX_BATCH = 100;

const previewRequest = z.strictObject({ template: z.string().max(100), data: z.unknown(), format: z.enum(ASPECT_RATIOS).optional() });
const videoRequest = previewRequest.extend({ webhookUrl: z.string().max(2048).optional() });
const batchRequest = z.strictObject({ videos: z.array(videoRequest).min(1).max(MAX_BATCH) });
const listQuery = z.strictObject({
  status: z.enum(VIDEO_STATUSES).optional(), template: z.string().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20), cursor: z.string().max(200).optional(),
});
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
  listVideos: ListVideos;
  eraseVideos: EraseVideos;
  previewVideo: PreviewVideo;
  limiter: RateLimiter;
  previewsPerMinute: number;
  authenticate: preHandlerAsyncHookHandler;
}

export async function videoRoutes(app: FastifyInstance, options: VideoRoutesOptions): Promise<void> {
  const { templates, createVideos, getVideo, listVideos, eraseVideos, previewVideo, limiter, previewsPerMinute, authenticate } = options;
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

  app.get('/v1/videos', { schema: listSchemas }, async (request, reply) => {
    const filters = parse(listQuery, request.query);
    reply.header('Cache-Control', 'no-store');
    return listVideos.execute(request.caller.clientId, filters);
  });

  const idOf = (params: { id: string }) => {
    const id = videoId.safeParse(params.id);
    if (!id.success) throw new AppError('not_found', 'Video not found');
    return id.data;
  };

  app.get<{ Params: { id: string } }>('/v1/videos/:id', { schema: getSchemas }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    return getVideo.execute(request.caller.clientId, idOf(request.params));
  });

  app.delete<{ Params: { id: string } }>('/v1/videos/:id', { schema: deleteSchemas }, async (request, reply) => {
    await eraseVideos.delete(request.caller.clientId, idOf(request.params));
    return reply.code(204).send();
  });

  app.post('/v1/previews', { schema: previewSchemas(templates), bodyLimit: 64 * 1024 }, async (request, reply) => {
    const body = parse(previewRequest, request.body);
    const rate = await limiter.hit(`preview:${request.caller.apiKeyId}`, previewsPerMinute);
    if (!rate.allowed) {
      reply.header('Retry-After', rate.resetSeconds);
      throw new AppError('rate_limited', `This key is limited to ${rate.limit} previews per minute`);
    }
    return previewVideo.execute(request.caller, body);
  });
}
