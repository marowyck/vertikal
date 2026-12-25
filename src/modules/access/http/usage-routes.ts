import type { FastifyInstance, preHandlerAsyncHookHandler } from 'fastify';
import type { Queryable } from '../../../shared/database.ts';
import { allowance } from '../domain/allowance.ts';
import { nextPeriodStart, usagePeriod } from '../domain/usage-period.ts';
import type { UsageLedger } from '../infrastructure/usage-ledger.ts';

export interface UsageRoutesOptions {
  db: Queryable;
  usage: UsageLedger;
  authenticate: preHandlerAsyncHookHandler;
}

export async function usageRoutes(app: FastifyInstance, { db, usage, authenticate }: UsageRoutesOptions): Promise<void> {
  app.get('/v1/usage', {
    onRequest: authenticate,
    schema: {
      tags: ['Account'], security: [{ apiKey: [] }], summary: 'Get the usage of this month',
      description: 'Videos made with this key in the current month (UTC) and what is left. Failed and cancelled videos do not count.',
      response: {
        200: {
          description: 'Usage of the key that made the request', type: 'object',
          properties: {
            month: { type: 'string', example: '2027-03' }, used: { type: 'integer' }, limit: { type: 'integer' }, remaining: { type: 'integer' },
            resetsAt: { type: 'string', format: 'date-time' }, requestsPerMinute: { type: 'integer' }, test: { type: 'boolean' },
          },
        },
      },
    },
  }, async ({ caller }, reply) => {
    const now = new Date();
    const period = usagePeriod(now);
    const { used, limit, remaining } = allowance(caller, await usage.used(db, caller, period));
    reply.header('Cache-Control', 'no-store');
    return {
      month: period.slice(0, 7), used, limit, remaining,
      resetsAt: nextPeriodStart(now).toISOString(), requestsPerMinute: caller.requestsPerMinute, test: caller.mode === 'test',
    };
  });
}
