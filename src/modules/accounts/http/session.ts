import type { FastifyReply, FastifyRequest, preHandlerAsyncHookHandler } from 'fastify';
import { AppError } from '../../../shared/errors.ts';
import type { AccessRepository, RateLimiter } from '../../access/index.ts';
import type { SignIn } from '../application/sign-in.ts';
import type { Account, Admin, Member } from '../domain/person.ts';
import { SESSION_MAX_DAYS } from '../domain/token.ts';

declare module 'fastify' {
  interface FastifyRequest {
    account: Account;
    sessionId: string;
  }
}

/** The cookie of the panel, and who is behind it. */
export class SessionGuard {
  readonly #signIn: SignIn;
  readonly #access: AccessRepository;
  readonly #limiter: RateLimiter;
  readonly #origin: string;
  readonly #cookie: string;
  readonly #attributes: string;

  constructor(signIn: SignIn, access: AccessRepository, limiter: RateLimiter, publicUrl: string) {
    this.#signIn = signIn;
    this.#access = access;
    this.#limiter = limiter;
    const { origin, protocol } = new URL(publicUrl);
    this.#origin = origin;
    // Browsers only accept the "__Host-" prefix with Secure, and it keeps other subdomains from planting a cookie.
    this.#cookie = protocol === 'https:' ? '__Host-vertikal' : 'vertikal';
    this.#attributes = `; Path=/; HttpOnly; SameSite=Lax${protocol === 'https:' ? '; Secure' : ''}`;
  }

  open(reply: FastifyReply, token: string): void {
    reply.header('Set-Cookie', `${this.#cookie}=${token}${this.#attributes}; Max-Age=${SESSION_MAX_DAYS * 86_400}`);
  }

  clear(reply: FastifyReply): void {
    reply.header('Set-Cookie', `${this.#cookie}=${this.#attributes}; Max-Age=0`);
  }

  /** Browsers always say where a change comes from. Another site cannot make one with this person's cookie. */
  sameOrigin: preHandlerAsyncHookHandler = async (request) => {
    if (request.method === 'GET' || request.method === 'HEAD') return;
    if (request.headers.origin !== this.#origin) throw new AppError('forbidden', 'This request did not come from the site');
  };

  async #identify(request: FastifyRequest): Promise<Account> {
    const token = request.headers.cookie?.split('; ').find((pair) => pair.startsWith(`${this.#cookie}=`))?.slice(this.#cookie.length + 1);
    const session = await this.#signIn.findSession(token);
    if (!session) throw new AppError('unauthorized', 'Sign in again');
    request.account = session.account;
    request.sessionId = session.sessionId;
    return session.account;
  }

  /** Anyone signed in. */
  person: preHandlerAsyncHookHandler = async (request) => {
    await this.#identify(request);
  };

  /** Someone of a client, who from here on is treated like a caller of the API. */
  member: preHandlerAsyncHookHandler = async (request) => {
    const account = await this.#identify(request);
    if (account.kind !== 'member') throw new AppError('forbidden', 'Only for people of a client');
    request.caller = await this.#access.panelCaller(account.clientId);
    const rate = await this.#limiter.hit(`session:${request.sessionId}`, request.caller.requestsPerMinute);
    if (!rate.allowed) throw new AppError('rate_limited', 'Too many requests. Wait a minute');
  };

  owner: preHandlerAsyncHookHandler = async (request) => {
    if (memberOf(request).role !== 'owner') throw new AppError('forbidden', 'Only an owner of the account can do this');
  };

  admin: preHandlerAsyncHookHandler = async (request) => {
    if ((await this.#identify(request)).kind !== 'admin') throw new AppError('forbidden', 'Only for administrators');
  };
}

export const memberOf = ({ account }: FastifyRequest): Member => account as Member;
export const adminOf = ({ account }: FastifyRequest): Admin => account as Admin;
