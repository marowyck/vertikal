import { type LookupAddress, lookup as dnsLookup } from 'node:dns';
import type { LookupFunction } from 'node:net';
import { Agent, request } from 'undici';
import { MediaError } from '../domain/media-error.ts';
import { isPublicAddress, type UrlPolicy, type UrlRules } from '../domain/url-policy.ts';

const MAX_REDIRECTS = 3;
const USER_AGENT = 'Vertikal/1.0';

class BlockedAddressError extends Error {}

/**
 * Resolves the name and hands the socket the very addresses that were checked. Since there is no
 * second lookup, a name that changes its answer (DNS rebinding) gains nothing.
 */
const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses: LookupAddress[]) => {
    if (error) return callback(error, '', 0);
    if (addresses.length === 0 || !addresses.every(({ address }) => isPublicAddress(address))) {
      return callback(new BlockedAddressError(), '', 0);
    }
    if (options.all) return callback(null, addresses);
    return callback(null, addresses[0]!.address, addresses[0]!.family);
  });
};

const isBlocked = (error: unknown): boolean =>
  error instanceof BlockedAddressError || (error instanceof Error && error.cause !== undefined && isBlocked(error.cause));

const BLOCKED = 'The address is not allowed';

/** The only way the system reaches a URL that came from a client. */
export class SafeHttp {
  readonly #policy: UrlPolicy;
  readonly #public = new Agent({ connect: { lookup: publicLookup, timeout: 10_000 }, pipelining: 0 });
  readonly #internal = new Agent({ connect: { timeout: 10_000 }, pipelining: 0 });

  constructor(policy: UrlPolicy) {
    this.#policy = policy;
  }

  #dispatcher(url: URL, rules?: UrlRules): Agent {
    if (this.#policy.violation(url, rules)) throw new MediaError('media_blocked', BLOCKED);
    return this.#policy.isAllowedInternal(url) ? this.#internal : this.#public;
  }

  /** Downloads into memory, within one deadline for all redirects and the whole body. */
  async download(address: string, limits: { maxBytes: number; timeoutMs: number }): Promise<Buffer> {
    const signal = AbortSignal.timeout(limits.timeoutMs);
    let url = new URL(address);
    try {
      for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        const response = await request(url, {
          dispatcher: this.#dispatcher(url), signal, headers: { 'user-agent': USER_AGENT, accept: 'image/*, audio/*' },
        });
        const { statusCode, headers, body } = response;
        // Bodies that are abandoned halfway emit an error nobody is waiting for.
        body.on('error', () => {});
        if (statusCode >= 300 && statusCode < 400 && typeof headers.location === 'string') {
          body.destroy();
          if (!URL.canParse(headers.location, url)) throw new MediaError('media_unavailable', 'The server sent an invalid redirect');
          url = new URL(headers.location, url);
          continue;
        }
        if (statusCode !== 200) {
          body.destroy();
          throw new MediaError('media_unavailable', `The server answered with status ${statusCode}`, statusCode >= 500 || statusCode === 429);
        }
        const tooLarge = new MediaError('media_invalid', `The file is larger than ${Math.floor(limits.maxBytes / 1048576)} MB`);
        if (Number(headers['content-length']) > limits.maxBytes) {
          body.destroy();
          throw tooLarge;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of body as AsyncIterable<Buffer>) {
          size += chunk.length;
          if (size > limits.maxBytes) throw tooLarge;
          chunks.push(chunk);
        }
        return Buffer.concat(chunks);
      }
      throw new MediaError('media_unavailable', 'Too many redirects');
    } catch (error) {
      if (error instanceof MediaError) throw error;
      if (isBlocked(error)) throw new MediaError('media_blocked', BLOCKED);
      throw new MediaError('media_unavailable', signal.aborted ? 'The download took too long' : 'Could not download the file', true);
    }
  }

  /** Sends JSON without following redirects. Returns the status code. */
  async post(address: string, body: string, headers: Record<string, string>, timeoutMs: number): Promise<number> {
    const url = new URL(address);
    try {
      const response = await request(url, {
        method: 'POST', body, dispatcher: this.#dispatcher(url, { httpsOnly: true }), signal: AbortSignal.timeout(timeoutMs),
        headers: { 'content-type': 'application/json', 'user-agent': USER_AGENT, ...headers },
      });
      response.body.on('error', () => {});
      response.body.destroy();
      return response.statusCode;
    } catch (error) {
      if (error instanceof MediaError) throw error;
      if (isBlocked(error)) throw new MediaError('media_blocked', BLOCKED);
      throw new MediaError('media_unavailable', 'Could not reach the server', true);
    }
  }

  async close(): Promise<void> {
    await Promise.all([this.#public.destroy(), this.#internal.destroy()]);
  }
}
