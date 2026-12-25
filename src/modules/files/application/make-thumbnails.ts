import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ObjectStorage } from '../../../shared/object-storage.ts';
import { makeThumbnail, RenderError } from '../../rendering/index.ts';
import type { FileRepository } from '../infrastructure/file-repository.ts';

const WIDTH = 360;
const TIMEOUT_MS = 20_000;

/** Pictures of clients are only opened by the worker, in a process of their own, like those of a video. */
export class MakeThumbnails {
  readonly #files: FileRepository;
  readonly #storage: ObjectStorage;
  readonly #directoryPrefix: string;

  constructor(files: FileRepository, storage: ObjectStorage, directoryPrefix: string) {
    this.#files = files;
    this.#storage = storage;
    this.#directoryPrefix = directoryPrefix;
  }

  /** Two workers may draw the same one: the result is the same. */
  async execute(limit = 20): Promise<void> {
    for (const { id, storageKey } of await this.#files.withoutThumbnail(limit)) {
      const directory = await mkdtemp(this.#directoryPrefix);
      try {
        const [input, output] = [join(directory, 'image'), join(directory, 'thumbnail.jpg')];
        await writeFile(input, await this.#storage.get(storageKey));
        await makeThumbnail({ input, output, width: WIDTH }, { timeoutMs: TIMEOUT_MS });
        const key = `${storageKey}-small.jpg`;
        await this.#storage.upload(key, output, 'image/jpeg');
        if (!(await this.#files.setThumbnail(id, key))) await this.#storage.remove([key]);
      } catch (error) {
        // A damaged picture will not get better. A storage that is down will, and the next round tries again.
        if (!(error instanceof RenderError)) throw error;
        await this.#files.setThumbnail(id, null);
      } finally {
        await rm(directory, { recursive: true, force: true });
      }
    }
  }
}
