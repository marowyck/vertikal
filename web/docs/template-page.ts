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

export function templatePage(template: TemplateDefinition, locale: DocsLocale, texts: DocsTexts, stills: (ratio: string) => string[], media: string): Rendered {
  const t = texts.template;
  const { name, description, fields: notes } = textsOf(template, locale.tag);
  const fields = fieldsOf(templateFields(template) as Schema);
  const row = ({ path, key, schema, required }: Field) => {
    const text = notes[key];
    const about = text?.note ?? (locale.id === 'en' ? schema.description : text?.label) ?? '';
    const note = about && !/[.!?]$/.test(about) ? `${about}.` : about;
    const options = schema.enum && `${esc(t.options)}: ${schema.enum.map((value) => `<code>${esc(value)}</code>`).join(', ')}.`;
    const fallback = schema.default !== undefined && !(Array.isArray(schema.default) && !schema.default.length) && `${esc(t.default)}: <code>${esc(String(schema.default))}</code>.`;
    const meta = [typeOf(schema, t), ...rulesOf(schema, t, locale.tag)];
    const at = path.lastIndexOf('.') + 1;
    return `<div${at ? ' class="inner"' : ''}><dt><code>${at ? `<span>${esc(path.slice(0, at))}</span>` : ''}${esc(path.slice(at))}</code><span class="${required ? 'required' : 'optional'}">${required ? t.required : t.optional}</span><small>${esc(meta.join(', '))}</small></dt><dd>${[note && esc(note), options, fallback].filter(Boolean).join(' ')}</dd></div>`;
  };
  const request = JSON.stringify({ template: template.id, data: exampleOf(template, locale.tag) }, null, 2);
  const strips = ASPECT_RATIOS.map((ratio) => ({ ratio, files: stills(ratio) })).filter(({ files }) => files.length > 0);
  const scenes = strips.length === 0 ? '' : `<h2 id="scenes"><a href="#scenes">${esc(t.scenes)}</a></h2>
<p>${esc(t.scenesNote)}</p>
<div class="ratios" role="tablist" aria-label="${esc(t.format)}">${strips.map(({ ratio }, i) => `<button type="button" role="tab" id="ratio-${i}" aria-controls="stills-${i}" aria-selected="${!i}"${i ? ' tabindex="-1"' : ''}><i class="r${ratio.replace(':', '')}"></i>${ratio}</button>`).join('')}</div>
${strips.map(({ ratio, files }, strip) => `<div class="stills of${ratio.replace(':', '')}" id="stills-${strip}" tabindex="0" role="tabpanel" aria-labelledby="ratio-${strip}"${strip ? ' hidden' : ''}>${files.map((file, i) => `<img src="${file}" alt="${esc(fill(t.scene, { n: i + 1 }))}" loading="lazy">`).join('')}</div>`).join('\n')}`;
  return {
    title: name, description, links: [],
    html: `<header class="opening"><div><h1>${esc(name)}</h1>
<p class="intro">${esc(description)}</p>
<p class="template-id"><code>"template": "${template.id}"</code></p>
<p><a class="button" href="${locale.home}playground/?template=${template.id}">${esc(t.tryIt)}</a></p></div>
<video src="${media}.mp4" poster="${media}.webp" aria-label="${esc(t.sample)}" controls playsinline muted loop preload="none"></video></header>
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
    return `<li data-of="${template.id}"><a href="${locale.path}templates/${template.id}/">${image ? `<img src="${image}" alt="">` : ''}<strong>${esc(name)}</strong><span>${esc(about)}</span></a></li>`;
  });
  return {
    title, description, links: [], headings: [], sections: [{ id: '', heading: '', text: description }],
    html: `<h1>${esc(title)}</h1>\n<p class="intro">${esc(description)}</p>\n<ul class="kinds">${items.join('')}</ul>`,
  };
}
