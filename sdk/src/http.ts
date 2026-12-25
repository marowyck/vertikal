import { type FieldError, VertikalError } from './errors.ts';

export interface HttpOptions {
  apiKey: string;
  baseUrl: string;
  timeoutMs: number;
  maxRetries: number;
  fetch: typeof fetch;
}

export interface RequestOptions {
  /** Sent as JSON, except for bytes. */
  body?: unknown;
  /** False when repeating it could do the work twice. Then only refusals are tried again. */
  repeatable?: boolean;
  query?: Record<string, string | number | undefined>;
  headers?: Record<string, string>;
  signal?: AbortSignal | undefined;
}

const RETRYABLE = new Set([429, 502, 503, 504]);

/** Waits, unless the signal says to stop. */
export function sleep(milliseconds: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const stop = () => {
      clearTimeout(timer);
      reject(signal!.reason as Error);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', stop);
      resolve();
    }, milliseconds);
    signal?.addEventListener('abort', stop, { once: true });
  });
}

export class Http {
  readonly #options: HttpOptions;

  constructor(options: HttpOptions) {
    this.#options = options;
  }

  /**
   * Tries again after network problems, 429 and 5xx answers from the way. Videos carry an Idempotency-Key,
   * so that repeating is safe. Calls that are not say so.
   */
  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.#once<T>(method, path, options);
      } catch (error) {
        const retry = error instanceof VertikalError && (options.repeatable === false ? error.status === 429 : error.status === 0 || RETRYABLE.has(error.status));
        if (!retry || attempt >= this.#options.maxRetries || options.signal?.aborted) throw error;
        await sleep(error.retryAfter === undefined ? 500 * 2 ** attempt : error.retryAfter * 1000, options.signal);
      }
    }
  }

  async #once<T>(method: string, path: string, { body, query = {}, headers = {}, signal }: RequestOptions): Promise<T> {
    const { apiKey, baseUrl, timeoutMs } = this.#options;
    const url = new URL(`${baseUrl}${path}`);
    for (const [name, value] of Object.entries(query)) if (value !== undefined) url.searchParams.set(name, String(value));
    const bytes = body instanceof Blob || body instanceof ArrayBuffer || ArrayBuffer.isView(body);
    const timeout = AbortSignal.timeout(timeoutMs);
    let response: Response;
    let text: string;
    try {
      response = await this.#options.fetch(url, {
        method,
        headers: { authorization: `Bearer ${apiKey}`, ...(body === undefined ? {} : { 'content-type': bytes ? 'application/octet-stream' : 'application/json' }), ...headers },
        body: body === undefined ? null : bytes ? (body as Blob) : JSON.stringify(body),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
      text = await response.text();
    } catch (cause) {
      if (signal?.aborted) throw signal.reason;
      throw new VertikalError(timeout.aborted ? `No answer after ${timeoutMs} ms` : 'Could not reach the API', { code: 'network_error', status: 0, cause });
    }
    let json: unknown;
    try {
      json = text ? JSON.parse(text) : undefined;
    } catch {
      // A proxy on the way may answer with HTML; the status says enough.
    }
    if (response.ok) return json as T;
    const { error } = (json ?? {}) as { error?: { code: string; message: string; fields?: FieldError[] } };
    const retryAfter = Number(response.headers.get('retry-after') ?? Number.NaN);
    throw new VertikalError(error?.message ?? `The API answered with status ${response.status}`, {
      code: error?.code ?? 'unexpected_response', status: response.status, fields: error?.fields ?? [],
      ...(Number.isFinite(retryAfter) ? { retryAfter } : {}),
    });
  }
}
