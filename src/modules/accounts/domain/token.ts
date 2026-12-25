import { randomBytes } from 'node:crypto';
import { sha256 } from '../../../shared/crypto.ts';

const FORMAT = /^[A-Za-z0-9_-]{43}$/;

/** For links and sessions. 256 random bits; only the hash is stored. */
export function generateToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: sha256(token) };
}

export const isTokenFormat = (value: unknown): value is string => typeof value === 'string' && FORMAT.test(value);

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
export const LOGIN_LINK_MS = 15 * MINUTE;
export const INVITATION_MS = 7 * DAY;
/** A session ends after this long without use, */
export const SESSION_IDLE_DAYS = 14;
/** and after this long in any case. */
export const SESSION_MAX_DAYS = 90;
