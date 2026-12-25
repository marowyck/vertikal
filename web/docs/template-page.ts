/** Pages of the guide that come from the templates themselves. */
import type { TemplateDefinition } from '../../src/modules/catalog/index.ts';
import { ASPECT_RATIOS } from '../../src/modules/catalog/index.ts';
import { templateFields } from '../../src/modules/videos/index.ts';
import { esc } from '../pages/html.ts';
import { codeBlock, type Rendered } from './markdown.ts';
import type { DocsLocale, DocsTexts } from './texts.ts';

interface Schema {
  type?: string;
  format?: string;
  enum?: string[];
  default?: unknown;
  description?: string;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  minItems?: number;
  maxItems?: number;
  items?: Schema;
  properties?: Record<string, Schema>;
  required?: string[];
}

interface Field {
  /** Path as written in the guide, such as `slides[].title`. */
  path: string;
  /** Path in the translations, such as `slides.title`. */
  key: string;
  schema: Schema;
  required: boolean;
}

function fieldsOf(schema: Schema, path = '', key = ''): Field[] {
  return Object.entries(schema.properties ?? {}).flatMap(([name, child]) => {
    const field = { path: path + name, key: key + name, schema: child, required: schema.required?.includes(name) ?? false };
    const inner = child.type === 'array' ? child.items! : child;
    return [field, ...fieldsOf(inner, `${field.path}${child.type === 'array' ? '[]' : ''}.`, `${field.key}.`)];
  });
}

const fill = (text: string, values: Record<string, unknown>) => text.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name]));

function typeOf(schema: Schema, t: DocsTexts['template']): string {
  if (schema.type === 'array') return t.list;
  if (schema.type === 'object') return t.object;
  if (schema.type === 'integer') return t.integer;
  if (schema.type === 'number') return t.number;
  if (schema.format === 'uri') return t.url;
  if (schema.format === 'date') return t.date;
  if (schema.format === 'color') return t.color;
  return t.text;
}

function rulesOf(schema: Schema, t: DocsTexts['template'], locale: string): string[] {
  const number = (value: number) => value.toLocaleString(locale);
  const length = schema.type === 'array' ? schema.items?.maxLength : schema.maxLength;
  const isAddress = (schema.items ?? schema).format === 'uri';
  return [
    ...(schema.type === 'array' ? [fill(t.items, { min: schema.minItems ?? 0, max: schema.maxItems })] : []),
    ...(length && !isAddress ? [fill(t.upTo, { max: length })] : []),
    ...(schema.maximum !== undefined && schema.minimum !== undefined ? [fill(t.range, { min: number(schema.minimum), max: number(schema.maximum) })] : []),
  ];
}

export function exampleOf(template: TemplateDefinition, tag: string): Record<string, unknown> {
  return { ...(template.example as object), ...(template.examples?.[tag] as object | undefined) };
}

export const textsOf = (template: TemplateDefinition, tag: string) => template.translations?.[tag] ?? { name: template.name, description: template.description, fields: {} };

export function templatePage(template: TemplateDefinition, locale: DocsLocale, texts: DocsTexts, stills: (ratio: string) => string[]): Rendered {
  const t = texts.template;
  const { name, description, fields: notes } = textsOf(template, locale.tag);
  const fields = fieldsOf(templateFields(template) as Schema);
  const row = ({ path, key, schema, required }: Field) => {
    const text = notes[key];
    const note = text?.note ?? (locale.id === 'en' ? schema.description : text?.label) ?? '';
    const options = schema.enum && `${esc(t.options)}: ${schema.enum.map((value) => `<code>${esc(value)}</code>`).join(', ')}.`;
    const fallback = schema.default !== undefined && !(Array.isArray(schema.default) && !schema.default.length) && `${esc(t.default)}: <code>${esc(String(schema.default))}</code>.`;
    const meta = [required ? t.required : t.optional, typeOf(schema, t), ...rulesOf(schema, t, locale.tag)];
    return `<div><dt><code>${esc(path)}</code><span${required ? ' class="required"' : ''}>${esc(meta.join(', '))}</span></dt><dd>${[note && esc(note), options, fallback].filter(Boolean).join(' ')}</dd></div>`;
  };
  const request = JSON.stringify({ template: template.id, data: exampleOf(template, locale.tag) }, null, 2);
  const strips = ASPECT_RATIOS.map((ratio) => ({ ratio, files: stills(ratio) })).filter(({ files }) => files.length > 0);
  const scenes = strips.length === 0 ? '' : `<h2 id="scenes"><a href="#scenes">${esc(t.scenes)}</a></h2>
<p>${esc(t.scenesNote)}</p>
${strips.map(({ ratio, files }) => `<h3 class="ratio">${ratio}</h3><div class="stills r${ratio.replace(':', '')}" tabindex="0" role="group" aria-label="${ratio}">${files.map((file, i) => `<img src="${file}" alt="${esc(fill(t.scene, { n: i + 1 }))}" loading="lazy">`).join('')}</div>`).join('\n')}`;
  return {
    title: name, description, links: [],
    html: `<h1>${esc(name)}</h1>
<p class="intro">${esc(description)}</p>
<p class="template-id"><code>"template": "${template.id}"</code></p>
${scenes}
<h2 id="fields"><a href="#fields">${esc(t.fields)}</a></h2>
<p>${esc(t.data).replace(/`(.+?)`/g, '<code>$1</code>')}</p>
<dl class="fields">${fields.map(row).join('\n')}</dl>
<h2 id="example"><a href="#example">${esc(t.example)}</a></h2>
<p>${esc(t.exampleNote)}</p>
${codeBlock(request, 'json', texts.copy)}`,
    headings: [...(scenes ? [{ id: 'scenes', text: t.scenes, level: 2 }] : []), { id: 'fields', text: t.fields, level: 2 }, { id: 'example', text: t.example, level: 2 }],
    sections: [
      { id: '', heading: '', text: description },
      { id: 'fields', heading: t.fields, text: fields.map(({ path, key, schema }) => `${path} ${notes[key]?.label ?? ''} ${notes[key]?.note ?? schema.description ?? ''}`).join(' ') },
    ],
  };
}

export function templateIndex(templates: readonly TemplateDefinition[], locale: DocsLocale, texts: DocsTexts, still: (id: string) => string | undefined): Rendered {
  const { title, description } = texts.templates;
  const items = templates.map((template) => {
    const { name, description: about } = textsOf(template, locale.tag);
    const image = still(template.id);
    return `<li><a href="${locale.path}templates/${template.id}/">${image ? `<img src="${image}" alt="" loading="lazy">` : ''}<span><strong>${esc(name)}</strong><code>${template.id}</code><span>${esc(about)}</span></span></a></li>`;
  });
  return {
    title, description, links: [], headings: [], sections: [{ id: '', heading: '', text: description }],
    html: `<h1>${esc(title)}</h1>\n<p class="intro">${esc(description)}</p>\n<ul class="templates">${items.join('')}</ul>`,
  };
}
