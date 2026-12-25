import type { Queryable, Transaction } from '../../../shared/database.ts';

/** Counts videos per key and month. Changes always run inside the transaction that creates, fails or cancels the video. */
export class UsageLedger {
  /** Takes `amount` from the month, or nothing at all when it would go over the limit. */
  async reserve(tx: Transaction, apiKeyId: string, period: string, amount: number, limit: number): Promise<boolean> {
    if (amount > limit) return false;
    // A single conditional statement: concurrent requests queue on the row and re-check the limit.
    const { rowCount } = await tx.query(
      `INSERT INTO usage_periods (api_key_id, period, used) VALUES ($1, $2, $3)
       ON CONFLICT (api_key_id, period) DO UPDATE SET used = usage_periods.used + $3
       WHERE usage_periods.used + $3 <= $4`,
      [apiKeyId, period, amount, limit],
    );
    return rowCount === 1;
  }

  async used(db: Queryable, apiKeyId: string, period: string): Promise<number> {
    const { rows } = await db.query<{ used: number }>('SELECT used FROM usage_periods WHERE api_key_id = $1 AND period = $2', [apiKeyId, period]);
    return rows[0]?.used ?? 0;
  }

  async refund(tx: Transaction, apiKeyId: string, period: string): Promise<void> {
    await tx.query('UPDATE usage_periods SET used = greatest(used - 1, 0) WHERE api_key_id = $1 AND period = $2', [apiKeyId, period]);
  }
}
