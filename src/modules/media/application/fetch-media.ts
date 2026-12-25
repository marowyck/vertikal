import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileIdOf } from '../../../shared/file-reference.ts';
import type { MediaManifest } from '../../catalog/index.ts';
import { type AudioDemuxer, type ImageInfo, inspectAudio, inspectImage } from '../domain/file-type.ts';
import { MediaError } from '../domain/media-error.ts';
import type { SafeHttp } from '../infrastructure/safe-http.ts';

export interface MediaLimits {
  maxImageBytes: number;
  maxAudioBytes: number;
  maxPixels: number;
  timeoutMs: number;
}

export interface LocalMedia {
  images: Record<string, string>;
  audio?: { file: string; demuxer: AudioDemuxer };
}

const MIN_SIDE = 32;
const MAX_SIDE = 12_000;

/** Type and size, read from the header alone. Throws when the image cannot be used. */
export function checkImage(bytes: Buffer, maxPixels: number): ImageInfo {
  const info = inspectImage(bytes);
  if (!info) throw new MediaError('media_invalid', 'The file is not a JPEG, PNG or WebP image');
  const { width, height } = info;
  if (Math.min(width, height) < MIN_SIDE) throw new MediaError('media_invalid', `The image is too small (${width}x${height})`);
  if (Math.max(width, height) > MAX_SIDE || width * height > maxPixels) {
    throw new MediaError('media_invalid', `The image resolution is too high (${width}x${height})`);
  }
  return info;
}

/** Files kept here, readable only in the name of their owner. */
export interface StoredFiles {
  read(clientId: string, id: string): Promise<Buffer>;
}

export class FetchMedia {
  readonly #http: SafeHttp;
  readonly #limits: MediaLimits;
  readonly #files: StoredFiles;

  constructor(http: SafeHttp, limits: MediaLimits, files: StoredFiles) {
    this.#http = http;
    this.#files = files;
    this.#limits = limits;
  }

  /** Downloads and checks every file of a manifest. File names are ours; nothing from the URL reaches the disk. */
  async execute(clientId: string, manifest: MediaManifest, directory: string): Promise<LocalMedia> {
    const images = Object.entries(manifest.images).map(async ([name, url], index) =>
      this.#named(name, async () => {
        const bytes = await this.#read(clientId, url, this.#limits.maxImageBytes);
        checkImage(bytes, this.#limits.maxPixels);
        const file = join(directory, `image-${index}`);
        await writeFile(file, bytes);
        return [name, file] as const;
      }));
    const audio = manifest.audio === undefined ? undefined : this.#named('music', async () => {
      const bytes = await this.#read(clientId, manifest.audio!, this.#limits.maxAudioBytes);
      const demuxer = inspectAudio(bytes);
      if (!demuxer) throw new MediaError('media_invalid', 'The file is not MP3, M4A, WAV or OGG audio');
      const file = join(directory, 'audio');
      await writeFile(file, bytes);
      return { file, demuxer };
    });
    const [entries, track] = await Promise.all([Promise.all(images), audio]);
    return { images: Object.fromEntries(entries), ...(track ? { audio: track } : {}) };
  }

  #read(clientId: string, url: string, maxBytes: number): Promise<Buffer> {
    const fileId = fileIdOf(url);
    if (fileId) return this.#files.read(clientId, fileId);
    return this.#http.download(url, { maxBytes, timeoutMs: this.#limits.timeoutMs });
  }

  /** Tells the client which of the files was the problem. */
  async #named<T>(name: string, work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof MediaError) throw new MediaError(error.code, `${name}: ${error.message}`, error.retryable);
      throw error;
    }
  }
}
