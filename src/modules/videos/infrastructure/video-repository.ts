import type { Queryable, Transaction } from '../../../shared/database.ts';
import type { VideoQuery, VideoRepository } from '../application/ports.ts';
import { Video, type VideoState } from '../domain/video.ts';

const COLUMNS = `id, client_id AS "clientId", api_key_id AS "apiKeyId", template_id AS "templateId", data, ratio, watermark,
  webhook_url AS "webhookUrl", usage_period::text AS "usagePeriod", status, progress, attempts, output_key AS "outputKey",
  poster_key AS "posterKey", erased_at AS "erasedAt", deleted_at AS "deletedAt",
  CASE WHEN error_code IS NULL THEN NULL ELSE json_build_object('code', error_code, 'message', error_message) END AS error,
  created_at AS "createdAt", started_at AS "startedAt", finished_at AS "finishedAt"`;

const WITHOUT_DATA = COLUMNS.replace(' data,', " '{}'::jsonb AS data,");

export class PostgresVideoRepository implements VideoRepository {
  readonly #db: Queryable;

  constructor(db: Queryable) {
    this.#db = db;
  }

  async insert(tx: Transaction, videos: Video[]): Promise<void> {
    const rows = videos.map(({ state }) => ({
      id: state.id, client_id: state.clientId, api_key_id: state.apiKeyId, template_id: state.templateId, data: state.data,
      ratio: state.ratio,
      watermark: state.watermark, webhook_url: state.webhookUrl, usage_period: state.usagePeriod, status: state.status,
      created_at: state.createdAt,
    }));
    await tx.query(
      `INSERT INTO videos (id, client_id, api_key_id, template_id, data, ratio, watermark, webhook_url, usage_period, status, created_at)
       SELECT id, client_id, api_key_id, template_id, data, ratio, watermark, webhook_url, usage_period, status, created_at
         FROM jsonb_populate_recordset(NULL::videos, $1::jsonb)`,
      [JSON.stringify(rows)],
    );
  }

  async findForClient(id: string, clientId: string): Promise<Video | undefined> {
    const { rows } = await this.#db.query<VideoState>(`SELECT ${COLUMNS} FROM videos WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`, [id, clientId]);
    return rows[0] && Video.restore(rows[0]);
  }

  async listForClient(clientId: string, { status, templateId, batchId, after, limit, withData }: VideoQuery): Promise<Video[]> {
    const { rows } = await this.#db.query<VideoState>(
      `SELECT ${withData ? COLUMNS : WITHOUT_DATA} FROM videos
        WHERE client_id = $1 AND deleted_at IS NULL
          AND ($2::text IS NULL OR status = $2) AND ($3::text IS NULL OR template_id = $3)
          AND ($7::uuid IS NULL OR batch_id = $7)
          AND ($4::timestamptz IS NULL OR (created_at, id) < ($4, $5::uuid))
        ORDER BY created_at DESC, id DESC LIMIT $6`,
      [clientId, status, templateId, after?.createdAt, after?.id, limit, batchId],
    );
    return rows.map((row) => Video.restore(row));
  }

  async findForUpdate(tx: Transaction, id: string): Promise<Video | undefined> {
    const { rows } = await tx.query<VideoState>(`SELECT ${COLUMNS} FROM videos WHERE id = $1 FOR UPDATE`, [id]);
    return rows[0] && Video.restore(rows[0]);
  }

  async save(tx: Transaction, { state }: Video): Promise<void> {
    await tx.query(
      `UPDATE videos SET status = $2, progress = $3, attempts = $4, output_key = $5, error_code = $6, error_message = $7,
              started_at = $8, finished_at = $9, poster_key = $10, erased_at = $11, deleted_at = $12, webhook_url = $13,
              data = CASE WHEN $11::timestamptz IS NULL THEN data ELSE '{}' END
        WHERE id = $1`,
      [state.id, state.status, state.progress, state.attempts, state.outputKey, state.error?.code, state.error?.message,
        state.startedAt, state.finishedAt, state.posterKey, state.erasedAt, state.deletedAt, state.webhookUrl],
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
        WHERE deleted_at IS NULL
          AND ((status = 'queued' AND created_at < now() - make_interval(secs => $1))
            OR (status = 'rendering' AND started_at < now() - make_interval(secs => $2)))
        ORDER BY created_at LIMIT 500`,
      [queuedSeconds, renderingSeconds],
    );
    return rows.map((row) => row.id);
  }

  async findExpired(days: number, limit: number): Promise<string[]> {
    const { rows } = await this.#db.query<{ id: string }>(
      `SELECT id FROM videos WHERE erased_at IS NULL AND finished_at < now() - make_interval(days => $1) ORDER BY finished_at LIMIT $2`,
      [days, limit],
    );
    return rows.map((row) => row.id);
  }

  async findWithLeftoverFiles(limit: number): Promise<Video[]> {
    const { rows } = await this.#db.query<VideoState>(
      `SELECT ${WITHOUT_DATA} FROM videos
        WHERE erased_at IS NOT NULL AND (output_key IS NOT NULL OR poster_key IS NOT NULL) ORDER BY erased_at LIMIT $1`,
      [limit],
    );
    return rows.map((row) => Video.restore(row));
  }

  async needsFile(clientId: string, reference: string): Promise<boolean> {
    const { rowCount } = await this.#db.query(
      `SELECT 1 FROM videos WHERE client_id = $1 AND status IN ('queued', 'rendering') AND deleted_at IS NULL AND strpos(data::text, $2) > 0 LIMIT 1`, [clientId, reference],
    );
    return rowCount === 1;
  }

  async findErasable(clientId: string, limit: number): Promise<string[]> {
    const { rows } = await this.#db.query<{ id: string }>("SELECT id FROM videos WHERE client_id = $1 AND deleted_at IS NULL AND status <> 'rendering' LIMIT $2", [clientId, limit]);
    return rows.map((row) => row.id);
  }

  async hasContent(clientId: string): Promise<boolean> {
    return (await this.#db.query('SELECT 1 FROM videos WHERE client_id = $1 AND (deleted_at IS NULL OR output_key IS NOT NULL OR poster_key IS NOT NULL) LIMIT 1', [clientId])).rowCount === 1;
  }

  async forgetFiles(id: string): Promise<void> {
    await this.#db.query('UPDATE videos SET output_key = NULL, poster_key = NULL WHERE id = $1 AND erased_at IS NOT NULL', [id]);
  }
}
