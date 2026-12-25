import type { FastifyInstance, onRequestAsyncHookHandler } from 'fastify';
import { z } from 'zod';
import { AppError } from '../../../shared/errors.ts';
import { parseInput } from '../../../shared/validation.ts';
import type { RateLimiter } from '../../access/index.ts';
import { type Batches, MAX_BATCH_TOTAL } from '../application/batches.ts';
import type { PanelVideos } from '../application/panel-videos.ts';
import { idOf, listQuery, MAX_BATCH, videoRequest } from './routes.ts';

type ById = { Params: { id: string } };
const ZIPS_PER_MINUTE = 6;

const part = z.array(videoRequest.omit({ webhookUrl: true })).min(1).max(MAX_BATCH);
const opening = z.strictObject({ name: z.string().trim().min(1).max(120), total: z.int().min(1).max(MAX_BATCH_TOTAL) });
const addition = z.strictObject({ offset: z.int().min(0).max(MAX_BATCH_TOTAL), videos: part });

export interface VideoPanelOptions {
  videos: PanelVideos;
  batches: Batches;
  limiter: RateLimiter;
  member: onRequestAsyncHookHandler;
}

export async function videoPanelRoutes(app: FastifyInstance, { videos, batches, limiter, member }: VideoPanelOptions): Promise<void> {
  app.addHook('onRequest', member);
  app.get('/videos', async ({ caller, query }) => videos.list(caller.clientId, parseInput(listQuery.extend({ batch: z.uuid().optional() }), query)));
  app.get<ById>('/videos/:id/request', async ({ caller, params }) => videos.request(caller.clientId, idOf(params)));
  app.get<ById>('/videos/:id/file', async ({ caller, params }, reply) => reply.redirect(await videos.download(caller.clientId, idOf(params), 'video')));
  app.get<ById>('/videos/:id/cover', async ({ caller, params }, reply) => reply.redirect(await videos.download(caller.clientId, idOf(params), 'cover')));

  const bodyLimit = 2 * 1024 * 1024;
  app.get('/batches', async ({ caller }) => ({ batches: await batches.list(caller.clientId) }));
  app.post('/batches/check', { bodyLimit }, async ({ caller, body }) => ({ fields: await batches.check(caller.clientId, parseInput(z.strictObject({ videos: part }), body).videos) }));
  app.put<ById>('/batches/:id', async ({ caller, params, body }, reply) => {
    const { name, total } = parseInput(opening, body);
    await batches.open(caller.clientId, idOf(params), name, total);
    return reply.code(204).send();
  });
  app.post<ById>('/batches/:id/videos', { bodyLimit }, async ({ caller, params, body }, reply) => {
    const { offset, videos: requests } = parseInput(addition, body);
    return reply.code(202).send({ videos: await batches.add(caller, idOf(params), offset, requests) });
  });
  app.get<ById>('/batches/:id', async ({ caller, params }) => batches.get(caller.clientId, idOf(params)));
  app.get<ById>('/batches/:id/zip', async ({ caller, params }, reply) => {
    if (!(await limiter.hit(`zip:${caller.clientId}`, ZIPS_PER_MINUTE)).allowed) throw new AppError('rate_limited', 'Too many downloads. Wait a minute');
    const { name, stream } = await batches.zip(caller.clientId, idOf(params));
    return reply.header('Content-Type', 'application/zip').header('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(name)}`).send(stream);
  });
}
