import { SchemaForm } from '../form.ts';
import { showScenes } from '../scenes.ts';
import { type Brand, call, failureOf, language, reasonFor, texts, type Usage } from './api.ts';
import { mediaField } from './media.ts';
import { button, element, fill, heading, number, select, type View } from './ui.ts';

const { create: m, common } = texts.panel;
const { ui } = texts;
const DRAFT = 'vertikal-panel-draft';
const FORMATS = ['9:16', '4:5', '1:1'];

interface Draft {
  template?: string;
  format?: string;
  /** Undefined until chosen, so that the default brand is used. */
  brand?: string;
  data: Record<string, Record<string, unknown>>;
}

function readDraft(): Draft {
  try {
    return { data: {}, ...(JSON.parse(sessionStorage.getItem(DRAFT) ?? '{}') as Partial<Draft>) };
  } catch {
    return { data: {} };
  }
}

function radios(name: string, className: string, legend: string, options: { value: string; content: Node[] }[], value: string): HTMLFieldSetElement {
  return element('fieldset', { className: `choice ${className}` }, element('legend', { textContent: legend }), ...options.map((option) =>
    element('label', {}, element('input', { type: 'radio', name, value: option.value, checked: option.value === value }), ...option.content)));
}

export const createView: View = async (root, parameters, signal) => {
  heading(root, m.title);
  let draft = readDraft();
  const from = parameters.get('from');
  const [{ brands }, usage, original] = await Promise.all([
    call<{ brands: Brand[] }>('GET', '/v1/brands', { signal }), call<Usage>('GET', '/v1/usage', { signal }),
    from ? call<{ template: string; format: string; data: Record<string, unknown> }>('GET', `/videos/${encodeURIComponent(from)}/request`, { signal }) : undefined,
  ]);
  // A copy already has every value in it, so the brand has nothing to add.
  if (original) draft = { template: original.template, format: original.format, brand: '', data: { ...draft.data, [original.template]: original.data } };

  const entry = () => texts.catalog.find(({ id }) => id === draft.template) ?? texts.catalog[0]!;
  const brand = () => (draft.brand === undefined ? brands.find(({ isDefault }) => isDefault) : brands.find(({ id }) => id === draft.brand));

  const templates = radios('template', 'templates', ui.template, texts.catalog.map(({ id, name }) => ({
    value: id, content: [
      texts.stills[id] ? element('img', { src: texts.stills[id], alt: '', width: 480, height: 853 }) : element('i', {}),
      element('span', { textContent: texts.templates[id]?.name ?? name }),
    ],
  })), entry().id);
  const note = element('p', { className: 'note', id: 'template-note' });
  const formats = radios('format', 'formats', ui.format, FORMATS.map((ratio) => ({
    value: ratio, content: [element('i', { className: `r${ratio.replace(':', '')}` }), element('span', { textContent: ratio })],
  })), FORMATS.includes(draft.format ?? '') ? draft.format! : FORMATS[0]!);
  const brandSelect = select([['', m.noBrand], ...brands.map(({ id, name }) => [id, name] as [string, string])], brand()?.id ?? '');
  brandSelect.id = 'brand';
  const fields = element('div', { id: 'fields' });
  const problem = element('p', { id: 'form-error' });
  problem.setAttribute('role', 'alert');
  const previewButton = button(ui.preview, () => void run(preview), 'button quiet');
  const submit = element('button', { type: 'submit', className: 'button', textContent: m.submit });
  const left = element('p', { className: 'note', textContent: usage.remaining ? fill(common.left, { count: number(usage.remaining) }) : m.noneLeft });
  const form = element('form', { noValidate: true, id: 'form' },
    templates, note, element('div', { className: 'pair' }, formats, ...(brands.length ? [element('div', { className: 'field' }, element('label', { htmlFor: 'brand', textContent: m.brand }), brandSelect)] : [])),
    element('p', { className: 'draft' }, button(m.example, () => open({ ...entry().example, ...texts.examples[entry().id] }, true), ''), button(m.clear, () => open(blank(), true), '')),
    fields, element('div', { className: 'submit' }, previewButton, submit, left, problem));

  const picture = element('img', { id: 'scene', alt: '', hidden: true });
  const status = element('p', { id: 'status', textContent: ui.empty });
  const stage = element('div', { className: 'stage' }, element('div', { className: 'frame' }, picture, element('div', { className: 'status' }, status)));
  stage.querySelector('.status')!.setAttribute('role', 'status');
  const scenes = element('div', { className: 'scenes', hidden: true });
  scenes.setAttribute('role', 'group');
  scenes.setAttribute('aria-label', ui.preview);
  root.append(element('div', { className: 'studio' }, form, element('aside', {}, stage, scenes)));

  let current: SchemaForm;
  const chosen = (name: string) => form.querySelector<HTMLInputElement>(`[name=${name}]:checked`)!.value;
  const save = () => {
    draft = { ...draft, template: chosen('template'), format: chosen('format'), data: { ...draft.data, [chosen('template')]: current.read() as Record<string, unknown> } };
    sessionStorage.setItem(DRAFT, JSON.stringify(draft));
  };
  const show = (state: 'empty' | 'working' | 'preview', message: string) => {
    stage.dataset.state = state;
    stage.dataset.format = chosen('format');
    status.textContent = message;
    picture.hidden = scenes.hidden = state !== 'preview';
  };
  /** Labels of the video start in the language of the page, when videos have it. */
  const blank = () => {
    const languages = entry().fields.properties?.locale?.enum;
    return languages?.includes(language) && !brand()?.locale ? { locale: language } : {};
  };

  function open(data: Record<string, unknown>, keep = false): void {
    const { id, fields: schema, description, brand: covered } = entry();
    const values = brand();
    document.documentElement.dataset.light = id;
    note.textContent = texts.templates[id]?.description ?? description;
    current = new SchemaForm(fields, schema, data, {
      ui, texts: texts.templates[id], media: mediaField, gone: texts.panel.media.gone, itemLabel: (n) => fill(texts.panel.media.item, { n }),
      fromBrand: (value) => fill(m.fromBrand, { value }),
      brand: Object.fromEntries(Object.entries(covered).flatMap(([path, name]) => {
        const value = values?.[name as keyof Brand];
        return value ? [[path, String(value)]] : [];
      })),
      onChange: save,
      onResize: (next, focus) => {
        open(next as Record<string, unknown>, true);
        document.getElementById(focus)?.focus();
      },
    });
    problem.textContent = '';
    if (keep) save();
  }

  const request = () => ({
    template: chosen('template'), data: current.read(), ...(chosen('format') === FORMATS[0] ? {} : { format: chosen('format') }), ...(brand() ? { brand: brand()!.id } : {}),
  });
  /** The same request keeps its key, so that trying again after a dropped connection makes no second video. */
  let sent = { request: '', key: '' };

  async function preview(): Promise<void> {
    show('working', ui.previewing);
    if (matchMedia('(max-width: 900px)').matches) stage.scrollIntoView({ block: 'center' });
    const { images, durationSeconds } = await call<{ images: { image: string }[]; durationSeconds: number }>('POST', '/v1/previews', { body: request(), signal });
    show('preview', fill(ui.previewed, { count: images.length, seconds: number(Math.round(durationSeconds)) }));
    showScenes(scenes, picture, images, (n) => fill(ui.scene, { n }));
  }
  async function make(): Promise<void> {
    const text = JSON.stringify(request());
    if (sent.request !== text) sent = { request: text, key: crypto.randomUUID() };
    await call('POST', '/v1/videos', { body: request(), headers: { 'idempotency-key': sent.key } });
    const { [chosen('template')]: _, ...others } = draft.data;
    sessionStorage.setItem(DRAFT, JSON.stringify({ ...draft, brand: from ? undefined : draft.brand, data: others }));
    location.hash = '#/videos?new';
  }
  async function run(work: () => Promise<void>): Promise<void> {
    current.clearErrors();
    problem.textContent = '';
    previewButton.disabled = submit.disabled = true;
    try {
      await work();
    } catch (error) {
      if (signal.aborted) return;
      show('empty', ui.empty);
      const { code, fields: failures } = failureOf(error);
      problem.textContent = current.showErrors(failures) ? ui.fix : reasonFor(code);
    } finally {
      previewButton.disabled = submit.disabled = false;
    }
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    void run(make);
  });
  templates.addEventListener('change', () => {
    draft.template = chosen('template');
    show('empty', ui.empty);
    open(draft.data[draft.template] ?? blank(), true);
  });
  formats.addEventListener('change', () => {
    show('empty', ui.empty);
    save();
  });
  brandSelect.addEventListener('change', () => {
    save();
    draft.brand = brandSelect.value;
    open(draft.data[entry().id] ?? blank(), true);
  });
  fields.addEventListener('input', save);
  fields.addEventListener('change', save);
  show('empty', ui.empty);
  open(draft.data[entry().id] ?? blank());
};
