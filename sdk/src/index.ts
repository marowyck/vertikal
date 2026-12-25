import { VertikalError, VideoFailedError, WaitTimeoutError } from './errors.ts';
import { Http, sleep } from './http.ts';
import type {
  Brand, BrandInput, CreatedVideo, FilePage, Preview, PreviewRequest, ReadyVideo, StoredFile, Usage, Video, VideoRequest, VideoStatus,
} from './types.ts';

export { type FieldError, VertikalError, VideoFailedError, WaitTimeoutError } from './errors.ts';
export type * from './templates.ts';
export type * from './types.ts';
export { verifyWebhook } from './webhook.ts';

export interface VertikalOptions {
  /** `vk_live_…` or `vk_test_…`. Keep it on your server: whoever has it can use your limit. */
  apiKey: string;
  /** Address of the API, such as `https://api.example.com`. */
  baseUrl: string;
  /** For each attempt. Default: 40 seconds, enough for previews. */
  timeoutMs?: number;
  /** After network problems and temporary refusals. Default: 3. */
  maxRetries?: number;
  fetch?: typeof fetch;
}

export interface CreateOptions {
  /** Your own identifier of the order. Repeating it within 24 hours returns the first answer instead of a new video. */
  idempotencyKey?: string;
  signal?: AbortSignal;
}

export interface ListOptions {
  status?: VideoStatus;
  template?: string;
  /** 1 to 100. Default: 20. */
  limit?: number;
  cursor?: string;
  signal?: AbortSignal;
}

export interface WaitOptions {
  /** Default: 10 minutes. */
  timeoutMs?: number;
  /** Time between checks. Default: 2 seconds. */
  intervalMs?: number;
  onProgress?: (video: Video) => void;
  signal?: AbortSignal;
}

class Videos {
  readonly #http: Http;

  constructor(http: Http) {
    this.#http = http;
  }

  create(request: VideoRequest, options: CreateOptions = {}): Promise<CreatedVideo> {
    return this.#create('/v1/videos', request, options);
  }

  /** Up to 100, all or nothing. */
  async createBatch(requests: VideoRequest[], options: CreateOptions = {}): Promise<CreatedVideo[]> {
    return (await this.#create<{ videos: CreatedVideo[] }>('/v1/videos/batch', { videos: requests }, options)).videos;
  }

  get(id: string, options: { signal?: AbortSignal } = {}): Promise<Video> {
    return this.#http.request('GET', `/v1/videos/${encodeURIComponent(id)}`, options);
  }

  /** One page, newest first. */
  list({ signal, ...query }: ListOptions = {}): Promise<{ videos: Video[]; nextCursor: string | null }> {
    return this.#http.request('GET', '/v1/videos', { query, signal });
  }

  /** Every video, page after page: `for await (const video of vertikal.videos.listAll())`. */
  async *listAll(options: Omit<ListOptions, 'cursor'> = {}): AsyncGenerator<Video, void, undefined> {
    let cursor: string | undefined;
    do {
      const page = await this.list({ limit: 100, ...options, ...(cursor ? { cursor } : {}) });
      yield* page.videos;
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
  }

  /** Removes files and data for good. Cancels a video that is still in the queue. */
  async delete(id: string, options: { signal?: AbortSignal } = {}): Promise<void> {
    await this.#http.request('DELETE', `/v1/videos/${encodeURIComponent(id)}`, options);
  }

  /** Resolves once the video can be downloaded. Throws VideoFailedError or WaitTimeoutError. */
  async waitUntilReady(id: string, options: WaitOptions = {}): Promise<ReadyVideo> {
    const { timeoutMs = 600_000, intervalMs = 2_000, onProgress, signal } = options;
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const video = await this.get(id, signal ? { signal } : {});
      onProgress?.(video);
      if (video.status === 'failed') throw new VideoFailedError(id, video.error!);
      if (video.status === 'ready') {
        if (video.erasedAt) throw new VertikalError('The files of this video were already erased', { code: 'video_erased', status: 200 });
        return video as ReadyVideo;
      }
      if (Date.now() + intervalMs > deadline) throw new WaitTimeoutError(id, timeoutMs);
      await sleep(intervalMs, signal);
    }
  }

  #create<T>(path: string, body: unknown, { idempotencyKey = crypto.randomUUID(), signal }: CreateOptions): Promise<T> {
    // Even without a key of yours, one is sent, so that a retry never makes a second video.
    return this.#http.request('POST', path, { body, headers: { 'idempotency-key': idempotencyKey }, signal });
  }
}

class Files {
  readonly #http: Http;

  constructor(http: Http) {
    this.#http = http;
  }

  /** Keeps a photo, logo or music, and returns the `reference` to use in requests. */
  upload(bytes: Blob | ArrayBuffer | Uint8Array, options: { name: string; signal?: AbortSignal }): Promise<StoredFile> {
    const { name, signal } = options;
    return this.#http.request('POST', '/v1/files', { query: { name }, body: bytes, repeatable: false, signal });
  }

  /** One page, newest first. */
  list(options: { kind?: StoredFile['kind']; limit?: number; cursor?: string; signal?: AbortSignal } = {}): Promise<FilePage> {
    const { signal, ...query } = options;
    return this.#http.request('GET', '/v1/files', { query, signal });
  }

  get(id: string, options: { signal?: AbortSignal } = {}): Promise<StoredFile> {
    return this.#http.request('GET', `/v1/files/${encodeURIComponent(id)}`, options);
  }

  async delete(id: string, options: { signal?: AbortSignal } = {}): Promise<void> {
    await this.#http.request('DELETE', `/v1/files/${encodeURIComponent(id)}`, options);
  }
}

class Brands {
  readonly #http: Http;

  constructor(http: Http) {
    this.#http = http;
  }

  async list(options: { signal?: AbortSignal } = {}): Promise<Brand[]> {
    return (await this.#http.request<{ brands: Brand[] }>('GET', '/v1/brands', options)).brands;
  }

  create(brand: BrandInput, options: { signal?: AbortSignal } = {}): Promise<Brand> {
    return this.#http.request('POST', '/v1/brands', { body: brand, repeatable: false, ...options });
  }

  /** Fields left out are removed. */
  replace(id: string, brand: BrandInput, options: { signal?: AbortSignal } = {}): Promise<Brand> {
    return this.#http.request('PUT', `/v1/brands/${encodeURIComponent(id)}`, { body: brand, ...options });
  }

  async delete(id: string, options: { signal?: AbortSignal } = {}): Promise<void> {
    await this.#http.request('DELETE', `/v1/brands/${encodeURIComponent(id)}`, options);
  }
}

export class Vertikal {
  readonly videos: Videos;
  readonly files: Files;
  readonly brands: Brands;
  readonly #http: Http;

  constructor({ apiKey, baseUrl, timeoutMs = 40_000, maxRetries = 3, fetch: request = fetch }: VertikalOptions) {
    if (!apiKey) throw new TypeError('apiKey is required');
    if (!baseUrl) throw new TypeError('baseUrl is required');
    this.#http = new Http({ apiKey, baseUrl: baseUrl.replace(/\/+$/, ''), timeoutMs, maxRetries, fetch: request });
    this.videos = new Videos(this.#http);
    this.files = new Files(this.#http);
    this.brands = new Brands(this.#http);
  }

  /** One picture per scene, in about a second. Uses nothing of your month. */
  preview(request: PreviewRequest, options: { signal?: AbortSignal } = {}): Promise<Preview> {
    return this.#http.request('POST', '/v1/previews', { body: request, ...options });
  }

  /** What this key used in the current month. */
  usage(options: { signal?: AbortSignal } = {}): Promise<Usage> {
    return this.#http.request('GET', '/v1/usage', options);
  }
}

export default Vertikal;
