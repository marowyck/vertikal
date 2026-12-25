import { randomBytes, randomUUID } from 'node:crypto';
import { type SecretBox, sha256 } from '../../../shared/crypto.ts';
import type { Queryable } from '../../../shared/database.ts';
import { type Caller, generateApiKey, isApiKeyFormat, type KeyMode } from '../domain/api-key.ts';

export class AccessRepository {
  readonly #db: Queryable;
  readonly #secrets: SecretBox;

  constructor(db: Queryable, secrets: SecretBox) {
    this.#db = db;
    this.#secrets = secrets;
  }

  async findCaller(secret: string): Promise<Caller | undefined> {
    if (!isApiKeyFormat(secret)) return undefined;
    const { rows } = await this.#db.query<Caller>(
      `SELECT id AS "apiKeyId", client_id AS "clientId", mode,
              monthly_limit AS "monthlyLimit", requests_per_minute AS "requestsPerMinute"
         FROM api_keys WHERE key_hash = $1 AND revoked_at IS NULL`,
      [sha256(secret)],
    );
    return rows[0];
  }

  async createClient(name: string): Promise<{ id: string; webhookSecret: string }> {
    const id = randomUUID();
    const webhookSecret = `whsec_${randomBytes(32).toString('base64url')}`;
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

  async createKey(clientId: string, mode: KeyMode, limits: { monthlyLimit: number; requestsPerMinute: number }) {
    const { secret, hash, hint } = generateApiKey(mode);
    const id = randomUUID();
    await this.#db.query(
      `INSERT INTO api_keys (id, client_id, mode, hint, key_hash, monthly_limit, requests_per_minute)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, clientId, mode, hint, hash, limits.monthlyLimit, limits.requestsPerMinute],
    );
    return { id, secret };
  }

  async revokeKey(id: string): Promise<boolean> {
    const { rowCount } = await this.#db.query('UPDATE api_keys SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL', [id]);
    return rowCount === 1;
  }

  async listKeys() {
    const { rows } = await this.#db.query(
      `SELECT c.id AS client_id, c.name, k.id AS key_id, k.hint, k.mode, k.monthly_limit, k.requests_per_minute,
              coalesce(u.used, 0) AS used_this_month, k.revoked_at IS NOT NULL AS revoked
         FROM clients c
         LEFT JOIN api_keys k ON k.client_id = c.id
         LEFT JOIN usage_periods u ON u.api_key_id = k.id AND u.period = date_trunc('month', now() AT TIME ZONE 'UTC')::date
        ORDER BY c.created_at, k.created_at`,
    );
    return rows;
  }
}
