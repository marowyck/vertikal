import type { Database } from '../../../shared/database.ts';
import { sha256 } from '../../../shared/crypto.ts';
import { AppError } from '../../../shared/errors.ts';
import { describeDevice } from '../domain/device.ts';
import { type Account, type Language, normalizeEmail } from '../domain/person.ts';
import { generateToken, INVITATION_MS, isTokenFormat, LOGIN_LINK_MS } from '../domain/token.ts';
import type { AccountsRepository } from '../infrastructure/accounts-repository.ts';
import { linkMessage } from './messages.ts';
import type { Mailer } from './ports.ts';

const PATHS: Record<Language, string> = { en: '/', 'pt-BR': '/pt-br/', es: '/es/', fr: '/fr/', de: '/de/', it: '/it/', ja: '/ja/' };

export interface SignInDependencies {
  db: Database;
  accounts: AccountsRepository;
  /** Absent when the installation sends no e-mail. */
  mailer: Mailer | undefined;
  publicUrl: string;
}

/** Signing in without passwords: whoever reads the mailbox proves to be its owner. */
export class SignIn {
  readonly #deps: SignInDependencies;

  constructor(deps: SignInDependencies) {
    this.#deps = deps;
  }

  get canSend(): boolean {
    return this.#deps.mailer !== undefined;
  }

  /** The token goes after the "#", which browsers send to no server, so that it stays out of logs. */
  async createLink(account: Account, lifetimeMs = LOGIN_LINK_MS): Promise<string> {
    const { token, hash } = generateToken();
    await this.#deps.accounts.saveLink(account, hash, lifetimeMs);
    return `${this.#deps.publicUrl.replace(/\/$/, '')}${PATHS[account.language]}enter/#${token}`;
  }

  /** Does nothing for an unknown address. Whoever asked must not be able to tell. */
  async sendLink(email: string, language: Language): Promise<void> {
    const { accounts, mailer } = this.#deps;
    const account = await accounts.findByEmail(normalizeEmail(email));
    if (!account) return;
    await accounts.setLanguage(account, language);
    await mailer!.send(linkMessage('login', language, account.email, await this.createLink({ ...account, language })));
  }

  async sendInvitation(account: Account, clientName: string): Promise<void> {
    const link = await this.createLink(account, INVITATION_MS);
    await this.#deps.mailer!.send(linkMessage('invitation', account.language, account.email, link, clientName));
  }

  /** Trades a link for a session. */
  async enter(token: unknown, userAgent: string | undefined): Promise<{ account: Account; sessionToken: string }> {
    const invalid = () => new AppError('link_invalid', 'This link has expired or was already used. Ask for a new one');
    if (!isTokenFormat(token)) throw invalid();
    const session = generateToken();
    const account = await this.#deps.db.transaction(async (tx) => {
      const found = await this.#deps.accounts.takeLink(tx, sha256(token));
      if (found) await this.#deps.accounts.addSession(tx, found, session.hash, describeDevice(userAgent));
      return found;
    });
    if (!account) throw invalid();
    return { account, sessionToken: session.token };
  }

  async findSession(token: unknown): Promise<{ sessionId: string; account: Account } | undefined> {
    return isTokenFormat(token) ? this.#deps.accounts.findSession(sha256(token)) : undefined;
  }
}
