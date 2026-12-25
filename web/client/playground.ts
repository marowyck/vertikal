import type { PlaygroundPageTexts } from '../texts.ts';
import { fill, type Schema, SchemaForm } from './form.ts';
import { castLight } from './glow.ts';
import { closeLanguageMenu } from './languages.ts';
import { showScenes } from './scenes.ts';
import { fillSite, siteConfig } from './site-config.ts';
import { copyFrom, tabs } from './tabs.ts';

interface Template {
  id: string;
  description: string;
  fields: Schema;
  example: Record<string, unknown>;
}
interface Failure {
  error: { code: string; message: string; fields?: { path: string; message: string }[] };
}
interface VideoView {
  status: 'queued' | 'rendering' | 'ready' | 'failed';
  progress: number;
  error: { code: string; message: string } | null;
  url: string | null;
  posterUrl: string | null;
  urlExpiresAt: string | null;
}
interface PreviewView {
  durationSeconds: number;
  images: { image: string }[];
}

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = byId<HTMLFormElement>('form');
const buttons = [document.querySelector<HTMLButtonElement>('[type=submit]')!, byId<HTMLButtonElement>('preview')];
const keyInput = byId<HTMLInputElement>('api-key');
const fields = byId('fields');
const formError = byId('form-error');
const stage = document.querySelector<HTMLElement>('.stage')!;
const video = stage.querySelector('video')!;
const picture = byId<HTMLImageElement>('scene');
const backdrop = stage.querySelector<HTMLImageElement>('.backdrop')!;
const progress = stage.querySelector('progress')!;
const scenes = document.querySelector<HTMLElement>('.scenes')!;
const result = document.querySelector<HTMLElement>('.result')!;

const { ui, templates: translated, examples, samples } = JSON.parse(byId('texts').textContent!) as PlaygroundPageTexts;
const reasonFor = (code: string) => (ui.errors as Record<string, string>)[code] ?? ui.errors.unexpected;
const chosen = (name: string) => form.querySelector<HTMLInputElement>(`[name=${name}]:checked`)!.value;
const choose = (name: string, value: string | null | undefined) => {
  const input = value && form.querySelector<HTMLInputElement>(`[name=${name}][value="${CSS.escape(value)}"]`);
  if (input) input.checked = true;
};

castLight(video, stage.querySelector('canvas')!);
closeLanguageMenu();
fillSite();
tabs(document.querySelector('.views')!);
tabs(document.querySelector('.tabs')!);
copyFrom(document.querySelector('.copy')!, () => document.querySelector('.code pre:not([hidden])')!.textContent!);

// --- What was typed stays in this tab ---
const KEY = 'vertikal-key';
const DRAFT = 'vertikal-draft';
interface Draft {
  template?: string;
  format?: string;
  data: Record<string, unknown>;
}
let draft: Draft = { data: {} };
try {
  draft = { ...draft, ...(JSON.parse(sessionStorage.getItem(DRAFT) ?? '{}') as Partial<Draft>) };
} catch {
  // A damaged draft is not worth more than the example.
}

let current: SchemaForm;
const request = () => ({ template: chosen('template'), ...(chosen('format') === '9:16' ? {} : { format: chosen('format') }), data: current.read() });

function showCode(): void {
  const json = JSON.stringify(request(), null, 2);
  const code = [
    json,
    `curl ${location.origin}/v1/videos \\\n  -H "Authorization: Bearer $VERTIKAL_KEY" \\\n  -H "Content-Type: application/json" \\\n  -d '${json.replaceAll("'", `'\\''`)}'`,
    `import { Vertikal } from 'vertikal';\n\nconst vertikal = new Vertikal({ apiKey: process.env.VERTIKAL_KEY, baseUrl: '${location.origin}' });\nconst { id } = await vertikal.videos.create(${json});\nconst video = await vertikal.videos.waitUntilReady(id);\nconsole.log(video.url);`,
  ];
  code.forEach((text, i) => { byId(`code-${i}`).textContent = text; });
}
function save(): void {
  draft = { template: chosen('template'), format: chosen('format'), data: { ...draft.data, [chosen('template')]: current.read() } };
  sessionStorage.setItem(DRAFT, JSON.stringify(draft));
  showCode();
}

// --- The stage: the sample, scenes, progress or the video ---
function show(state: 'empty' | 'sample' | 'working' | 'failed' | 'preview' | 'ready', message: string, percent?: number): void {
  stage.dataset.state = state;
  byId('status').textContent = message;
  progress.hidden = percent === undefined;
  progress.value = percent ?? 0;
  video.hidden = state !== 'ready' && state !== 'sample';
  video.controls = state === 'ready';
  video.muted = state === 'sample';
  backdrop.hidden = state !== 'empty' && state !== 'working';
  picture.hidden = state !== 'preview';
  result.hidden = state !== 'ready';
  if (video.hidden) video.pause();
  // What happens on the stage has to be seen, also by who was reading the code.
  if (state === 'working') byId('view-0').click();
  if (state !== 'preview') scenes.hidden = true;
}
function shape(): void {
  stage.dataset.format = chosen('format');
}
/** Before anything is made, the stage plays the sample of the template. */
function showSample(): void {
  shape();
  const id = chosen('template');
  const sample = samples[id]?.[chosen('format')];
  const still = form.querySelector<HTMLImageElement>(`[value="${CSS.escape(id)}"] + img`);
  if (still) backdrop.src = still.src;
  else backdrop.removeAttribute('src');
  if (!sample) return show('empty', ui.empty);
  if (!video.src.endsWith(sample)) {
    video.poster = sample.replace('.mp4', '.webp');
    video.src = sample;
  }
  show('sample', ui.exampleNote);
  if (!calm) video.play().catch(() => {});
}
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

function showErrors(failure?: Failure): void {
  current.clearErrors();
  const marked = failure ? current.showErrors(failure.error.fields ?? []) : 0;
  formError.textContent = failure ? (marked ? ui.fix : reasonFor(failure.error.code)) : '';
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: body ? 'POST' : 'GET',
      headers: { authorization: `Bearer ${keyInput.value.trim()}`, ...(body ? { 'content-type': 'application/json' } : {}), ...(path === '/v1/videos' ? { 'idempotency-key': crypto.randomUUID() } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw { error: { code: 'network', message: 'Network error' } } satisfies Failure;
  }
  const answer = await response.json();
  if (!response.ok) throw answer as Failure;
  return answer as T;
}

/** Runs one request at a time and turns refusals into messages. */
async function attempt(work: () => Promise<void>, message: string): Promise<void> {
  showErrors();
  if (!keyInput.value.trim()) {
    formError.textContent = ui.missingKey;
    keyInput.focus();
    return;
  }
  sessionStorage.setItem(KEY, keyInput.value.trim());
  for (const button of buttons) button.disabled = true;
  shape();
  show('working', message, 0);
  if (matchMedia('(max-width: 900px)').matches) stage.scrollIntoView({ block: 'center' });
  try {
    await work();
  } catch (failure) {
    showSample();
    if (!(failure as Failure).error) throw failure;
    showErrors(failure as Failure);
  } finally {
    for (const button of buttons) button.disabled = false;
  }
}

async function preview(): Promise<void> {
  const { images, durationSeconds } = await call<PreviewView>('/v1/previews', request());
  const seconds = Math.round(durationSeconds).toLocaleString(document.documentElement.lang);
  show('preview', fill(ui.previewed, { count: images.length, seconds }));
  showScenes(scenes, picture, images, (n) => fill(ui.scene, { n }));
}

async function make(): Promise<void> {
  const { id } = await call<{ id: string }>('/v1/videos', request());
  for (;;) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const view = await call<VideoView>(`/v1/videos/${id}`).catch((failure: Failure) => {
      // The video goes on without us; asking too often only means waiting for the next turn.
      if (failure.error?.code === 'rate_limited') return undefined;
      throw failure;
    });
    if (!view) continue;
    if (view.status === 'ready') {
      show('ready', ui.ready);
      video.removeAttribute('poster');
      video.src = view.url!;
      byId<HTMLAnchorElement>('download').href = view.url!;
      byId<HTMLAnchorElement>('cover').href = view.posterUrl!;
      const time = new Date(view.urlExpiresAt!).toLocaleTimeString(document.documentElement.lang, { hour: '2-digit', minute: '2-digit' });
      byId('expires').textContent = fill(ui.expires, { time });
      video.play().catch(() => {});
      return;
    }
    if (view.status === 'failed') return show('failed', fill(ui.failed, { reason: reasonFor(view.error!.code) }));
    show('working', view.status === 'queued' ? ui.queued : fill(ui.rendering, { percent: view.progress }), view.progress);
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  void attempt(make, ui.sending);
});
byId('preview').addEventListener('click', () => void attempt(preview, ui.previewing));

// --- Template, format and fields ---
const [{ templates }, { demoKey }] = await Promise.all([
  fetch('/v1/templates').then((r) => r.json() as Promise<{ templates: Template[] }>),
  siteConfig,
]);
keyInput.value = sessionStorage.getItem(KEY) ?? demoKey ?? '';

function draw(data: unknown): void {
  const id = chosen('template');
  const template = templates.find((t) => t.id === id)!;
  document.documentElement.dataset.light = id;
  byId('template-note').textContent = translated[id]?.description ?? template.description;
  current = new SchemaForm(fields, template.fields, data ?? { ...template.example, ...examples[id] }, {
    ui, texts: translated[id], onChange: save,
    onResize: (next, focus) => {
      draw(next);
      save();
      byId(focus)?.focus();
    },
  });
  showCode();
}
const open = () => draw(draft.data[chosen('template')]);

choose('template', new URLSearchParams(location.search).get('template') ?? draft.template);
choose('format', draft.format);
open();
showSample();
for (const input of form.querySelectorAll<HTMLInputElement>('.choice input')) {
  input.addEventListener('change', () => {
    formError.textContent = '';
    if (input.name === 'template') open();
    // A finished video or a preview stays while only the format changes.
    if (stage.dataset.state !== 'working' && (input.name === 'template' || /empty|sample/.test(stage.dataset.state!))) showSample();
    save();
  });
}
fields.addEventListener('input', save);
fields.addEventListener('change', save);
byId('reset').addEventListener('click', () => {
  const { [chosen('template')]: _, ...others } = draft.data;
  draft = { ...draft, data: others };
  sessionStorage.setItem(DRAFT, JSON.stringify(draft));
  formError.textContent = '';
  open();
});
