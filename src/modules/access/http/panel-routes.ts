import type { FastifyInstance, FastifyRequest, onRequestAsyncHookHandler } from 'fastify';
import { z } from 'zod';
import type { Queryable } from '../../../shared/database.ts';
import { AppError } from '../../../shared/errors.ts';
import { parseInput } from '../../../shared/validation.ts';
import { nextPeriodStart, usagePeriod } from '../domain/usage-period.ts';
import type { AccessRepository } from '../infrastructure/access-repository.ts';
import type { UsageLedger } from '../infrastructure/usage-ledger.ts';

const MONTHS_SHOWN = 6;
export const MAX_KEYS = 20;
const REQUESTS_PER_MINUTE = 60;

const keyBody = z.strictObject({
  name: z.string().trim().min(1).max(50), mode: z.enum(['live', 'test']), monthlyLimit: z.int().min(1).max(1_000_000).nullable().default(null),
});

export interface AccessPanelOptions {
  db: Queryable;
  access: AccessRepository;
  usage: UsageLedger;
  /** Establishes the client from the session. */
  member: onRequestAsyncHookHandler;
  /** After `member`: lets only owners through. */
  owner: onRequestAsyncHookHandler;
  /** Keeps what was done, by whom. */
  record(request: FastifyRequest, action: 'key_created' | 'key_revoked' | 'webhook_rotated', details?: Record<string, string | number | null>): Promise<void>;
}

/** Usage, API keys and the webhook secret, for the people of a client. */
export async function accessPanelRoutes(app: FastifyInstance, { db, access, usage, member, owner, record }: AccessPanelOptions): Promise<void> {
  app.get('/usage', { onRequest: member }, async ({ caller: { clientId } }) => {
    const now = new Date();
    const [limits, months] = await Promise.all([access.clientLimits(clientId), usage.months(db, clientId, MONTHS_SHOWN)]);
    const current = months.find(({ month }) => month === usagePeriod(now).slice(0, 7));
    return {
      live: { used: current?.live ?? 0, limit: limits?.live ?? 0 }, test: { used: current?.test ?? 0, limit: limits?.test ?? 0 },
      resetsAt: nextPeriodStart(now).toISOString(), months,
    };
  });

  const owners = { onRequest: [member, owner] };
  app.get('/keys', owners, async ({ caller }) => ({ keys: await access.keysOf(caller.clientId) }));
  app.post('/keys', owners, async (request, reply) => {
    const { caller, body } = request;
    const { name, mode, monthlyLimit } = parseInput(keyBody, body);
    if (!((await access.clientLimits(caller.clientId))?.[mode])) {
      throw new AppError('validation_failed', 'Some fields are invalid', [{ path: 'mode', message: 'The account has no videos of this kind' }]);
    }
    if ((await access.keysOf(caller.clientId)).length >= MAX_KEYS) throw new AppError('too_many_keys', `An account may have up to ${MAX_KEYS} keys`);
    const key = await access.createKey(caller.clientId, mode, { monthlyLimit, requestsPerMinute: REQUESTS_PER_MINUTE, name });
    await record(request, 'key_created', { name, mode });
    return reply.code(201).send(key);
  });
  app.delete<{ Params: { id: string } }>('/keys/:id', owners, async (request, reply) => {
    const id = z.uuid().safeParse(request.params.id);
    if (!id.success || !(await access.revokeKey(id.data, request.caller.clientId))) throw new AppError('not_found', 'Key not found');
    await record(request, 'key_revoked');
    return reply.code(204).send();
  });

  app.get('/webhook-secret', owners, async ({ caller }) => ({ secret: await access.webhookSecret(caller.clientId) }));
  app.post('/webhook-secret', owners, async (request) => {
    const secret = await access.rotateWebhookSecret(request.caller.clientId);
    await record(request, 'webhook_rotated');
    return { secret };
  });
}
