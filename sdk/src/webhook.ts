import type { WebhookEvent } from './types.ts';

const encoder = new TextEncoder();
const fromHex = (hex: string) => new Uint8Array((hex.match(/../g) ?? []).map((byte) => Number.parseInt(byte, 16)));

/**
 * Checks the `Vertikal-Signature` header and returns the event. Throws when the message is not
 * authentic or is older than five minutes. `body` must be the text received, before any JSON parsing.
 */
export async function verifyWebhook(
  body: string, signature: string | null | undefined, secret: string, options: { toleranceSeconds?: number; now?: Date } = {},
): Promise<WebhookEvent> {
  const { toleranceSeconds = 300, now = new Date() } = options;
  const [, timestamp, received] = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(signature ?? '') ?? [];
  if (!timestamp || !received) throw new Error('Missing or malformed webhook signature');
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  // Web Crypto compares in constant time.
  const authentic = await crypto.subtle.verify('HMAC', key, fromHex(received), encoder.encode(`${timestamp}.${body}`));
  if (!authentic) throw new Error('The webhook signature does not match');
  if (Math.abs(now.getTime() / 1000 - Number(timestamp)) > toleranceSeconds) throw new Error('The webhook is too old');
  return JSON.parse(body) as WebhookEvent;
}
