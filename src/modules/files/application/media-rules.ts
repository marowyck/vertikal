import { fileIdOf, isFileReference } from '../../../shared/file-reference.ts';
import type { UrlPolicy } from '../../media/index.ts';
import type { FileKind, FileRepository } from '../infrastructure/file-repository.ts';

export interface MediaUse {
  value: string;
  kind: FileKind;
}

/** Decides if a client may use an address, or a file it says is its own. */
export class MediaRules {
  readonly #files: FileRepository;
  readonly #urls: UrlPolicy;

  constructor(files: FileRepository, urls: UrlPolicy) {
    this.#files = files;
    this.#urls = urls;
  }

  /** One query for everything. The result tells what is wrong with a value, if anything is. */
  async load(clientId: string, uses: MediaUse[]): Promise<(use: MediaUse) => string | undefined> {
    const ids = new Set(uses.flatMap(({ value }) => fileIdOf(value) ?? []));
    const kinds = new Map((await this.#files.findMany(clientId, [...ids])).map(({ id, kind }) => [id, kind]));
    return ({ value, kind }) => {
      if (!isFileReference(value)) return this.#urls.violation(value);
      const found = kinds.get(fileIdOf(value) ?? '');
      if (!found) return 'There is no such file';
      if (found !== kind) return kind === 'image' ? 'This file is not an image' : 'This file is not audio';
      return undefined;
    };
  }
}
