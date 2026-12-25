import type { Database } from '../../../shared/database.ts';
import { AppError } from '../../../shared/errors.ts';
import { type Language, type Member, normalizeEmail, type Role } from '../domain/person.ts';
import type { AccountsRepository } from '../infrastructure/accounts-repository.ts';
import type { SignIn } from './sign-in.ts';

export interface TeamDependencies {
  db: Database;
  accounts: AccountsRepository;
  signIn: SignIn;
  clientName(clientId: string): Promise<string>;
}

/** The people of a client. */
export class Team {
  readonly #deps: TeamDependencies;

  constructor(deps: TeamDependencies) {
    this.#deps = deps;
  }

  async add(clientId: string, email: string, role: Role, language: Language): Promise<Member> {
    const member = await this.#deps.accounts.addMember(clientId, normalizeEmail(email), role, language);
    if (!member) throw new AppError('email_taken', 'This e-mail address already belongs to an account');
    return member;
  }

  async invite(member: Member): Promise<void> {
    const { signIn, clientName } = this.#deps;
    if (!signIn.canSend) throw new AppError('email_unavailable', 'This installation does not send e-mail');
    await signIn.sendInvitation(member, await clientName(member.clientId));
  }

  async inviteAgain(clientId: string, id: string): Promise<void> {
    const member = await this.#deps.accounts.findMember(clientId, id);
    if (!member) throw new AppError('not_found', 'Person not found');
    await this.invite(member);
  }

  async changeRole(clientId: string, id: string, role: Role): Promise<void> {
    await this.#keepingAnOwner(clientId, id, role !== 'owner', (tx) => this.#deps.accounts.setRole(tx, clientId, id, role));
  }

  async remove(clientId: string, id: string): Promise<void> {
    await this.#keepingAnOwner(clientId, id, true, (tx) => this.#deps.accounts.removeMember(tx, clientId, id));
  }

  /** An owner who never accepted the invitation does not count: nobody could be reached through them. */
  async #keepingAnOwner(
    clientId: string, id: string, stopsOwning: boolean, change: (tx: Parameters<AccountsRepository['setRole']>[0]) => Promise<boolean>,
  ): Promise<void> {
    await this.#deps.db.transaction(async (tx) => {
      const owners = await this.#deps.accounts.lockOwners(tx, clientId);
      if (stopsOwning && owners.length === 1 && owners[0] === id) throw new AppError('last_owner', 'The account needs at least one owner');
      if (!(await change(tx))) throw new AppError('not_found', 'Person not found');
    });
  }
}
