import type { Redis } from 'ioredis';

const WINDOW_SECONDS = 60;

export interface RateDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetSeconds: number;
}

/** Fixed windows in Redis, of one minute unless asked otherwise, shared by every API instance. */
export class RateLimiter {
  readonly #redis: Redis;
  readonly #prefix: string;

  constructor(redis: Redis, prefix = 'vertikal') {
    this.#redis = redis;
    this.#prefix = prefix;
  }

  #key(subject: string, now: number, windowSeconds = WINDOW_SECONDS) {
    return `${this.#prefix}:rate:${subject}:${Math.floor(now / 1000 / windowSeconds)}`;
  }

  async hit(subject: string, limit: number, windowSeconds = WINDOW_SECONDS): Promise<RateDecision> {
    const now = Date.now();
    const key = this.#key(subject, now, windowSeconds);
    const results = await this.#redis.multi().incr(key).expire(key, windowSeconds * 2).exec();
    const count = Number(results![0]![1]);
    return {
      allowed: count <= limit,
      limit,
      remaining: Math.max(0, limit - count),
      resetSeconds: windowSeconds - (Math.floor(now / 1000) % windowSeconds),
    };
  }

  /** Reads without counting. */
  async isExhausted(subject: string, limit: number, now = Date.now()): Promise<boolean> {
    return Number(await this.#redis.get(this.#key(subject, now))) >= limit;
  }
}
