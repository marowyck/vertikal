/** The pages behind the sign-in, and the sign-in itself. Their scripts do the rest. */
import { existsSync } from 'node:fs';
import { z } from 'zod';
import { brandDetails } from '../../src/modules/brands/index.ts';
import type { BrandDetails, TemplateDefinition } from '../../src/modules/catalog/index.ts';
import { templateFields } from '../../src/modules/videos/index.ts';
import { locales, type SiteLocale } from '../i18n/index.ts';
import { SHOWCASE } from '../showcase.ts';
import type { CatalogEntry, PanelTexts } from '../texts.ts';
import { footer } from './footer.ts';
import { esc, page } from './html.ts';

/** `{ agent: { phone: 'phone' } }` becomes `{ 'agent.phone': 'phone' }`. */
function leaves(value: object, path = ''): [string, string][] {
  return Object.entries(value).flatMap(([name, child]) => (typeof child === 'object' && child !== null ? leaves(child, `${path}${name}.`) : typeof child === 'string' ? [[path + name, child]] : []));
}
/** A brand where each detail holds its own name shows which field gets which. */
const PROBE = Object.fromEntries(Object.keys(brandDetails.shape).map((name) => [name, name])) as unknown as BrandDetails;

export function sortTemplates(templates: readonly TemplateDefinition[]): TemplateDefinition[] {
  // Those of the landing page first, in the same order; new ones follow.
  const order = SHOWCASE.map(({ id }) => id as string);
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
  return templates.toSorted((a, b) => rank(a.id) - rank(b.id));
}

export function stillOf(locale: SiteLocale, id: string): string | undefined {
  const path = `/assets/media/${locale.video}-${id}.webp`;
  return existsSync(new URL(`..${path}`, import.meta.url)) ? path : undefined;
}

function textsFor(locale: SiteLocale, templates: readonly TemplateDefinition[]): PanelTexts {
  const sorted = sortTemplates(templates);
  const { $schema: _, ...brandSchema } = z.toJSONSchema(brandDetails, { io: 'input', target: 'openapi-3.0' }) as Record<string, unknown>;
  return {
    panel: locale.panel, ui: locale.messages.playground,
    enter: `${locale.path}enter/`, app: `${locale.path}app/`, admin: '/admin/',
    languages: locales.map(({ tag, name }) => ({ tag, name })),
    templates: Object.fromEntries(sorted.flatMap(({ id, translations }) => (translations?.[locale.tag] ? [[id, translations[locale.tag]!]] : []))),
    examples: Object.fromEntries(sorted.map(({ id, examples }) => [id, (examples?.[locale.tag] ?? {}) as Record<string, unknown>])),
    stills: Object.fromEntries(sorted.flatMap(({ id }) => { const still = stillOf(locale, id); return still ? [[id, still]] : []; })),
    catalog: sorted.map((template): CatalogEntry => ({
      id: template.id, name: template.name, description: template.description, fields: templateFields(template) as CatalogEntry['fields'], example: template.example as Record<string, unknown>,
      brand: Object.fromEntries(leaves(template.brand?.(PROBE, template.example as Record<string, unknown>) ?? {})),
    })),
    brandSchema: brandSchema as CatalogEntry['fields'],
  };
}

const embedded = (texts: PanelTexts) => `<script type="application/json" id="texts">${JSON.stringify(texts).replace(/</g, '\\u003c')}</script>`;
const languages = (locale: SiteLocale, place: string) => `<details class="languages"><summary aria-label="${esc(locale.messages.nav.language)}: ${locale.name}">${locale.name}</summary><div>${locales
  .map((l) => `<a href="${l.path}${place}/" hreflang="${l.tag}" lang="${l.tag}"${l === locale ? ' aria-current="page"' : ''}>${l.name}</a>`).join('')}</div></details>`;
const PRIVATE = '<meta name="robots" content="noindex">';

export function enterPage(locale: SiteLocale, version: string, templates: readonly TemplateDefinition[]): string {
  const { panel: { enter: m }, messages: { nav } } = locale;
  // Only the texts this page uses: the catalogue belongs to the panel.
  const texts = { ...textsFor(locale, templates), templates: {}, examples: {}, stills: {}, catalog: [], brandSchema: {} };
  return page({ lang: locale.tag, title: `${m.title} | Vertikal`, description: m.lead, version, script: 'enter', styles: ['base', 'panel'], extra: PRIVATE }, `
<a class="skip" href="#main">${esc(nav.skip)}</a>
<header class="bar"><a class="wordmark" href="${locale.path}">Vertikal</a><nav>${languages(locale, 'enter')}</nav></header>
<main class="enter" id="main">
  <form id="ask" novalidate hidden>
    <h1>${esc(m.title)}</h1>
    <p>${esc(m.lead)}</p>
    <div class="field"><label for="email">${esc(m.email)}</label><input id="email" type="email" autocomplete="email" maxlength="254" aria-describedby="problem"></div>
    <button class="button">${esc(m.send)}</button>
    <p class="note">${esc(m.noAccount)}</p>
  </form>
  <form id="confirm" hidden>
    <h1>${esc(m.confirmTitle)}</h1>
    <p>${esc(m.confirmLead)}</p>
    <button class="button">${esc(m.confirm)}</button>
  </form>
  <div id="sent" hidden>
    <h1 tabindex="-1">${esc(m.title)}</h1>
    <p role="status"></p>
    <button type="button" class="button quiet" id="again">${esc(m.again)}</button>
  </div>
  <p class="error" id="problem" role="alert"></p>
</main>${footer(locale.tag, locales.map((l) => ({ tag: l.tag, name: l.name, href: `${l.path}enter/` })))}
${embedded(texts)}`);
}

export function appPage(locale: SiteLocale, version: string, templates: readonly TemplateDefinition[]): string {
  const { panel: { nav: m, common }, messages: { nav, meta } } = locale;
  const views = ['videos', 'create', 'files', 'brands', 'usage', 'account'] as const;
  return page({ lang: locale.tag, title: `${m.videos} | Vertikal`, description: meta.description, version, script: 'app', styles: ['base', 'panel'], extra: PRIVATE }, `
<a class="skip" href="#main">${esc(nav.skip)}</a>
<div class="panel">
  <header class="side">
    <div class="who"><a class="wordmark" href="#/videos">Vertikal</a><p id="client"></p></div>
    <nav aria-label="${esc(m.menu)}">${views.map((view) => `<a href="#/${view}">${esc(m[view])}</a>`).join('')}</nav>
    <div class="me"><p class="note" id="email"></p>${languages(locale, 'app')}<button type="button" class="small" id="sign-out">${esc(m.signOut)}</button></div>
  </header>
  <main id="main" tabindex="-1"><p class="note">${esc(common.loading)}</p></main>
</div>
<p id="toast" role="status" hidden></p>
${embedded(textsFor(locale, templates))}`);
}
