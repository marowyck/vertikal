/** The first page of the guide: where to start, what can be made, and every page with what it is about. */
import type { TemplateDefinition } from '../../src/modules/catalog/index.ts';
import { esc } from '../pages/html.ts';
import type { Guide } from './guide.ts';
import { highlight, type Rendered } from './markdown.ts';
import { textsOf } from './template-page.ts';
import type { DocsLocale, DocsTexts } from './texts.ts';

const REQUEST = `POST /v1/videos

{
  "template": "product-offer",
  "data": {
    "productName": "Smash",
    "price": 39.9
  }
}`;
const COMMANDS = 'git clone …/vertikal.git\ncp .env.example .env\ndocker compose up -d --build\n\n ✔ postgres  Healthy\n ✔ api       Healthy\n ✔ worker    Started';

export function overviewPage(groups: Guide['groups'], templates: readonly TemplateDefinition[], locale: DocsLocale, texts: DocsTexts, still: (id: string) => string | undefined): Rendered {
  const t = texts.home;
  const code = (text: string, language: string) => `<pre translate="no">${highlight(text, language)}</pre>`;
  const pictures = { panel: `<img src="/assets/panel/${locale.tag}.webp" alt="">`, quickstart: code(REQUEST, 'json'), install: code(COMMANDS, 'sh') };
  const paths = (Object.keys(pictures) as (keyof typeof pictures)[]).map((slug) =>
    `<li><a href="${locale.path}${slug}/"><span class="picture" aria-hidden="true">${pictures[slug]}</span><strong>${esc(t.paths[slug].title)}</strong><span>${esc(t.paths[slug].text)}</span></a></li>`);
  const kinds = templates.map((template) => {
    const image = still(template.id);
    return `<li data-of="${template.id}"><a href="${locale.path}templates/${template.id}/">${image ? `<img src="${image}" alt="">` : ''}<strong>${esc(textsOf(template, locale.tag).name)}</strong></a></li>`;
  });
  const entry = (href: string, title: string, text: string) => `<li><a href="${href}"><strong>${esc(title)}</strong><span>${esc(text)}</span></a></li>`;
  // Some openings lead to a list. Here there is none, so the sentence that announces it goes.
  const about = (text: string) => text.replace(/(?<=[.!?]) [^.!?]*:$/, '').replace(/:$/, '.');
  const lists = groups.filter(({ id }) => id !== 'templates').map(({ id, pages }) =>
    `<section><h3>${esc(texts.groups[id])}</h3><ul>${pages.map((p) => entry(p.href, p.title, about(p.description))).join('')}${id === 'guides' ? entry('/docs/api', texts.reference, t.referenceNote) : ''}</ul></section>`);
  return {
    title: t.title, description: t.description, links: [], headings: [], sections: [{ id: '', heading: '', text: t.description }],
    html: `<h1>${esc(t.title)}</h1>
<p class="intro">${esc(t.description)}</p>
<ul class="paths">${paths.join('')}</ul>
<h2>${esc(t.templates)}</h2>
<ul class="kinds small-kinds">${kinds.join('')}</ul>
<h2>${esc(t.pages)}</h2>
<div class="index">${lists.join('')}</div>`,
  };
}
