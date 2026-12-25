import type { Queryable, Transaction } from '../../../shared/database.ts';
import type { IdempotencyStore } from '../application/ports.ts';

export class PostgresIdempotencyStore implements IdempotencyStore {
  readonly #db: Queryable;

  constructor(db: Queryable) {
    this.#db = db;
  }

  async find(apiKeyId: string, key: string) {
    return (await this.#db.query<{ fingerprint: string; response: unknown }>(
      `SELECT fingerprint, response FROM idempotency_keys
        WHERE api_key_id = $1 AND key = $2 AND response IS NOT NULL AND created_at >= now() - interval '24 hours'`, [apiKeyId, key],
    )).rows[0];
  }

  async claim(tx: Transaction, apiKeyId: string, key: string, fingerprint: string) {
    await tx.query("DELETE FROM idempotency_keys WHERE api_key_id = $1 AND created_at < now() - interval '24 hours'", [apiKeyId]);
    // When two equal requests race, the second waits here until the first commits or rolls back.
    const { rowCount } = await tx.query(
      'INSERT INTO idempotency_keys (api_key_id, key, fingerprint) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
      [apiKeyId, key, fingerprint],
    );
    if (rowCount === 1) return undefined;
    const { rows } = await tx.query<{ fingerprint: string; response: unknown }>(
      'SELECT fingerprint, response FROM idempotency_keys WHERE api_key_id = $1 AND key = $2', [apiKeyId, key],
    );
    return rows[0]!;
  }

  async saveResponse(tx: Transaction, apiKeyId: string, key: string, response: unknown): Promise<void> {
    await tx.query('UPDATE idempotency_keys SET response = $3 WHERE api_key_id = $1 AND key = $2', [
      apiKeyId, key, JSON.stringify(response),
    ]);
  }
}
