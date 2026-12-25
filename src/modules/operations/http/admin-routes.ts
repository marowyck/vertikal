import type { FastifyInstance, FastifyRequest, onRequestAsyncHookHandler } from 'fastify';
import { z } from 'zod';
import type { Queryable } from '../../../shared/database.ts';
import { AppError } from '../../../shared/errors.ts';
import { parseInput } from '../../../shared/validation.ts';
import type { UsageLedger } from '../../access/index.ts';
import { adminOf, LANGUAGES } from '../../accounts/index.ts';
import type { ClientDesk } from '../application/client-desk.ts';
import type { Actor } from '../domain/event.ts';
import type { HistoryRepository } from '../infrastructure/history-repository.ts';

const MONTHS_SHOWN = 12;
const PAGE = 50;

const limit = z.int().min(0).max(10_000_000);
const email = z.string().trim().max(254).pipe(z.email());
const language = z.enum(LANGUAGES);
const inviteBody = z.strictObject({ name: z.string().trim().min(1).max(100), email, language, live: limit, test: limit });
const ownerBody = z.strictObject({ email, language });
const changeBody = z.strictObject({ live: limit.optional(), test: limit.optional(), suspended: z.boolean().optional() });
const closeBody = z.strictObject({ name: z.string().max(200) });
const historyQuery = z.strictObject({ client: z.uuid().optional(), before: z.string().regex(/^\d{1,18}$/).optional() });

type ById = { Params: { id: string; member: string } };
const idOf = (value: string) => {
  const id = z.uuid().safeParse(value);
  if (!id.success) throw new AppError('not_found', 'Not found');
  return id.data;
};
const actorOf = (request: FastifyRequest): Actor => ({ kind: 'admin', email: adminOf(request).email });

export interface AdminRoutesOptions {
  db: Queryable;
  desk: ClientDesk;
  history: HistoryRepository;
  usage: UsageLedger;
  admin: onRequestAsyncHookHandler;
}

export async function adminRoutes(app: FastifyInstance, { db, desk, history, usage, admin }: AdminRoutesOptions): Promise<void> {
  app.addHook('onRequest', admin);
  app.get('/clients', async () => ({ clients: await desk.list() }));
  app.post('/clients', async (request, reply) => reply.code(201).send(await desk.invite(actorOf(request), parseInput(inviteBody, request.body))));
  app.get<ById>('/clients/:id', async ({ params }) => {
    const id = idOf(params.id);
    return { ...(await desk.get(id)), months: await usage.months(db, id, MONTHS_SHOWN) };
  });
  app.patch<ById>('/clients/:id', async (request, reply) => {
    const id = idOf(request.params.id);
    const { live, test, suspended } = parseInput(changeBody, request.body);
    if (live !== undefined || test !== undefined) await desk.setLimits(actorOf(request), id, { live: live ?? null, test: test ?? null });
    if (suspended !== undefined) await desk.setSuspended(actorOf(request), id, suspended);
    return reply.code(204).send();
  });
  app.post<ById>('/clients/:id/owners', async (request, reply) => {
    const { email: address, language: speaks } = parseInput(ownerBody, request.body);
    return reply.code(201).send(await desk.addOwner(actorOf(request), idOf(request.params.id), address, speaks));
  });
  app.post<ById>('/clients/:id/owners/:member/invitation', async ({ params }) => desk.inviteAgain(idOf(params.id), idOf(params.member)));
  app.post<ById>('/clients/:id/close', async (request, reply) => {
    await desk.close(actorOf(request), idOf(request.params.id), parseInput(closeBody, request.body).name);
    return reply.code(202).send({});
  });
  app.get('/history', async ({ query }) => {
    const { client, before } = parseInput(historyQuery, query);
    const events = await history.list({ clientId: client, before, limit: PAGE + 1 });
    return { events: events.slice(0, PAGE), nextCursor: events.length > PAGE ? events[PAGE - 1]!.id : null };
  });
}
