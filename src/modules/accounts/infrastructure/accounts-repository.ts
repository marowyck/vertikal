import { randomUUID } from 'node:crypto';
import type { Queryable, Transaction } from '../../../shared/database.ts';
import type { Account, Admin, Language, Member, Role } from '../domain/person.ts';
import { SESSION_IDLE_DAYS, SESSION_MAX_DAYS } from '../domain/token.ts';

export interface MemberView {
  id: string;
  email: string;
  role: Role;
  joinedAt: Date | null;
}

export interface SessionView {
  id: string;
  device: string;
  createdAt: Date;
  lastSeenAt: Date;
}

const ACCOUNT = `
  SELECT a.id, a.email, a.language, 'admin' AS kind, NULL::uuid AS "clientId", NULL AS role FROM admins a
  UNION ALL
  SELECT m.id, m.email, m.language, 'member', m.client_id, m.role FROM members m`;
const ALIVE = `last_seen_at > now() - interval '${SESSION_IDLE_DAYS} days' AND created_at > now() - interval '${SESSION_MAX_DAYS} days'`;
const column = (account: Account) => (account.kind === 'admin' ? 'admin_id' : 'member_id');

/** People, the links they sign in with, and their sessions. */
export class AccountsRepository {
  readonly #db: Queryable;

  constructor(db: Queryable) {
    this.#db = db;
  }

  async findByEmail(email: string): Promise<Account | undefined> {
    // Someone who is both goes in as an administrator.
    return (await this.#db.query<Account>(`SELECT * FROM (${ACCOUNT}) x WHERE email = $1 ORDER BY kind LIMIT 1`, [email])).rows[0];
  }

  async addAdmin(email: string, language: Language): Promise<Admin> {
    const { rows } = await this.#db.query<{ id: string }>(
      'INSERT INTO admins (id, email, language) VALUES ($1, $2, $3) ON CONFLICT (email) DO UPDATE SET language = $3 RETURNING id', [randomUUID(), email, language],
    );
    return { kind: 'admin', id: rows[0]!.id, email, language };
  }

  /** Undefined when the address already belongs to someone. */
  async addMember(clientId: string, email: string, role: Role, language: Language): Promise<Member | undefined> {
    const id = randomUUID();
    const { rowCount } = await this.#db.query(
      'INSERT INTO members (id, client_id, email, role, language) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (email) DO NOTHING', [id, clientId, email, role, language],
    );
    return rowCount === 1 ? { kind: 'member', id, clientId, email, role, language } : undefined;
  }

  async listMembers(clientId: string): Promise<MemberView[]> {
    return (await this.#db.query<MemberView>(
      'SELECT id, email, role, joined_at AS "joinedAt" FROM members WHERE client_id = $1 ORDER BY invited_at, id', [clientId],
    )).rows;
  }

  async findMember(clientId: string, id: string): Promise<Member | undefined> {
    return (await this.#db.query<Member>(`SELECT * FROM (${ACCOUNT}) x WHERE kind = 'member' AND "clientId" = $1 AND id = $2`, [clientId, id])).rows[0];
  }

  /** Changes to who is an owner of one client happen one at a time. */
  async lockOwners(tx: Transaction, clientId: string): Promise<string[]> {
    await tx.query('SELECT 1 FROM clients WHERE id = $1 FOR UPDATE', [clientId]);
    const { rows } = await tx.query<{ id: string }>("SELECT id FROM members WHERE client_id = $1 AND role = 'owner' AND joined_at IS NOT NULL", [clientId]);
    return rows.map(({ id }) => id);
  }

  async setRole(tx: Transaction, clientId: string, id: string, role: Role): Promise<boolean> {
    return (await tx.query('UPDATE members SET role = $3 WHERE client_id = $1 AND id = $2', [clientId, id, role])).rowCount === 1;
  }

  /** The links and sessions go with the person. */
  async removeMember(tx: Transaction, clientId: string, id: string): Promise<boolean> {
    return (await tx.query('DELETE FROM members WHERE client_id = $1 AND id = $2', [clientId, id])).rowCount === 1;
  }

  /** When the account is closed. */
  async removeAll(clientId: string): Promise<void> {
    await this.#db.query('DELETE FROM members WHERE client_id = $1', [clientId]);
  }

  async setLanguage(account: Account, language: Language): Promise<void> {
    await this.#db.query(`UPDATE ${account.kind === 'admin' ? 'admins' : 'members'} SET language = $2 WHERE id = $1`, [account.id, language]);
  }

  async saveLink(account: Account, tokenHash: string, lifetimeMs: number): Promise<void> {
    await this.#db.query(
      `INSERT INTO login_links (token_hash, ${column(account)}, expires_at) VALUES ($1, $2, now() + make_interval(secs => $3))`, [tokenHash, account.id, lifetimeMs / 1000],
    );
  }

  /** Uses up the link: of two people with the same one, only the first gets in. */
  async takeLink(tx: Transaction, tokenHash: string): Promise<Account | undefined> {
    const { rows } = await tx.query<{ id: string }>(
      'DELETE FROM login_links WHERE token_hash = $1 AND expires_at > now() RETURNING coalesce(member_id, admin_id) AS id', [tokenHash],
    );
    if (!rows[0]) return undefined;
    const account = (await tx.query<Account>(`SELECT * FROM (${ACCOUNT}) x WHERE id = $1`, [rows[0].id])).rows[0];
    if (account?.kind === 'member') await tx.query('UPDATE members SET joined_at = coalesce(joined_at, now()) WHERE id = $1', [account.id]);
    return account;
  }

  async addSession(tx: Transaction, account: Account, tokenHash: string, device: string): Promise<void> {
    await tx.query(`INSERT INTO sessions (id, token_hash, ${column(account)}, device) VALUES ($1, $2, $3, $4)`, [randomUUID(), tokenHash, account.id, device]);
  }

  async findSession(tokenHash: string): Promise<{ sessionId: string; account: Account } | undefined> {
    const { rows } = await this.#db.query<Account & { sessionId: string; stale: boolean }>(
      `SELECT s.id AS "sessionId", s.last_seen_at < now() - interval '1 hour' AS stale, x.*
         FROM sessions s JOIN (${ACCOUNT}) x ON x.id = coalesce(s.member_id, s.admin_id)
        WHERE s.token_hash = $1 AND s.${ALIVE.replace('AND ', 'AND s.')}`, [tokenHash],
    );
    if (!rows[0]) return undefined;
    const { sessionId, stale, ...account } = rows[0];
    if (stale) await this.#db.query('UPDATE sessions SET last_seen_at = now() WHERE id = $1', [sessionId]);
    return { sessionId, account: account as Account };
  }

  async listSessions(account: Account): Promise<SessionView[]> {
    return (await this.#db.query<SessionView>(
      `SELECT id, device, created_at AS "createdAt", last_seen_at AS "lastSeenAt" FROM sessions
        WHERE ${column(account)} = $1 AND ${ALIVE} ORDER BY last_seen_at DESC, id`, [account.id],
    )).rows;
  }

  async endSession(account: Account, id: string): Promise<boolean> {
    return (await this.#db.query(`DELETE FROM sessions WHERE ${column(account)} = $1 AND id = $2`, [account.id, id])).rowCount === 1;
  }

  async endOtherSessions(account: Account, currentId: string): Promise<void> {
    await this.#db.query(`DELETE FROM sessions WHERE ${column(account)} = $1 AND id <> $2`, [account.id, currentId]);
  }

  async sweep(): Promise<void> {
    await this.#db.query('DELETE FROM login_links WHERE expires_at < now()');
    await this.#db.query(`DELETE FROM sessions WHERE NOT (${ALIVE})`);
  }
}
