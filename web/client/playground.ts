import { castLight } from './glow.ts';

/** The part of JSON Schema that templates use. */
interface Schema {
  type?: string;
  format?: string;
  enum?: string[];
  default?: unknown;
  description?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  minItems?: number;
  maxItems?: number;
  maxLength?: number;
}
interface Template {
  id: string;
  name: string;
  description: string;
  fields: Schema;
  example: Record<string, unknown>;
}
interface Failure {
  error: { code: string; message: string; fields?: { path: string; message: string }[] };
}
interface VideoView {
  id: string;
  status: 'queued' | 'rendering' | 'ready' | 'failed';
  progress: number;
  error: { code: string; message: string } | null;
  url: string | null;
  urlExpiresAt: string | null;
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = document.querySelector('form')!;
const submit = form.querySelector<HTMLButtonElement>('[type=submit]')!;
const keyInput = byId<HTMLInputElement>('api-key');
const templateInput = byId<HTMLSelectElement>('template');
const fields = byId('fields');
const formError = byId('form-error');
const stage = document.querySelector<HTMLElement>('.stage')!;
const video = stage.querySelector('video')!;
const progress = stage.querySelector('progress')!;
const statusText = byId('status');
const result = document.querySelector<HTMLElement>('.result')!;

const KEY = 'vertikal-key';
let read: () => unknown = () => ({});

function element<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: Node[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

const label = (name: string) => name.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).replace(/ Url$/, ' URL');

/** Builds the inputs of one field and returns how to read them. Undefined means "not filled". */
function build(parent: HTMLElement, schema: Schema, name: string, path: string, value: unknown, required: boolean): () => unknown {
  if (schema.type === 'object') {
    const group = path ? element('fieldset', {}, element('legend', { textContent: label(name) })) : element('div', { className: 'group' });
    parent.append(group);
    const readers = Object.entries(schema.properties ?? {}).map(([key, child]) =>
      [key, build(group, child, key, path ? `${path}.${key}` : key, (value as Record<string, unknown> | undefined)?.[key], !!schema.required?.includes(key))] as const);
    return () => {
      const entries = readers.map(([key, get]) => [key, get()] as const).filter(([, v]) => v !== undefined);
      return Object.fromEntries(entries);
    };
  }

  const id = `f-${path}`;
  const field = element('div', { className: 'field' }, element('label', { htmlFor: id, textContent: label(name) + (required ? '' : ' (optional)') }));
  field.dataset.path = path;
  parent.append(field);
  const note = schema.description ? element('p', { className: 'note', id: `${id}-note`, textContent: schema.description }) : undefined;
  const error = element('p', { className: 'error', id: `${id}-error` });
  const describe = (control: HTMLElement) => control.setAttribute('aria-describedby', [note?.id, error.id].filter(Boolean).join(' '));

  if (schema.type === 'array') {
    const area = element('textarea', { id, rows: Math.min(6, (schema.maxItems ?? 4) + 1), spellcheck: false, value: ((value as string[]) ?? []).join('\n') });
    area.wrap = 'off';
    describe(area);
    field.append(area, element('p', { className: 'note', textContent: 'One per line.' }), ...(note ? [note] : []), error);
    return () => area.value.split('\n').map((line) => line.trim()).filter(Boolean);
  }
  if (schema.enum) {
    const select = element('select', { id }, ...schema.enum.map((option) => element('option', { value: option, textContent: option })));
    select.value = String(value ?? schema.default ?? schema.enum[0]);
    describe(select);
    field.append(select, ...(note ? [note] : []), error);
    return () => select.value;
  }
  const numeric = schema.type === 'integer' || schema.type === 'number';
  const input = element('input', { id, value: String(value ?? ''), type: numeric ? 'number' : 'text', spellcheck: !schema.format });
  if (numeric) input.step = schema.type === 'integer' ? '1' : 'any';
  if (schema.maxLength && schema.maxLength < 1000) input.maxLength = schema.maxLength;
  describe(input);
  if (schema.format === 'color') {
    const picker = element('input', { type: 'color', value: String(value ?? '#D9482B') });
    picker.setAttribute('aria-label', `${label(name)} picker`);
    picker.addEventListener('input', () => { input.value = picker.value.toUpperCase(); showJson(); });
    input.addEventListener('input', () => { if (/^#[0-9a-f]{6}$/i.test(input.value)) picker.value = input.value; });
    field.append(element('div', { className: 'color' }, picker, input));
  } else field.append(input);
  field.append(...(note ? [note] : []), error);
  return () => {
    if (input.value.trim() === '') return required && !numeric ? '' : undefined;
    return numeric ? Number(input.value) : input.value;
  };
}

const request = () => ({ template: templateInput.value, data: read() });
const showJson = () => void (byId('json').textContent = JSON.stringify(request(), null, 2));

function showErrors(failure?: Failure): void {
  for (const field of document.querySelectorAll<HTMLElement>('.field.bad')) {
    field.classList.remove('bad');
    field.querySelector('.error')!.textContent = '';
  }
  const loose: string[] = [];
  for (const { path, message } of failure?.error.fields ?? []) {
    // "data.photos.2" belongs to the field "photos".
    const parts = path.replace(/^data\.?/, '').split('.');
    let field: HTMLElement | null = null;
    for (let n = parts.length; n > 0 && !field; n--) field = document.querySelector(`[data-path="${CSS.escape(parts.slice(0, n).join('.'))}"]`);
    if (!field) {
      loose.push(`${path}: ${message}`);
      continue;
    }
    const line = /\.(\d+)$/.exec(path)?.[1];
    field.classList.add('bad');
    field.querySelector('.error')!.textContent = line ? `Line ${Number(line) + 1}: ${message}` : message;
  }
  formError.textContent = failure ? [failure.error.fields && !loose.length ? 'Fix the fields marked above.' : failure.error.message, ...loose].join(' ') : '';
  document.querySelector<HTMLElement>('.field.bad :is(input, textarea, select)')?.focus();
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, { ...init, headers: { ...init.headers, authorization: `Bearer ${keyInput.value.trim()}` } });
  } catch {
    throw { error: { code: 'network', message: 'Could not reach the API. Check your connection and try again.' } } satisfies Failure;
  }
  const body = await response.json();
  if (!response.ok) throw body as Failure;
  return body as T;
}

function show(state: string, message: string, percent?: number): void {
  stage.dataset.state = state;
  statusText.textContent = message;
  progress.hidden = percent === undefined;
  progress.value = percent ?? 0;
}

async function follow(id: string): Promise<void> {
  for (;;) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const view = await call<VideoView>(`/v1/videos/${id}`).catch((failure: Failure) => {
      // The video goes on without us; asking too often only means waiting for the next turn.
      if (failure.error?.code === 'rate_limited') return undefined;
      throw failure;
    });
    if (!view) continue;
    if (view.status === 'ready') {
      show('ready', 'Video ready.');
      video.src = view.url!;
      video.hidden = false;
      result.hidden = false;
      byId<HTMLAnchorElement>('download').href = view.url!;
      byId('expires').textContent = new Date(view.urlExpiresAt!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      video.play().catch(() => {});
      return;
    }
    if (view.status === 'failed') {
      show('failed', `The video failed: ${view.error!.message}. It did not count towards your limit.`);
      return;
    }
    show('working', view.status === 'queued' ? 'In the queue' : `Rendering, ${view.progress}%`, view.progress);
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  showErrors();
  if (!keyInput.value.trim()) {
    formError.textContent = 'Paste an API key first.';
    keyInput.focus();
    return;
  }
  sessionStorage.setItem(KEY, keyInput.value.trim());
  submit.disabled = true;
  video.pause();
  video.hidden = true;
  result.hidden = true;
  show('working', 'Sending', 0);
  try {
    const { id } = await call<{ id: string }>('/v1/videos', {
      method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID() }, body: JSON.stringify(request()),
    });
    if (matchMedia('(max-width: 900px)').matches) stage.scrollIntoView({ block: 'center' });
    await follow(id);
  } catch (failure) {
    show('empty', 'Your video appears here.');
    if ((failure as Failure).error) showErrors(failure as Failure);
    else throw failure;
  } finally {
    submit.disabled = false;
  }
});

castLight(video, stage.querySelector('canvas')!);

const [{ templates }, { demoKey }] = await Promise.all([
  fetch('/v1/templates').then((r) => r.json() as Promise<{ templates: Template[] }>),
  fetch('/site-config.json').then((r) => r.json() as Promise<{ demoKey: string | null }>),
]);
keyInput.value = sessionStorage.getItem(KEY) ?? demoKey ?? '';
templateInput.append(...templates.map((t) => element('option', { value: t.id, textContent: t.name })));

function open(): void {
  const template = templates.find((t) => t.id === templateInput.value)!;
  byId('template-note').textContent = template.description;
  fields.replaceChildren();
  read = build(fields, template.fields, '', '', template.example, true);
  showJson();
}
templateInput.addEventListener('change', open);
fields.addEventListener('input', showJson);
fields.addEventListener('change', showJson);
open();
