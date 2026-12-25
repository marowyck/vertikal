import type { FastifyReply, FastifyRequest } from 'fastify';
import { AppError } from '../../../shared/errors.ts';
import type { Caller } from '../domain/api-key.ts';
import type { AccessRepository } from '../infrastructure/access-repository.ts';
import type { RateLimiter } from '../infrastructure/rate-limiter.ts';

declare module 'fastify' {
  interface FastifyRequest {
    caller: Caller;
  }
}

/** Wrong keys accepted per address and minute before requests stop reaching the database. */
const FAILURES_PER_MINUTE = 30;

export function createAuthenticate(access: AccessRepository, limiter: RateLimiter) {
  return async function authenticate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const source = `ip:${request.ip}`;
    if (await limiter.isExhausted(source, FAILURES_PER_MINUTE)) {
      reply.header('Retry-After', 60);
      throw new AppError('rate_limited', 'Too many requests with invalid API keys');
    }
    const secret = /^Bearer (\S+)$/i.exec(request.headers.authorization ?? '')?.[1];
    const caller = secret && (await access.findCaller(secret));
    if (!caller) {
      await limiter.hit(source, FAILURES_PER_MINUTE);
      reply.header('WWW-Authenticate', 'Bearer');
      throw new AppError('unauthorized', 'Send a valid API key in the header "Authorization: Bearer <key>"');
    }
    const rate = await limiter.hit(`key:${caller.apiKeyId}`, caller.requestsPerMinute);
    reply.header('RateLimit-Limit', rate.limit).header('RateLimit-Remaining', rate.remaining).header('RateLimit-Reset', rate.resetSeconds);
    if (!rate.allowed) {
      reply.header('Retry-After', rate.resetSeconds);
      throw new AppError('rate_limited', `This key is limited to ${rate.limit} requests per minute`);
    }
    request.caller = caller;
  };
}
