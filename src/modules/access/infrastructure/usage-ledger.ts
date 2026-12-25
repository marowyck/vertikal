import type { Queryable, Transaction } from '../../../shared/database.ts';
import type { Caller } from '../domain/api-key.ts';

/** Counts videos per month, for each key and for each client. Changes always run inside the transaction that creates, fails or cancels the video. */
export class UsageLedger {
  /** Returns the limit that was reached, if any. The caller must then roll back. */
  async reserve(tx: Transaction, caller: Caller, period: string, amount: number): Promise<{ exceeded: number } | undefined> {
    const { clientId, apiKeyId, mode, clientLimit, monthlyLimit } = caller;
    // Conditional statements: concurrent requests queue on the row and check the limit again.
    // The client always comes first, so that two requests never wait for each other.
    const client = clientLimit !== null && amount > clientLimit ? 0 : (await tx.query(
      `INSERT INTO client_usage (client_id, mode, period, used) VALUES ($1, $2, $3, $4)
       ON CONFLICT (client_id, mode, period) DO UPDATE SET used = client_usage.used + $4
       WHERE $5::int IS NULL OR client_usage.used + $4 <= $5`,
      [clientId, mode, period, amount, clientLimit],
    )).rowCount;
    if (client !== 1) return { exceeded: clientLimit! };
    const key = monthlyLimit !== null && amount > monthlyLimit ? 0 : (await tx.query(
      `INSERT INTO usage_periods (api_key_id, period, used) VALUES ($1, $2, $3)
       ON CONFLICT (api_key_id, period) DO UPDATE SET used = usage_periods.used + $3
       WHERE $4::int IS NULL OR usage_periods.used + $3 <= $4`,
      [apiKeyId, period, amount, monthlyLimit],
    )).rowCount;
    return key === 1 ? undefined : { exceeded: monthlyLimit! };
  }

  async used(db: Queryable, { clientId, apiKeyId, mode }: Caller, period: string): Promise<{ key: number; client: number }> {
    const { rows } = await db.query<{ key: number; client: number }>(
      `SELECT coalesce((SELECT used FROM usage_periods WHERE api_key_id = $1 AND period = $4), 0) AS key,
              coalesce((SELECT used FROM client_usage WHERE client_id = $2 AND mode = $3 AND period = $4), 0) AS client`,
      [apiKeyId, clientId, mode, period],
    );
    return rows[0]!;
  }

  /** The latest months with any video, newest first. */
  async months(db: Queryable, clientId: string, count: number): Promise<{ month: string; live: number; test: number }[]> {
    const { rows } = await db.query<{ month: string; live: number; test: number }>(
      `SELECT to_char(period, 'YYYY-MM') AS month, coalesce(sum(used) FILTER (WHERE mode = 'live'), 0)::int AS live,
              coalesce(sum(used) FILTER (WHERE mode = 'test'), 0)::int AS test
         FROM client_usage WHERE client_id = $1 GROUP BY period HAVING sum(used) > 0 ORDER BY period DESC LIMIT $2`, [clientId, count],
    );
    return rows;
  }

  async refund(tx: Transaction, apiKeyId: string, period: string): Promise<void> {
    await tx.query(
      `UPDATE client_usage u SET used = greatest(u.used - 1, 0) FROM api_keys k
        WHERE k.id = $1 AND u.client_id = k.client_id AND u.mode = k.mode AND u.period = $2`, [apiKeyId, period],
    );
    await tx.query('UPDATE usage_periods SET used = greatest(used - 1, 0) WHERE api_key_id = $1 AND period = $2', [apiKeyId, period]);
  }
}
