import { randomUUID } from 'node:crypto';
import { decodeCursor, encodeCursor } from '../../../shared/cursor.ts';
import type { Database } from '../../../shared/database.ts';
import { AppError } from '../../../shared/errors.ts';
import { fileReference } from '../../../shared/file-reference.ts';
import type { ObjectStorage } from '../../../shared/object-storage.ts';
import { checkImage, inspectAudio, MediaError, type MediaLimits } from '../../media/index.ts';
import type { FileKind, FileRepository, StoredFile } from '../infrastructure/file-repository.ts';

export interface FileView {
  id: string;
  /** What goes in a request, in place of an address. */
  reference: string;
  name: string;
  kind: FileKind;
  contentType: string;
  bytes: number;
  width: number | null;
  height: number | null;
  url: string;
  thumbnailUrl: string | null;
  createdAt: string;
}

export interface FileLibraryDependencies {
  db: Database;
  files: FileRepository;
  storage: ObjectStorage;
  limits: MediaLimits;
  maxBytesPerClient: number;
  /** Says what still needs the file, if anything. */
  usedBy(clientId: string, reference: string): Promise<'video' | 'brand' | undefined>;
  onStorageError(error: unknown): void;
}

const AUDIO_TYPES = { mp3: 'audio/mpeg', mov: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg' };

/** The photos, logos and music a client keeps here instead of on a server of its own. */
export class FileLibrary {
  readonly #deps: FileLibraryDependencies;

  constructor(deps: FileLibraryDependencies) {
    this.#deps = deps;
  }

  async upload(clientId: string, name: string, bytes: Buffer): Promise<FileView> {
    const { db, files, storage, maxBytesPerClient, onStorageError } = this.#deps;
    const id = randomUUID();
    const file: StoredFile = {
      id, clientId, name, ...this.#inspect(bytes), bytes: bytes.length, storageKey: `files/${clientId}/${id}`, thumbnailKey: null, createdAt: new Date(),
    };
    const assertSpace = (used: number) => {
      if (used + bytes.length <= maxBytesPerClient) return;
      throw new AppError('storage_full', `Your files may take up to ${Math.floor(maxBytesPerClient / 1024 / 1024)} MB. Delete some and try again`);
    };
    // Checked before to spare a useless upload, and again when it counts.
    assertSpace(await files.usedBytes(clientId));
    await storage.put(file.storageKey, bytes, file.contentType);
    try {
      await db.transaction(async (tx) => {
        assertSpace(await files.lockSpace(tx, clientId));
        await files.insert(tx, file);
      });
    } catch (error) {
      await storage.remove([file.storageKey]).catch(onStorageError);
      throw error;
    }
    return this.#view(file);
  }

  /** The content decides, not the name or the header. */
  #inspect(bytes: Buffer): Pick<StoredFile, 'kind' | 'contentType' | 'width' | 'height'> {
    const { limits } = this.#deps;
    const demuxer = inspectAudio(bytes);
    if (demuxer) {
      if (bytes.length > limits.maxAudioBytes) throw new AppError('media_invalid', 'The file is too large');
      return { kind: 'audio', contentType: AUDIO_TYPES[demuxer], width: null, height: null };
    }
    try {
      if (bytes.length > limits.maxImageBytes) throw new MediaError('media_invalid', 'The file is too large');
      const { type, width, height } = checkImage(bytes, limits.maxPixels);
      return { kind: 'image', contentType: `image/${type}`, width, height };
    } catch (error) {
      if (error instanceof MediaError) throw new AppError('media_invalid', error.message);
      throw error;
    }
  }

  async list(clientId: string, { kind, limit, cursor }: { kind?: FileKind | undefined; limit: number; cursor?: string | undefined }) {
    const { files, maxBytesPerClient } = this.#deps;
    const after = cursor === undefined ? undefined : decodeCursor(cursor);
    const [found, usedBytes] = await Promise.all([files.list(clientId, { kind, after, limit: limit + 1 }), files.usedBytes(clientId)]);
    const page = found.slice(0, limit);
    return {
      files: await Promise.all(page.map((file) => this.#view(file))), nextCursor: found.length > limit ? encodeCursor(page.at(-1)!) : null,
      usedBytes, maxBytes: maxBytesPerClient,
    };
  }

  async get(clientId: string, id: string): Promise<FileView> {
    const file = await this.#deps.files.find(clientId, id);
    if (!file) throw new AppError('not_found', 'File not found');
    return this.#view(file);
  }

  async delete(clientId: string, id: string): Promise<void> {
    const { db, files, storage, usedBy, onStorageError } = this.#deps;
    const file = await files.find(clientId, id);
    if (!file) throw new AppError('not_found', 'File not found');
    const user = await usedBy(clientId, fileReference(id));
    if (user) {
      throw new AppError('file_in_use', user === 'brand' ? 'A brand uses this file. Change the brand first' : 'A video being made needs this file. Try again once it has finished');
    }
    await db.transaction((tx) => files.delete(tx, id));
    await storage.remove([file.storageKey, ...(file.thumbnailKey ? [file.thumbnailKey] : [])]).catch(onStorageError);
  }

  /** When the account is closed. The objects go first: a row without its object is harmless, and the other way around it would be forgotten. */
  async deleteAll(clientId: string): Promise<void> {
    const { db, files, storage } = this.#deps;
    let page: StoredFile[];
    while ((page = await files.list(clientId, { kind: undefined, after: undefined, limit: 100 })).length > 0) {
      await storage.remove(page.flatMap(({ storageKey, thumbnailKey }) => (thumbnailKey ? [storageKey, thumbnailKey] : [storageKey])));
      await db.transaction(async (tx) => {
        for (const { id } of page) await files.delete(tx, id);
      });
    }
  }

  /** For the worker. Asks who the file belongs to once more, even though the request was checked. */
  async read(clientId: string, id: string): Promise<Buffer> {
    const file = await this.#deps.files.find(clientId, id);
    if (!file) throw new MediaError('media_unavailable', 'The file was deleted');
    return this.#deps.storage.get(file.storageKey);
  }

  async #view(file: StoredFile): Promise<FileView> {
    const { id, name, kind, contentType, bytes, width, height, storageKey, thumbnailKey, createdAt } = file;
    const [{ url }, thumbnail] = await Promise.all([
      this.#deps.storage.temporaryUrl(storageKey, name), thumbnailKey ? this.#deps.storage.temporaryUrl(thumbnailKey, `${id}.jpg`) : undefined,
    ]);
    return {
      id, reference: fileReference(id), name, kind, contentType, bytes, width, height, url, thumbnailUrl: thumbnail?.url ?? null, createdAt: createdAt.toISOString(),
    };
  }
}
