import type { PagePosition } from '../../../shared/cursor.ts';
import type { Queryable, Transaction } from '../../../shared/database.ts';

export type FileKind = 'image' | 'audio';

export interface StoredFile {
  id: string;
  clientId: string;
  name: string;
  kind: FileKind;
  contentType: string;
  bytes: number;
  width: number | null;
  height: number | null;
  storageKey: string;
  thumbnailKey: string | null;
  createdAt: Date;
}

const COLUMNS = `id, client_id AS "clientId", name, kind, content_type AS "contentType", bytes, width, height,
  storage_key AS "storageKey", thumbnail_key AS "thumbnailKey", created_at AS "createdAt"`;

export class FileRepository {
  readonly #db: Queryable;

  constructor(db: Queryable) {
    this.#db = db;
  }

  /** Uploads of one client are counted one at a time, so that several at once cannot go over the space. */
  async lockSpace(tx: Transaction, clientId: string): Promise<number> {
    await tx.query('SELECT 1 FROM clients WHERE id = $1 FOR UPDATE', [clientId]);
    return this.usedBytes(clientId, tx);
  }

  async usedBytes(clientId: string, db: Queryable = this.#db): Promise<number> {
    return Number((await db.query<{ total: string }>('SELECT coalesce(sum(bytes), 0) AS total FROM files WHERE client_id = $1', [clientId])).rows[0]!.total);
  }

  async insert(tx: Transaction, file: StoredFile): Promise<void> {
    await tx.query(
      `INSERT INTO files (id, client_id, name, kind, content_type, bytes, width, height, storage_key, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [file.id, file.clientId, file.name, file.kind, file.contentType, file.bytes, file.width, file.height, file.storageKey, file.createdAt],
    );
  }

  /** The client is part of every query: a file of someone else simply does not exist. */
  async find(clientId: string, id: string, db: Queryable = this.#db): Promise<StoredFile | undefined> {
    return (await db.query<StoredFile>(`SELECT ${COLUMNS} FROM files WHERE client_id = $1 AND id = $2`, [clientId, id])).rows[0];
  }

  async findMany(clientId: string, ids: string[]): Promise<StoredFile[]> {
    if (ids.length === 0) return [];
    return (await this.#db.query<StoredFile>(`SELECT ${COLUMNS} FROM files WHERE client_id = $1 AND id = ANY($2::uuid[])`, [clientId, ids])).rows;
  }

  async list(clientId: string, { kind, after, limit }: { kind: FileKind | undefined; after: PagePosition | undefined; limit: number }): Promise<StoredFile[]> {
    return (await this.#db.query<StoredFile>(
      `SELECT ${COLUMNS} FROM files WHERE client_id = $1 AND ($2::text IS NULL OR kind = $2)
          AND ($3::timestamptz IS NULL OR (created_at, id) < ($3, $4::uuid))
        ORDER BY created_at DESC, id DESC LIMIT $5`,
      [clientId, kind, after?.createdAt, after?.id, limit],
    )).rows;
  }

  async delete(tx: Transaction, id: string): Promise<void> {
    await tx.query('DELETE FROM files WHERE id = $1', [id]);
  }

  async withoutThumbnail(limit: number): Promise<StoredFile[]> {
    return (await this.#db.query<StoredFile>(
      `SELECT ${COLUMNS} FROM files WHERE kind = 'image' AND thumbnail_tried_at IS NULL ORDER BY created_at LIMIT $1`, [limit],
    )).rows;
  }

  /** False when the file was deleted in the meantime. */
  async setThumbnail(id: string, key: string | null): Promise<boolean> {
    return (await this.#db.query('UPDATE files SET thumbnail_key = $2, thumbnail_tried_at = now() WHERE id = $1', [id, key])).rowCount === 1;
  }
}
