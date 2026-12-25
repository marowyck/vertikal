import { createHmac, timingSafeEqual } from 'node:crypto';

/** Signs "timestamp.body", so an old delivery cannot be replayed with a new date. */
export function sign(body: string, secret: string, timestamp: number): string {
  return `t=${timestamp},v1=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;
}

/** What a receiver has to do. Used by the tests and shown in the README. */
export function verify(body: string, header: string, secret: string, now: number, toleranceSeconds = 300): boolean {
  const timestamp = Number(/^t=(\d+),/.exec(header)?.[1]);
  if (!timestamp || Math.abs(now - timestamp) > toleranceSeconds) return false;
  const expected = Buffer.from(sign(body, secret, timestamp));
  const received = Buffer.from(header);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
