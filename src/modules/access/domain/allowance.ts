import type { Caller } from './api-key.ts';

/**
 * What is left of the month. The key and the client may each have a limit, and the tighter one decides.
 * `used` and `limit` are those of the key when it has a limit, and of the client otherwise.
 */
export function allowance({ monthlyLimit, clientLimit }: Pick<Caller, 'monthlyLimit' | 'clientLimit'>, used: { key: number; client: number }) {
  const left = (limit: number | null, count: number) => (limit === null ? Infinity : Math.max(0, limit - count));
  const [limit, count] = monthlyLimit === null ? [clientLimit ?? 0, used.client] : [monthlyLimit, used.key];
  return { used: count, limit, remaining: Math.min(left(monthlyLimit, used.key), left(clientLimit, used.client), limit) };
}
