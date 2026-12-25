/** Builds a form from the JSON Schema of a template and reads it back. */
import type { TemplateTexts } from '../../src/modules/catalog/index.ts';
import type { PlaygroundTexts, Schema } from '../texts.ts';

export type { Schema };

/** Shows and changes the files of a field. Without one, forms ask for addresses. */
export type MediaField = (options: {
  id: string;
  label: string;
  kind: 'image' | 'audio';
  multiple: boolean;
  min: number;
  max: number;
  values: string[];
  /** Set when a brand fills the field in. */
  covered: string | undefined;
  onChange(): void;
}) => { node: HTMLElement; read(): string[] };

export interface FormOptions {
  ui: PlaygroundTexts['ui'];
  texts: TemplateTexts | undefined;
  onChange(): void;
  /** The list at `path` gained or lost an item: the form has to be drawn again with this data. */
  onResize(data: unknown, focus: string): void;
  media?: MediaField;
  /** What a brand fills in, by path. These fields may stay empty. */
  brand?: Record<string, string>;
  fromBrand?(value: string): string;
  /** For a file that the API no longer accepts. */
  gone?: string;
  /** Names one of the files of a field, in its error. */
  itemLabel?(n: number): string;
}

interface Shown {
  schema: Schema;
  read: () => unknown;
}

type Values = Record<string, unknown>;

export const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name]));

export function element<K extends keyof HTMLElementTagNameMap>(tag: K, props: Values = {}, ...children: (Node | undefined)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children.filter((child) => child !== undefined));
  return node;
}

const inEnglish = (name: string) => name.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).replace(/ Url$/, ' URL');

export class SchemaForm {
  readonly #root: HTMLElement;
  readonly #options: FormOptions;
  /** By path in the data, such as `slides.0.title`. */
  readonly #shown = new Map<string, Shown>();
  readonly read: () => unknown;

  constructor(root: HTMLElement, schema: Schema, value: unknown, options: FormOptions) {
    this.#root = root;
    this.#options = options;
    root.replaceChildren();
    this.read = this.#object(element('div', { className: 'group' }), root, schema, '', '', value as Values, true);
  }

  /** `key` is the path in the translations, which has no positions: `slides.title`. */
  #build(parent: HTMLElement, schema: Schema, name: string, path: string, key: string, value: unknown, required: boolean): () => unknown {
    if (this.#options.brand?.[path] !== undefined) required = false;
    const text = this.#options.texts?.fields[key];
    const label = (text?.label ?? inEnglish(name)) + (required ? '' : ` (${this.#options.ui.optional})`);
    const description = text?.note ?? schema.description;
    if (schema.type === 'object') {
      const group = element('fieldset', {}, element('legend', { textContent: label }), description ? element('p', { className: 'note', textContent: description }) : undefined);
      return this.#object(group, parent, schema, path, key, value as Values, required);
    }
    if (schema.items?.type === 'object') return this.#list(parent, schema, label, description, path, key, (value as Values[] | undefined) ?? []);
    return this.#input(parent, schema, label, description, path, key, value, required);
  }

  #object(group: HTMLElement, parent: HTMLElement, schema: Schema, path: string, key: string, value: Values | undefined, required: boolean): () => unknown {
    parent.append(group);
    const properties = Object.entries(schema.properties ?? {});
    const readers = properties.map(([name, child]) => [name, this.#build(
      group, child, name, path ? `${path}.${name}` : name, key ? `${key}.${name}` : name, value?.[name], schema.required?.includes(name) ?? false,
    )] as const);
    return () => {
      const entries = readers.map(([name, read]) => [name, read()] as const).filter(([, v]) => v !== undefined);
      // A choice always has a value. An optional group counts as filled when something else is.
      if (!required && entries.every(([name, v]) => v === '' || schema.properties![name]!.enum)) return undefined;
      return Object.fromEntries(entries);
    };
  }

  #list(parent: HTMLElement, schema: Schema, label: string, description: string | undefined, path: string, key: string, sent: Values[]): () => unknown {
    // An empty form already has room for what is needed at least.
    const values = [...sent, ...Array.from({ length: Math.max(0, (schema.minItems ?? 0) - sent.length) }, () => ({}))];
    const { ui, onResize } = this.#options;
    const error = element('p', { className: 'error', id: `f-${path}-error` });
    const box = element('fieldset', { className: 'field list' }, element('legend', { textContent: label }), description ? element('p', { className: 'note', textContent: description }) : undefined);
    box.dataset.path = path;
    parent.append(box);
    const readers = values.map((value, index) => {
      const item = element('div', { className: 'item' });
      item.setAttribute('role', 'group');
      item.setAttribute('aria-label', `${label} ${index + 1}`);
      const read = this.#object(item, box, schema.items!, `${path}.${index}`, key, value, true);
      const remove = element('button', { type: 'button', className: 'remove', textContent: '×', disabled: values.length <= (schema.minItems ?? 0) });
      remove.setAttribute('aria-label', fill(ui.remove, { name: `${label} ${index + 1}` }));
      remove.addEventListener('click', () => resize((list) => list.toSpliced(index, 1), `add-${path}`));
      item.prepend(element('span', { className: 'number', textContent: String(index + 1) }), remove);
      return read;
    });
    const read = () => readers.map((get) => get());
    const resize = (change: (list: unknown[]) => unknown[], focus: string) => {
      const data = structuredClone(this.read()) as Values;
      // Lists of objects only exist at the first level of a template.
      data[path] = change(data[path] as unknown[]);
      onResize(data, focus);
    };
    const add = element('button', { type: 'button', className: 'add', id: `add-${path}`, textContent: ui.add, disabled: values.length >= (schema.maxItems ?? Infinity) });
    const firstField = Object.keys(schema.items!.properties!)[0];
    add.addEventListener('click', () => resize((list) => [...list, {}], `f-${path}.${values.length}.${firstField}`));
    box.append(add, error);
    this.#shown.set(path, { schema, read });
    return read;
  }

  #input(parent: HTMLElement, schema: Schema, label: string, description: string | undefined, path: string, key: string, value: unknown, required: boolean): () => unknown {
    const { ui, texts, onChange, media } = this.#options;
    const covered = this.#options.brand?.[path];
    const id = `f-${path}`;
    if (media && (schema.items ?? schema).format === 'uri') return this.#media(media, parent, schema, label, description, path, value, required, covered);
    const field = element('div', { className: 'field' }, element('label', { htmlFor: id, textContent: label }));
    field.dataset.path = path;
    parent.append(field);
    const note = description ? element('p', { className: 'note', id: `${id}-note`, textContent: description }) : undefined;
    const error = element('p', { className: 'error', id: `${id}-error` });
    const finish = (control: HTMLElement, body: HTMLElement[], read: () => unknown) => {
      control.setAttribute('aria-describedby', [note?.id, error.id].filter(Boolean).join(' '));
      field.append(...body, ...(note ? [note] : []), error);
      this.#shown.set(path, { schema, read });
      return read;
    };

    if (schema.type === 'array') {
      const area = element('textarea', { id, rows: Math.min(6, (schema.maxItems ?? 4) + 1), spellcheck: false, value: ((value as string[]) ?? []).join('\n') });
      area.wrap = 'off';
      return finish(area, [area, element('p', { className: 'note', textContent: ui.onePerLine })], () => area.value.split('\n').map((line) => line.trim()).filter(Boolean));
    }
    if (schema.enum) {
      const names = texts?.fields[key]?.options;
      const select = element('select', { id }, ...schema.enum.map((option) => element('option', { value: option, textContent: names?.[option] ?? option })));
      if (covered !== undefined) select.prepend(element('option', { value: '', textContent: this.#options.fromBrand!(names?.[covered] ?? covered) }));
      else if (!required && schema.default === undefined) select.prepend(element('option', { value: '', textContent: ui.notUsed }));
      select.value = String(value ?? (covered === undefined ? schema.default : '') ?? (required ? schema.enum[0] : ''));
      return finish(select, [select], () => select.value || undefined);
    }
    const numeric = schema.type === 'integer' || schema.type === 'number';
    const input = element('input', { id, type: numeric ? 'number' : schema.format === 'date' ? 'date' : 'text', spellcheck: !schema.format });
    if (numeric) input.step = schema.type === 'integer' ? '1' : 'any';
    if (schema.maxLength && schema.maxLength < 1000) input.maxLength = schema.maxLength;
    input.value = String(value ?? '');
    if (covered !== undefined) input.placeholder = this.#options.fromBrand!(covered);
    const read = () => {
      if (input.value.trim() === '') return required && !numeric ? '' : undefined;
      return numeric ? Number(input.value) : input.value;
    };
    if (schema.format !== 'color') return finish(input, [input], read);
    const picker = element('input', { type: 'color', value: String(value ?? covered ?? '#D9482B') });
    picker.setAttribute('aria-label', `${label}: ${ui.picker}`);
    picker.addEventListener('input', () => {
      input.value = picker.value.toUpperCase();
      onChange();
    });
    input.addEventListener('input', () => { if (/^#[0-9a-f]{6}$/i.test(input.value)) picker.value = input.value; });
    return finish(input, [element('div', { className: 'color' }, picker, input)], read);
  }

  #media(
    create: MediaField, parent: HTMLElement, schema: Schema, label: string, description: string | undefined, path: string, value: unknown, required: boolean, covered: string | undefined,
  ): () => unknown {
    const multiple = schema.type === 'array';
    const values = multiple ? ((value as string[] | undefined) ?? []) : value ? [value as string] : [];
    const { node, read: readFiles } = create({
      id: `f-${path}`, label, kind: /music/i.test(path) ? 'audio' : 'image', multiple, min: schema.minItems ?? 0, max: multiple ? (schema.maxItems ?? 1) : 1, values, covered, onChange: () => this.#options.onChange(),
    });
    const field = element('div', { className: 'field files' }, element('p', { className: 'label', textContent: label }), node);
    // The notes of templates speak of addresses. Only those that say something else matter here.
    if (description && !/URL/.test(description)) field.append(element('p', { className: 'note', textContent: description }));
    field.append(element('p', { className: 'error', id: `f-${path}-error` }));
    field.dataset.path = path;
    parent.append(field);
    const read = () => (multiple ? readFiles() : readFiles()[0] ?? (required ? '' : undefined));
    this.#shown.set(path, { schema, read });
    return read;
  }

  clearErrors(): void {
    for (const field of this.#root.querySelectorAll<HTMLElement>('.field.bad')) {
      field.classList.remove('bad');
      field.querySelector(':scope > .error')!.textContent = '';
    }
  }

  /** Marks the fields the API refused. Returns how many were found on screen. */
  showErrors(failures: { path: string; message: string }[]): number {
    let marked = 0;
    for (const { path, message } of failures) {
      const parts = path.replace(/^data\.?/, '').split('.');
      // "photos.2" is a line of the field "photos".
      const line = !this.#shown.has(parts.join('.')) && /^\d+$/.test(parts.at(-1)!) ? Number(parts.pop()) : undefined;
      const name = parts.join('.');
      const field = this.#root.querySelector<HTMLElement>(`[data-path="${CSS.escape(name)}"]`);
      if (!field) continue;
      marked++;
      field.classList.add('bad');
      const reason = this.#explain(name, line, message);
      field.querySelector(':scope > .error')!.textContent = line === undefined ? reason
        : this.#options.itemLabel ? `${this.#options.itemLabel(line + 1)}: ${reason}` : fill(this.#options.ui.line, { line: line + 1, message: reason });
    }
    this.#root.querySelector<HTMLElement>('.field.bad :is(input, textarea, select, button)')?.focus();
    return marked;
  }

  /** The API answers in English. The schema and the value are enough to say the same in any language. */
  #explain(path: string, line: number | undefined, message: string): string {
    const { schema: whole, read } = this.#shown.get(path)!;
    const errors = this.#options.ui.fieldErrors;
    const schema = line === undefined ? whole : whole.items!;
    const value = line === undefined ? read() : (read() as string[])[line];
    if (value === undefined || value === '') return errors.required;
    if (Array.isArray(value)) return fill(errors.count, { min: schema.minItems ?? 0, max: schema.maxItems ?? '' });
    if (typeof value === 'number') {
      const inside = value >= (schema.minimum ?? -Infinity) && value <= (schema.maximum ?? Infinity);
      if (!inside) return fill(errors.range, { min: schema.minimum ?? 0, max: schema.maximum ?? '' });
      return message.startsWith('Must') ? errors.invalid : errors.number;
    }
    if (schema.format === 'color') return errors.color;
    if (schema.format === 'date') return message.startsWith('Must be a date') ? errors.date : errors.invalid;
    if (schema.format === 'uri' && String(value).startsWith('vertikal:')) return this.#options.gone ?? errors.invalid;
    if (schema.format === 'uri') return URL.canParse(String(value)) && /^https?:/i.test(String(value)) ? errors.blocked : errors.url;
    if (schema.maxLength && String(value).trim().length > schema.maxLength) return fill(errors.tooLong, { max: schema.maxLength });
    return /Latin letters/.test(message) ? errors.characters : errors.invalid;
  }
}
