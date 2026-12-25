import type { Queryable, Transaction } from '../../../shared/database.ts';
import type { BatchRepository, BatchVideo, BatchView } from '../application/ports.ts';

const VIEW = `SELECT b.id, b.name, b.total, b.created_at AS "createdAt",
    count(v.id)::int AS created,
    count(*) FILTER (WHERE v.status = 'ready' AND v.erased_at IS NULL)::int AS ready,
    count(*) FILTER (WHERE v.status = 'failed')::int AS failed,
    count(*) FILTER (WHERE v.status IN ('queued', 'rendering'))::int AS active
  FROM batches b LEFT JOIN videos v ON v.batch_id = b.id AND v.deleted_at IS NULL`;

export class PostgresBatchRepository implements BatchRepository {
  readonly #db: Queryable;

  constructor(db: Queryable) {
    this.#db = db;
  }

  async open(batch: { id: string; clientId: string; name: string; total: number }): Promise<boolean> {
    await this.#db.query('INSERT INTO batches (id, client_id, name, total) VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING', [batch.id, batch.clientId, batch.name, batch.total]);
    const { rowCount } = await this.#db.query('SELECT 1 FROM batches WHERE id = $1 AND client_id = $2 AND total = $3', [batch.id, batch.clientId, batch.total]);
    return rowCount === 1;
  }

  async totalOf(id: string, clientId: string): Promise<number | undefined> {
    const { rows } = await this.#db.query<{ total: number }>('SELECT total FROM batches WHERE id = $1 AND client_id = $2', [id, clientId]);
    return rows[0]?.total;
  }

  async place(tx: Transaction, id: string, videoIds: string[], offset: number): Promise<void> {
    await tx.query(
      `UPDATE videos SET batch_id = $1, batch_position = $3 + n.position - 1
         FROM unnest($2::uuid[]) WITH ORDINALITY AS n (id, position) WHERE videos.id = n.id`,
      [id, videoIds, offset],
    );
  }

  async list(clientId: string, limit: number): Promise<BatchView[]> {
    const { rows } = await this.#db.query<BatchView>(`${VIEW} WHERE b.client_id = $1 GROUP BY b.id HAVING count(v.id) > 0 ORDER BY b.created_at DESC, b.id LIMIT $2`, [clientId, limit]);
    return rows;
  }

  async find(id: string, clientId: string): Promise<BatchView | undefined> {
    const { rows } = await this.#db.query<BatchView>(`${VIEW} WHERE b.id = $1 AND b.client_id = $2 GROUP BY b.id`, [id, clientId]);
    return rows[0];
  }

  async readyVideos(id: string, clientId: string): Promise<BatchVideo[]> {
    const { rows } = await this.#db.query<BatchVideo>(
      `SELECT id, template_id AS "templateId", data, output_key AS "outputKey", batch_position AS position FROM videos
        WHERE batch_id = $1 AND client_id = $2 AND status = 'ready' AND erased_at IS NULL AND deleted_at IS NULL AND output_key IS NOT NULL
        ORDER BY batch_position`,
      [id, clientId],
    );
    return rows;
  }

  async deleteAll(clientId: string): Promise<void> {
    await this.#db.query('DELETE FROM batches WHERE client_id = $1', [clientId]);
    await this.#db.query('DELETE FROM webhook_deliveries WHERE client_id = $1', [clientId]);
    await this.#db.query('DELETE FROM idempotency_keys WHERE api_key_id IN (SELECT id FROM api_keys WHERE client_id = $1)', [clientId]);
  }

  async forgetEmpty(): Promise<void> {
    await this.#db.query(
      `DELETE FROM batches b WHERE created_at < now() - interval '1 day'
          AND NOT EXISTS (SELECT 1 FROM videos WHERE batch_id = b.id AND erased_at IS NULL)`,
    );
  }
}
