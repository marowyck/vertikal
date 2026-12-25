import { AppError } from '../../../shared/errors.ts';
import type { AccessRepository, ClientLimits } from '../../access/index.ts';
import { type AccountsRepository, INVITATION_MS, type Language, type Member, normalizeEmail, type SignIn, type Team } from '../../accounts/index.ts';
import type { Actor } from '../domain/event.ts';
import type { ClientsRepository, ClientSummary } from '../infrastructure/clients-repository.ts';
import type { HistoryRepository } from '../infrastructure/history-repository.ts';

/** Something of a client that has to go when the account is closed. True once nothing is left. */
export type Eraser = (clientId: string) => Promise<boolean>;

export interface ClientDeskDependencies {
  clients: ClientsRepository;
  history: HistoryRepository;
  access: AccessRepository;
  accounts: AccountsRepository;
  signIn: SignIn;
  team: Team;
  /** In order. The next one only starts when the one before has finished. */
  erasers: Eraser[];
}

/** What whoever runs the installation does with clients. */
export class ClientDesk {
  readonly #deps: ClientDeskDependencies;

  constructor(deps: ClientDeskDependencies) {
    this.#deps = deps;
  }

  list(): Promise<ClientSummary[]> {
    return this.#deps.clients.list();
  }

  async get(id: string) {
    const { clients, accounts } = this.#deps;
    const client = await this.#find(id);
    const [failuresByCode, members] = await Promise.all([clients.failures(id), accounts.listMembers(id)]);
    return { ...client, failuresByCode, owners: members.filter(({ role }) => role === 'owner') };
  }

  async #find(id: string): Promise<ClientSummary> {
    const [client] = await this.#deps.clients.list(id);
    if (!client) throw new AppError('not_found', 'Client not found');
    return client;
  }

  /** A client with its first owner. The link comes back only when there is no e-mail to send it by. */
  async invite(actor: Actor, { name, email, language, live, test }: { name: string; email: string; language: Language; live: number; test: number }): Promise<{ id: string; link: string | null }> {
    const { access, accounts, clients, history, team } = this.#deps;
    if (await accounts.findByEmail(normalizeEmail(email))) throw new AppError('email_taken', 'This e-mail address already belongs to an account');
    const { id } = await access.createClient(name);
    let owner: Member;
    try {
      await access.setClientLimits(id, { live, test });
      owner = await team.add(id, email, 'owner', language);
    } catch (error) {
      await clients.discard(id);
      throw error;
    }
    await history.record({ actor, action: 'client_invited', clientId: id, details: { email: owner.email, live, test } });
    return { id, link: await this.#deliver(owner) };
  }

  async #deliver(owner: Member): Promise<string | null> {
    const { signIn, team } = this.#deps;
    if (!signIn.canSend) return signIn.createLink(owner, INVITATION_MS);
    await team.invite(owner);
    return null;
  }

  async addOwner(actor: Actor, clientId: string, email: string, language: Language): Promise<{ link: string | null }> {
    if ((await this.#find(clientId)).status !== 'active') throw new AppError('account_suspended', 'This account is not active');
    const owner = await this.#deps.team.add(clientId, email, 'owner', language);
    await this.#deps.history.record({ actor, action: 'member_invited', clientId, details: { email: owner.email, role: 'owner' } });
    return { link: await this.#deliver(owner) };
  }

  async inviteAgain(clientId: string, memberId: string): Promise<{ link: string | null }> {
    const member = await this.#deps.accounts.findMember(clientId, memberId);
    if (!member) throw new AppError('not_found', 'Person not found');
    return { link: await this.#deliver(member) };
  }

  async setLimits(actor: Actor, id: string, limits: Partial<ClientLimits>): Promise<void> {
    if (['closing', 'closed'].includes((await this.#find(id)).status)) throw new AppError('not_found', 'Client not found');
    await this.#deps.access.setClientLimits(id, limits);
    const { live, test } = (await this.#deps.access.clientLimits(id))!;
    await this.#deps.history.record({ actor, action: 'limits_changed', clientId: id, details: { live, test } });
  }

  async setSuspended(actor: Actor, id: string, suspended: boolean): Promise<void> {
    if ((await this.#find(id)).status === (suspended ? 'suspended' : 'active')) return;
    if (!(await this.#deps.clients.setSuspended(id, suspended))) throw new AppError('not_found', 'Client not found');
    await this.#deps.history.record({ actor, action: suspended ? 'client_suspended' : 'client_resumed', clientId: id });
  }

  /** Nobody gets in from here on. The worker erases the rest, however much there is. */
  async close(actor: Actor, id: string, typedName: string): Promise<void> {
    const { clients, access, accounts, history } = this.#deps;
    const { name } = await this.#find(id);
    if (typedName.trim() !== name.trim()) throw new AppError('validation_failed', 'Some fields are invalid', [{ path: 'name', message: 'Must be the name of the client' }]);
    if (!(await clients.setClosed(id))) throw new AppError('not_found', 'Client not found');
    await access.revokeAll(id);
    await accounts.removeAll(id);
    await history.record({ actor, action: 'client_closed', clientId: id });
  }

  /** Goes on from wherever it stopped: a video being rendered, for one, is only erased once it finishes. */
  async eraseClosed(): Promise<void> {
    const { clients, erasers, history, access, accounts } = this.#deps;
    for (const id of await clients.toErase()) {
      // Again, in case the process stopped between closing the account and this.
      await access.revokeAll(id);
      await accounts.removeAll(id);
      let done = true;
      for (const erase of erasers) {
        done = await erase(id);
        if (!done) break;
      }
      if (!done) continue;
      await history.forgetPeople(id);
      await clients.setErased(id);
    }
  }
}
