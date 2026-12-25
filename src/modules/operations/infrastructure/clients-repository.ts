import type { Queryable } from '../../../shared/database.ts';

export type ClientStatus = 'active' | 'suspended' | 'closing' | 'closed';

export interface ClientSummary {
  id: string;
  name: string;
  status: ClientStatus;
  createdAt: Date;
  live: { used: number; limit: number };
  test: { used: number; limit: number };
  /** Videos that failed in the last 30 days. */
  failures: number;
  lastVideoAt: Date | null;
  fileBytes: number;
  people: number;
}

const used = (mode: string) => `(SELECT used FROM client_usage u WHERE u.client_id = c.id AND u.mode = '${mode}' AND u.period = date_trunc('month', now() AT TIME ZONE 'UTC')::date)`;
const amount = (mode: string) => `json_build_object('used', coalesce(${used(mode)}, 0), 'limit', coalesce(c.${mode}_limit, 0))`;
const RECENT_FAILURES = "status = 'failed' AND finished_at > now() - interval '30 days'";

/** Numbers and states of every client. What is inside videos, files and brands is not read here. */
export class ClientsRepository {
  readonly #db: Queryable;

  constructor(db: Queryable) {
    this.#db = db;
  }

  async list(id?: string): Promise<ClientSummary[]> {
    return (await this.#db.query<ClientSummary>(
      `SELECT c.id, c.name, c.created_at AS "createdAt",
              CASE WHEN c.erased_at IS NOT NULL THEN 'closed' WHEN c.closed_at IS NOT NULL THEN 'closing' WHEN c.suspended_at IS NOT NULL THEN 'suspended' ELSE 'active' END AS status,
              ${amount('live')} AS live, ${amount('test')} AS test,
              coalesce(v.failures, 0) AS failures, v.last AS "lastVideoAt",
              (SELECT coalesce(sum(bytes), 0)::float8 FROM files f WHERE f.client_id = c.id) AS "fileBytes",
              (SELECT count(*)::int FROM members m WHERE m.client_id = c.id) AS people
         FROM clients c
         LEFT JOIN (SELECT client_id, count(*) FILTER (WHERE ${RECENT_FAILURES})::int AS failures, max(created_at) AS last FROM videos GROUP BY client_id) v ON v.client_id = c.id
        WHERE $1::uuid IS NULL OR c.id = $1 ORDER BY c.closed_at IS NOT NULL, lower(c.name), c.id`, [id ?? null],
    )).rows;
  }

  /** Why videos failed, by code. */
  async failures(clientId: string): Promise<{ code: string; count: number }[]> {
    return (await this.#db.query<{ code: string; count: number }>(
      `SELECT error_code AS code, count(*)::int AS count FROM videos WHERE client_id = $1 AND ${RECENT_FAILURES} GROUP BY 1 ORDER BY 2 DESC, 1`, [clientId],
    )).rows;
  }

  /** False when there is no such client, or it was closed. */
  async setSuspended(id: string, suspended: boolean): Promise<boolean> {
    return (await this.#db.query('UPDATE clients SET suspended_at = CASE WHEN $2 THEN coalesce(suspended_at, now()) END WHERE id = $1 AND closed_at IS NULL', [id, suspended])).rowCount === 1;
  }

  async setClosed(id: string): Promise<boolean> {
    return (await this.#db.query('UPDATE clients SET closed_at = now(), suspended_at = coalesce(suspended_at, now()) WHERE id = $1 AND closed_at IS NULL', [id])).rowCount === 1;
  }

  async toErase(): Promise<string[]> {
    return (await this.#db.query<{ id: string }>('SELECT id FROM clients WHERE closed_at IS NOT NULL AND erased_at IS NULL ORDER BY closed_at')).rows.map(({ id }) => id);
  }

  async setErased(id: string): Promise<void> {
    await this.#db.query('UPDATE clients SET erased_at = now() WHERE id = $1', [id]);
  }

  /** For a client that could not be completely created. */
  async discard(id: string): Promise<void> {
    await this.#db.query('DELETE FROM clients WHERE id = $1', [id]);
  }
}
