import type { PanelTexts } from '../../texts.ts';

export interface Failure {
  code: string;
  message: string;
  fields: { path: string; message: string }[];
}
export interface VideoView {
  id: string;
  title: string | null;
  template: string;
  format: string;
  status: 'queued' | 'rendering' | 'ready' | 'failed';
  progress: number;
  test: boolean;
  error: { code: string; message: string } | null;
  url: string | null;
  posterUrl: string | null;
  createdAt: string;
  erasedAt: string | null;
}
export interface BatchView {
  id: string;
  name: string;
  total: number;
  created: number;
  ready: number;
  failed: number;
  active: number;
  createdAt: string;
}
export interface FileView {
  id: string;
  reference: string;
  name: string;
  kind: 'image' | 'audio';
  bytes: number;
  width: number | null;
  height: number | null;
  url: string;
  thumbnailUrl: string | null;
}
export interface FilePage {
  files: FileView[];
  nextCursor: string | null;
  usedBytes: number;
  maxBytes: number;
}
export type Brand = { id: string; isDefault: boolean; name: string } & Partial<Record<'logoUrl' | 'primaryColor' | 'contact' | 'phone' | 'locale' | 'currency' | 'musicUrl', string>>;
export interface Usage {
  month: string;
  used: number;
  limit: number;
  remaining: number;
}
export interface Me {
  kind: 'member' | 'admin';
  id: string;
  email: string;
  role?: 'owner' | 'member';
  client?: string;
  maxFileBytes: number;
}
export const texts = JSON.parse(document.getElementById('texts')!.textContent!) as PanelTexts;
export const language = document.documentElement.lang;

export const failureOf = (error: unknown): Failure => {
  if (typeof error === 'object' && error !== null && 'code' in error && 'fields' in error) return error as Failure;
  throw error;
};

/** In the language of the page. The message of the API is English, for developers. */
export function reasonFor(code: string): string {
  const errors: Record<string, string> = { ...texts.ui.errors, ...texts.panel.errors, unauthorized: texts.ui.errors.unexpected };
  return errors[code] ?? texts.ui.errors.unexpected;
}

export interface CallOptions {
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal | undefined;
}

export async function call<T = void>(method: string, path: string, { body, headers = {}, signal }: CallOptions = {}): Promise<T> {
  const bytes = body instanceof Blob;
  let response: Response;
  try {
    response = await fetch(`/app/api${path}`, {
      method, signal: signal ?? null,
      headers: { ...(body === undefined ? {} : { 'content-type': bytes ? 'application/octet-stream' : 'application/json' }), ...headers },
      body: body === undefined ? null : bytes ? body : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw { code: 'network', message: 'Network error', fields: [] } satisfies Failure;
  }
  const answer = response.status === 204 ? undefined : await response.json().catch(() => undefined);
  if (response.ok) return answer as T;
  // The session ended somewhere else, or ran out.
  if (response.status === 401) {
    localStorage.setItem('vertikal-return', location.pathname + location.search);
    location.replace(texts.enter);
    // The page is leaving. Nothing else should run.
    await new Promise(() => {});
  }
  const { code = 'unexpected', message = '', fields = [] } = (answer?.error ?? {}) as Partial<Failure>;
  throw { code: response.status === 413 ? 'too_large' : code, message, fields } satisfies Failure;
}
