import type { Queryable, Transaction } from '../../../shared/database.ts';
import type { VideoRepository } from '../application/ports.ts';
import { Video, type VideoState } from '../domain/video.ts';

const COLUMNS = `id, client_id AS "clientId", api_key_id AS "apiKeyId", template_id AS "templateId", data, watermark,
  webhook_url AS "webhookUrl", usage_period::text AS "usagePeriod", status, progress, attempts, output_key AS "outputKey",
  CASE WHEN error_code IS NULL THEN NULL ELSE json_build_object('code', error_code, 'message', error_message) END AS error,
  created_at AS "createdAt", started_at AS "startedAt", finished_at AS "finishedAt"`;

export class PostgresVideoRepository implements VideoRepository {
  readonly #db: Queryable;

  constructor(db: Queryable) {
    this.#db = db;
  }

  async insert(tx: Transaction, videos: Video[]): Promise<void> {
    const rows = videos.map(({ state }) => ({
      id: state.id, client_id: state.clientId, api_key_id: state.apiKeyId, template_id: state.templateId, data: state.data,
      watermark: state.watermark, webhook_url: state.webhookUrl, usage_period: state.usagePeriod, status: state.status,
      created_at: state.createdAt,
    }));
    await tx.query(
      `INSERT INTO videos (id, client_id, api_key_id, template_id, data, watermark, webhook_url, usage_period, status, created_at)
       SELECT id, client_id, api_key_id, template_id, data, watermark, webhook_url, usage_period, status, created_at
         FROM jsonb_populate_recordset(NULL::videos, $1::jsonb)`,
      [JSON.stringify(rows)],
    );
  }

  async findForClient(id: string, clientId: string): Promise<Video | undefined> {
    const { rows } = await this.#db.query<VideoState>(`SELECT ${COLUMNS} FROM videos WHERE id = $1 AND client_id = $2`, [id, clientId]);
    return rows[0] && Video.restore(rows[0]);
  }

  async findForUpdate(tx: Transaction, id: string): Promise<Video | undefined> {
    const { rows } = await tx.query<VideoState>(`SELECT ${COLUMNS} FROM videos WHERE id = $1 FOR UPDATE`, [id]);
    return rows[0] && Video.restore(rows[0]);
  }

  async save(tx: Transaction, { state }: Video): Promise<void> {
    await tx.query(
      `UPDATE videos SET status = $2, progress = $3, attempts = $4, output_key = $5, error_code = $6, error_message = $7,
              started_at = $8, finished_at = $9 WHERE id = $1`,
      [state.id, state.status, state.progress, state.attempts, state.outputKey, state.error?.code, state.error?.message,
        state.startedAt, state.finishedAt],
    );
  }

  async saveProgress(id: string, attempt: number, progress: number): Promise<void> {
    await this.#db.query(
      "UPDATE videos SET progress = greatest(progress, $3) WHERE id = $1 AND attempts = $2 AND status = 'rendering'",
      [id, attempt, progress],
    );
  }

  async findStranded(queuedSeconds: number, renderingSeconds: number): Promise<string[]> {
    const { rows } = await this.#db.query<{ id: string }>(
      `SELECT id FROM videos
        WHERE (status = 'queued' AND created_at < now() - make_interval(secs => $1))
           OR (status = 'rendering' AND started_at < now() - make_interval(secs => $2))
        ORDER BY created_at LIMIT 500`,
      [queuedSeconds, renderingSeconds],
    );
    return rows.map((row) => row.id);
  }
}
