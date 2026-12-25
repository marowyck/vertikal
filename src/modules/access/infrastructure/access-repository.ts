import { randomBytes, randomUUID } from 'node:crypto';
import { type SecretBox, sha256 } from '../../../shared/crypto.ts';
import type { Queryable } from '../../../shared/database.ts';
import { AppError } from '../../../shared/errors.ts';
import { type Caller, generateApiKey, isApiKeyFormat, type KeyMode } from '../domain/api-key.ts';

const PANEL_REQUESTS_PER_MINUTE = 600;

/** Videos per month of a client, in each mode. */
export interface ClientLimits {
  live: number | null;
  test: number | null;
}

export interface ClientKey {
  id: string;
  name: string | null;
  hint: string;
  mode: KeyMode;
  monthlyLimit: number | null;
  used: number;
  createdAt: Date;
}

const generateWebhookSecret = () => `whsec_${randomBytes(32).toString('base64url')}`;

export class AccessRepository {
  readonly #db: Queryable;
  readonly #secrets: SecretBox;

  constructor(db: Queryable, secrets: SecretBox) {
    this.#db = db;
    this.#secrets = secrets;
  }

  async findCaller(secret: string): Promise<Caller | undefined> {
    if (!isApiKeyFormat(secret)) return undefined;
    return this.#caller('k.key_hash = $1 AND NOT k.internal', [sha256(secret)]);
  }

  async #caller(condition: string, values: unknown[]): Promise<Caller | undefined> {
    const { rows } = await this.#db.query<Caller & { suspended: boolean }>(
      `SELECT k.id AS "apiKeyId", k.client_id AS "clientId", k.mode, k.monthly_limit AS "monthlyLimit",
              CASE k.mode WHEN 'live' THEN c.live_limit ELSE c.test_limit END AS "clientLimit",
              k.requests_per_minute AS "requestsPerMinute", c.suspended_at IS NOT NULL AS suspended
         FROM api_keys k JOIN clients c ON c.id = k.client_id WHERE ${condition} AND k.revoked_at IS NULL`, values,
    );
    if (!rows[0]) return undefined;
    const { suspended, ...caller } = rows[0];
    if (suspended) throw new AppError('account_suspended', 'This account is suspended. Contact the operator of the service');
    // Without any limit at all there is nothing to use, instead of everything.
    return caller.monthlyLimit === null && caller.clientLimit === null ? { ...caller, clientLimit: 0 } : caller;
  }

  /**
   * People in the panel make videos like any key would, with one of their client that has no secret.
   * It is live, unless the client may only make test videos.
   */
  async panelCaller(clientId: string): Promise<Caller> {
    const find = () => this.#caller(
      "k.client_id = $1 AND k.internal AND k.mode = CASE WHEN coalesce(c.live_limit, 0) > 0 THEN 'live' ELSE 'test' END", [clientId],
    );
    const found = await find();
    if (found) return found;
    for (const mode of ['live', 'test']) {
      await this.#db.query(
        `INSERT INTO api_keys (id, client_id, mode, hint, key_hash, monthly_limit, requests_per_minute, internal)
         VALUES ($1, $2, $3, 'panel', $4, NULL, $5, true) ON CONFLICT DO NOTHING`,
        [randomUUID(), clientId, mode, sha256(randomBytes(32).toString('hex')), PANEL_REQUESTS_PER_MINUTE],
      );
    }
    return (await find())!;
  }

  async clientName(clientId: string): Promise<string> {
    return (await this.#db.query<{ name: string }>('SELECT name FROM clients WHERE id = $1', [clientId])).rows[0]?.name ?? '';
  }

  async clientLimits(clientId: string): Promise<ClientLimits | undefined> {
    return (await this.#db.query<ClientLimits>('SELECT live_limit AS live, test_limit AS test FROM clients WHERE id = $1', [clientId])).rows[0];
  }

  /** Leaves alone what is not given. */
  async setClientLimits(clientId: string, limits: Partial<ClientLimits>): Promise<boolean> {
    const { rowCount } = await this.#db.query(
      'UPDATE clients SET live_limit = coalesce($2, live_limit), test_limit = coalesce($3, test_limit) WHERE id = $1', [clientId, limits.live ?? null, limits.test ?? null],
    );
    return rowCount === 1;
  }

  async createClient(name: string): Promise<{ id: string; webhookSecret: string }> {
    const id = randomUUID();
    const webhookSecret = generateWebhookSecret();
    await this.#db.query('INSERT INTO clients (id, name, webhook_secret_encrypted) VALUES ($1, $2, $3)', [
      id, name, this.#secrets.seal(webhookSecret),
    ]);
    return { id, webhookSecret };
  }

  async webhookSecret(clientId: string): Promise<string> {
    const { rows } = await this.#db.query<{ sealed: string }>(
      'SELECT webhook_secret_encrypted AS sealed FROM clients WHERE id = $1', [clientId],
    );
    return this.#secrets.open(rows[0]!.sealed);
  }

  /** The next webhook is already signed with the new one. */
  async rotateWebhookSecret(clientId: string): Promise<string> {
    const secret = generateWebhookSecret();
    await this.#db.query('UPDATE clients SET webhook_secret_encrypted = $2 WHERE id = $1', [clientId, this.#secrets.seal(secret)]);
    return secret;
  }

  async createKey(clientId: string, mode: KeyMode, limits: { monthlyLimit: number | null; requestsPerMinute: number; name?: string }) {
    const { secret, hash, hint } = generateApiKey(mode);
    const id = randomUUID();
    await this.#db.query(
      `INSERT INTO api_keys (id, client_id, mode, hint, key_hash, monthly_limit, requests_per_minute, name)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [id, clientId, mode, hint, hash, limits.monthlyLimit, limits.requestsPerMinute, limits.name ?? null],
    );
    return { id, secret };
  }

  /** Active keys, as their owner sees them. */
  async keysOf(clientId: string): Promise<ClientKey[]> {
    return (await this.#db.query<ClientKey>(
      `SELECT k.id, k.name, k.hint, k.mode, k.monthly_limit AS "monthlyLimit", coalesce(u.used, 0) AS used, k.created_at AS "createdAt"
         FROM api_keys k LEFT JOIN usage_periods u ON u.api_key_id = k.id AND u.period = date_trunc('month', now() AT TIME ZONE 'UTC')::date
        WHERE k.client_id = $1 AND NOT k.internal AND k.revoked_at IS NULL ORDER BY k.created_at, k.id`, [clientId],
    )).rows;
  }

  /** With a client, only a key of that client. */
  async revokeKey(id: string, clientId?: string): Promise<boolean> {
    const { rowCount } = await this.#db.query(
      'UPDATE api_keys SET revoked_at = now() WHERE id = $1 AND ($2::uuid IS NULL OR client_id = $2) AND revoked_at IS NULL AND NOT internal', [id, clientId ?? null],
    );
    return rowCount === 1;
  }

  /** Every key, those of the panel too, and the webhook secret. */
  async revokeAll(clientId: string): Promise<void> {
    await this.#db.query('UPDATE api_keys SET revoked_at = now() WHERE client_id = $1 AND revoked_at IS NULL', [clientId]);
    await this.rotateWebhookSecret(clientId);
  }

  async listKeys() {
    const { rows } = await this.#db.query(
      `SELECT c.id AS client_id, c.name, k.id AS key_id, k.hint, k.mode, k.monthly_limit, k.requests_per_minute,
              coalesce(u.used, 0) AS used_this_month, k.revoked_at IS NOT NULL AS revoked
         FROM clients c
         LEFT JOIN api_keys k ON k.client_id = c.id AND NOT k.internal
         LEFT JOIN usage_periods u ON u.api_key_id = k.id AND u.period = date_trunc('month', now() AT TIME ZONE 'UTC')::date
        ORDER BY c.created_at, k.created_at`,
    );
    return rows;
  }
}
