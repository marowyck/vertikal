import { randomUUID } from 'node:crypto';
import type { Queryable, Transaction } from '../../../shared/database.ts';
import { nextDelay } from '../domain/retry-schedule.ts';
import { sign } from '../domain/signature.ts';

export interface WebhookMessage {
  clientId: string;
  videoId: string;
  url: string;
  event: string;
  data: Record<string, unknown>;
}

export interface WebhookDependencies {
  db: Queryable;
  secretOf(clientId: string): Promise<string>;
  post(url: string, body: string, headers: Record<string, string>, timeoutMs: number): Promise<number>;
}

const TIMEOUT_MS = 10_000;
/** Longer than an attempt can take, so nobody else picks the delivery meanwhile. */
const LEASE_SECONDS = 60;

/**
 * The table is the queue: the delivery is saved in the same transaction that finishes the video,
 * so a crash can delay a webhook but not lose it. Delivery is at least once.
 */
export class Webhooks {
  readonly #deps: WebhookDependencies;

  constructor(deps: WebhookDependencies) {
    this.#deps = deps;
  }

  async schedule(tx: Transaction, message: WebhookMessage): Promise<void> {
    const id = randomUUID();
    const payload = { id, event: message.event, createdAt: new Date().toISOString(), data: message.data };
    await tx.query('INSERT INTO webhook_deliveries (id, client_id, video_id, url, payload) VALUES ($1, $2, $3, $4, $5)', [
      id, message.clientId, message.videoId, message.url, payload,
    ]);
  }

  /** Sends what is due and returns how many were tried. Safe to run in several workers at once. */
  async deliverDue(limit = 20): Promise<number> {
    const { rows } = await this.#deps.db.query<{ id: string; clientId: string; url: string; payload: unknown; attempts: number }>(
      `UPDATE webhook_deliveries SET attempts = attempts + 1, next_attempt_at = now() + make_interval(secs => $2)
        WHERE id IN (SELECT id FROM webhook_deliveries WHERE status = 'pending' AND next_attempt_at <= now()
                      ORDER BY next_attempt_at LIMIT $1 FOR UPDATE SKIP LOCKED)
        RETURNING id, client_id AS "clientId", url, payload, attempts`,
      [limit, LEASE_SECONDS],
    );
    await Promise.all(rows.map((delivery) => this.#deliver(delivery)));
    return rows.length;
  }

  async #deliver(delivery: { id: string; clientId: string; url: string; payload: unknown; attempts: number }): Promise<void> {
    const failure = await this.#attempt(delivery).catch((error: Error) => error.message);
    if (!failure) {
      await this.#deps.db.query(
        "UPDATE webhook_deliveries SET status = 'delivered', delivered_at = now(), last_error = NULL WHERE id = $1", [delivery.id],
      );
      return;
    }
    const delay = nextDelay(delivery.attempts);
    await this.#deps.db.query(
      `UPDATE webhook_deliveries SET status = $2, last_error = $3, next_attempt_at = now() + make_interval(secs => $4) WHERE id = $1`,
      [delivery.id, delay === undefined ? 'failed' : 'pending', failure.slice(0, 300), delay ?? 0],
    );
  }

  /** Returns what went wrong, or undefined. */
  async #attempt({ clientId, url, payload }: { clientId: string; url: string; payload: unknown }): Promise<string | undefined> {
    const body = JSON.stringify(payload);
    const signature = sign(body, await this.#deps.secretOf(clientId), Math.floor(Date.now() / 1000));
    const status = await this.#deps.post(url, body, { 'vertikal-signature': signature }, TIMEOUT_MS);
    return status >= 200 && status < 300 ? undefined : `Receiver answered with status ${status}`;
  }
}
