import type { Queryable, Transaction } from '../../../shared/database.ts';
import type { Brand } from '../domain/brand.ts';

const COLUMNS = 'id, is_default AS "isDefault", details';

export class BrandRepository {
  readonly #db: Queryable;

  constructor(db: Queryable) {
    this.#db = db;
  }

  /** Changes to the brands of one client happen one at a time. */
  async lock(tx: Transaction, clientId: string): Promise<Brand[]> {
    await tx.query('SELECT 1 FROM clients WHERE id = $1 FOR UPDATE', [clientId]);
    return this.list(clientId, tx);
  }

  async list(clientId: string, db: Queryable = this.#db): Promise<Brand[]> {
    return (await db.query<Brand>(`SELECT ${COLUMNS} FROM brands WHERE client_id = $1 ORDER BY created_at, id`, [clientId])).rows;
  }

  async insert(tx: Transaction, clientId: string, { id, isDefault, details }: Brand): Promise<void> {
    await tx.query('INSERT INTO brands (id, client_id, is_default, details) VALUES ($1, $2, $3, $4)', [id, clientId, isDefault, details]);
  }

  async update(tx: Transaction, clientId: string, { id, details }: Brand): Promise<void> {
    await tx.query('UPDATE brands SET details = $3 WHERE client_id = $1 AND id = $2', [clientId, id, details]);
  }

  async delete(tx: Transaction, clientId: string, id: string): Promise<void> {
    await tx.query('DELETE FROM brands WHERE client_id = $1 AND id = $2', [clientId, id]);
  }

  /** When the account is closed. */
  async deleteAll(clientId: string): Promise<void> {
    await this.#db.query('DELETE FROM brands WHERE client_id = $1', [clientId]);
  }

  async setDefault(tx: Transaction, clientId: string, id: string): Promise<void> {
    // In two steps, because there may never be two at the same time.
    await tx.query('UPDATE brands SET is_default = false WHERE client_id = $1 AND is_default AND id <> $2', [clientId, id]);
    await tx.query('UPDATE brands SET is_default = true WHERE client_id = $1 AND id = $2', [clientId, id]);
  }

  async usesFile(clientId: string, reference: string): Promise<boolean> {
    return (await this.#db.query("SELECT 1 FROM brands WHERE client_id = $1 AND $2 IN (details->>'logoUrl', details->>'musicUrl') LIMIT 1", [clientId, reference])).rowCount === 1;
  }
}
