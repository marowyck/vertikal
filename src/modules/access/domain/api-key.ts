import { randomBytes } from 'node:crypto';
import { sha256 } from '../../../shared/crypto.ts';

export type KeyMode = 'live' | 'test';

/** Who is calling, as established by the API key. */
export interface Caller {
  clientId: string;
  apiKeyId: string;
  mode: KeyMode;
  /** Null when the key has no limit of its own. */
  monthlyLimit: number | null;
  /** Shared by every key of the client with the same mode. Null when only the keys are limited. */
  clientLimit: number | null;
  requestsPerMinute: number;
}

const FORMAT = /^vk_(live|test)_[A-Za-z0-9_-]{43}$/;

/**
 * 256 random bits, so a plain SHA-256 is enough: there is no dictionary to try, unlike a password.
 * The secret is shown once and never stored.
 */
export function generateApiKey(mode: KeyMode): { secret: string; hash: string; hint: string } {
  const secret = `vk_${mode}_${randomBytes(32).toString('base64url')}`;
  return { secret, hash: sha256(secret), hint: `${secret.slice(0, 12)}…${secret.slice(-4)}` };
}

export const isApiKeyFormat = (value: string) => FORMAT.test(value);
