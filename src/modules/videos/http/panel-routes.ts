import type { FastifyInstance, onRequestAsyncHookHandler } from 'fastify';
import { parseInput } from '../../../shared/validation.ts';
import type { PanelVideos } from '../application/panel-videos.ts';
import { idOf, listQuery } from './routes.ts';

type ById = { Params: { id: string } };

export async function videoPanelRoutes(app: FastifyInstance, { videos, member }: { videos: PanelVideos; member: onRequestAsyncHookHandler }): Promise<void> {
  app.addHook('onRequest', member);
  app.get('/videos', async ({ caller, query }) => videos.list(caller.clientId, parseInput(listQuery, query)));
  app.get<ById>('/videos/:id/request', async ({ caller, params }) => videos.request(caller.clientId, idOf(params)));
  app.get<ById>('/videos/:id/file', async ({ caller, params }, reply) => reply.redirect(await videos.download(caller.clientId, idOf(params), 'video')));
  app.get<ById>('/videos/:id/cover', async ({ caller, params }, reply) => reply.redirect(await videos.download(caller.clientId, idOf(params), 'cover')));
}
