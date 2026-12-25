import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';

/** A pool or an open transaction: repositories accept either. */
export type Queryable = Pick<pg.Pool, 'query'>;

export type Transaction = Queryable & { readonly __transaction?: true };

export class Database {
  readonly pool: pg.Pool;

  constructor(connectionString: string) {
    this.pool = new pg.Pool({ connectionString, max: 10 });
    // An idle connection dropped by the server must not take the process down.
    this.pool.on('error', () => {});
  }

  async transaction<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
    const connection = await this.pool.connect();
    try {
      await connection.query('BEGIN');
      const result = await work(connection);
      await connection.query('COMMIT');
      return result;
    } catch (error) {
      await connection.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      connection.release();
    }
  }

  async migrate(directory = new URL('../../migrations/', import.meta.url)): Promise<string[]> {
    const files = (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort();
    return this.transaction(async (tx) => {
      await tx.query('SELECT pg_advisory_xact_lock(727274)');
      await tx.query('CREATE TABLE IF NOT EXISTS migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
      const applied = new Set((await tx.query<{ name: string }>('SELECT name FROM migrations')).rows.map((row) => row.name));
      const pending = files.filter((name) => !applied.has(name));
      for (const name of pending) {
        await tx.query(await readFile(new URL(name, directory), 'utf8'));
        await tx.query('INSERT INTO migrations (name) VALUES ($1)', [name]);
      }
      return pending;
    });
  }

  close(): Promise<void> {
    return this.pool.end();
  }
}
