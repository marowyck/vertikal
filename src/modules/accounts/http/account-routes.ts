import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { AppError } from '../../../shared/errors.ts';
import { parseInput } from '../../../shared/validation.ts';
import type { RateLimiter } from '../../access/index.ts';
import type { SignIn } from '../application/sign-in.ts';
import type { Team } from '../application/team.ts';
import { LANGUAGES, normalizeEmail, ROLES } from '../domain/person.ts';
import type { AccountsRepository } from '../infrastructure/accounts-repository.ts';
import { memberOf, type SessionGuard } from './session.ts';

const HOUR = 3600;
const LINKS_PER_EMAIL = 5;
const ATTEMPTS_PER_ADDRESS = 60;
const INVITATIONS_PER_CLIENT = 40;

const email = z.string().trim().max(254).pipe(z.email());
const language = z.enum(LANGUAGES);
const loginBody = z.strictObject({ email, language });
const enterBody = z.strictObject({ token: z.string().max(100) });
const inviteBody = z.strictObject({ email, role: z.enum(ROLES), language });
const roleBody = z.strictObject({ role: z.enum(ROLES) });
const idParams = z.object({ id: z.uuid() });

const idOf = (params: unknown) => {
  const parsed = idParams.safeParse(params);
  if (!parsed.success) throw new AppError('not_found', 'Not found');
  return parsed.data.id;
};

export interface AccountRoutesOptions {
  signIn: SignIn;
  team: Team;
  accounts: AccountsRepository;
  guard: SessionGuard;
  limiter: RateLimiter;
  clientName(clientId: string): Promise<string>;
  /** So that the pages refuse a file that is too large before sending it. */
  maxFileBytes: number;
  /** Keeps what was done, by whom. */
  record(request: FastifyRequest, action: 'member_invited' | 'member_role' | 'member_removed', details: Record<string, string>): Promise<void>;
}

/** Signing in, sessions and people. For the pages of the site only, so it is not in the public reference. */
export async function accountRoutes(app: FastifyInstance, { signIn, team, accounts, guard, limiter, clientName, maxFileBytes, record }: AccountRoutesOptions): Promise<void> {
  const limitAddress = async (ip: string) => {
    const rate = await limiter.hit(`sign-in:${ip}`, ATTEMPTS_PER_ADDRESS, HOUR);
    if (!rate.allowed) throw new AppError('rate_limited', 'Too many attempts. Try again later');
  };

  app.post('/login', async (request, reply) => {
    await limitAddress(request.ip);
    const body = parseInput(loginBody, request.body);
    if (!signIn.canSend) throw new AppError('email_unavailable', 'This installation does not send e-mail. Ask its operator for a link');
    // The answer is the same, and as fast, for an address that has no account.
    void (async () => {
      const rate = await limiter.hit(`link:${normalizeEmail(body.email)}`, LINKS_PER_EMAIL, HOUR);
      if (rate.allowed) await signIn.sendLink(body.email, body.language);
    })().catch((err: unknown) => request.log.error({ err }, 'could not send a sign-in link'));
    return reply.code(202).send({});
  });

  app.post('/enter', async (request, reply) => {
    await limitAddress(request.ip);
    const { account, sessionToken } = await signIn.enter(parseInput(enterBody, request.body).token, request.headers['user-agent']);
    guard.open(reply, sessionToken);
    return { kind: account.kind };
  });

  app.get('/me', { onRequest: guard.person }, async ({ account }) => ({
    kind: account.kind, id: account.id, email: account.email, language: account.language, maxFileBytes,
    ...(account.kind === 'member' ? { role: account.role, client: await clientName(account.clientId) } : {}),
  }));

  app.post('/logout', { onRequest: guard.person }, async (request, reply) => {
    await accounts.endSession(request.account, request.sessionId);
    guard.clear(reply);
    return reply.code(204).send();
  });
  app.get('/sessions', { onRequest: guard.person }, async ({ account, sessionId }) => ({
    sessions: (await accounts.listSessions(account)).map((session) => ({ ...session, current: session.id === sessionId })),
  }));
  app.delete('/sessions', { onRequest: guard.person }, async ({ account, sessionId }, reply) => {
    await accounts.endOtherSessions(account, sessionId);
    return reply.code(204).send();
  });
  app.delete('/sessions/:id', { onRequest: guard.person }, async ({ account, params }, reply) => {
    if (!(await accounts.endSession(account, idOf(params)))) throw new AppError('not_found', 'Not found');
    return reply.code(204).send();
  });

  const owner = { onRequest: [guard.member, guard.owner] };
  app.get('/members', { onRequest: guard.member }, async (request) => ({ members: await accounts.listMembers(memberOf(request).clientId) }));
  const limitInvitations = async (clientId: string) => {
    const rate = await limiter.hit(`invitations:${clientId}`, INVITATIONS_PER_CLIENT, HOUR);
    if (!rate.allowed) throw new AppError('rate_limited', 'Too many invitations. Try again later');
  };
  app.post('/members', owner, async (request, reply) => {
    const { clientId } = memberOf(request);
    const body = parseInput(inviteBody, request.body);
    if (!signIn.canSend) throw new AppError('email_unavailable', 'This installation does not send e-mail');
    await limitInvitations(clientId);
    const member = await team.add(clientId, body.email, body.role, body.language);
    await record(request, 'member_invited', { email: member.email, role: member.role });
    await team.invite(member);
    return reply.code(201).send({ id: member.id, email: member.email, role: member.role, joinedAt: null });
  });
  app.post('/members/:id/invitation', owner, async (request, reply) => {
    const { clientId } = memberOf(request);
    await limitInvitations(clientId);
    await team.inviteAgain(clientId, idOf(request.params));
    return reply.code(202).send({});
  });
  app.patch('/members/:id', owner, async (request, reply) => {
    const { clientId } = memberOf(request);
    const id = idOf(request.params);
    const { role } = parseInput(roleBody, request.body);
    await team.changeRole(clientId, id, role);
    await record(request, 'member_role', { email: (await accounts.findMember(clientId, id))?.email ?? '', role });
    return reply.code(204).send();
  });
  app.delete('/members/:id', owner, async (request, reply) => {
    const { clientId } = memberOf(request);
    const id = idOf(request.params);
    const email = (await accounts.findMember(clientId, id))?.email ?? '';
    await team.remove(clientId, id);
    await record(request, 'member_removed', { email });
    return reply.code(204).send();
  });
}
