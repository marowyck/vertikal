import type { Queryable } from '../../../shared/database.ts';
import type { EventView, NewEvent } from '../domain/event.ts';

export class HistoryRepository {
  readonly #db: Queryable;

  constructor(db: Queryable) {
    this.#db = db;
  }

  async record({ actor, action, clientId, details = {} }: NewEvent): Promise<void> {
    await this.#db.query(
      `INSERT INTO history (actor_kind, actor, client_id, client_name, action, details)
       VALUES ($1, $2, $3, (SELECT name FROM clients WHERE id = $3), $4, $5)`,
      [actor.kind, actor.kind === 'command' ? null : actor.email, clientId ?? null, action, details],
    );
  }

  /** Newest first, before the event with id `before`. */
  async list({ clientId, before, limit }: { clientId?: string | undefined; before?: string | undefined; limit: number }): Promise<EventView[]> {
    return (await this.#db.query<EventView>(
      `SELECT id::text, at, actor_kind AS "actorKind", actor, client_id AS "clientId", client_name AS "clientName", action, details FROM history
        WHERE ($1::uuid IS NULL OR client_id = $1) AND ($2::bigint IS NULL OR history.id < $2) ORDER BY history.id DESC LIMIT $3`, [clientId ?? null, before ?? null, limit],
    )).rows;
  }

  /** The facts stay, without the addresses of the people of the client. */
  async forgetPeople(clientId: string): Promise<void> {
    await this.#db.query("UPDATE history SET actor = CASE WHEN actor_kind = 'member' THEN NULL ELSE actor END, details = details - 'email' WHERE client_id = $1", [clientId]);
  }
}
