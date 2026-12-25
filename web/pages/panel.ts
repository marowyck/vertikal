/** The pages behind the sign-in, and the sign-in itself. Their scripts do the rest. */
import { existsSync } from 'node:fs';
import { z } from 'zod';
import { brandDetails } from '../../src/modules/brands/index.ts';
import type { BrandDetails, TemplateDefinition } from '../../src/modules/catalog/index.ts';
import { templateFields } from '../../src/modules/videos/index.ts';
import { locales, type SiteLocale } from '../i18n/index.ts';
import { SHOWCASE } from '../showcase.ts';
import type { CatalogEntry, PanelTexts } from '../texts.ts';
import { iconSvg, type IconName } from '../icons.ts';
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
    enter: `${locale.path}enter/`, app: '/app', admin: '/admin',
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

/** For the pages where no video is made. */
const withoutCatalog = (locale: SiteLocale, templates: readonly TemplateDefinition[]): PanelTexts =>
  ({ ...textsFor(locale, templates), templates: {}, examples: {}, stills: {}, catalog: [], brandSchema: {} });

export function enterPage(locale: SiteLocale, version: string, templates: readonly TemplateDefinition[]): string {
  const { panel: { enter: m }, messages: { nav } } = locale;
  const texts = withoutCatalog(locale, templates);
  return page({ lang: locale.tag, title: `${m.title} | Vertikal`, description: m.lead, version, script: 'enter', styles: ['base', 'panel'], extra: PRIVATE, light: 'product-offer' }, `
<a class="skip" href="#main">${esc(nav.skip)}</a>
<header class="bar"><a class="wordmark" href="${locale.path}">Vertikal</a><nav>${languages(locale, 'enter')}</nav></header>
<main class="enter" id="main"><div class="box">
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
</div></main>${footer(locale.tag, locales.map((l) => ({ tag: l.tag, name: l.name, href: `${l.path}enter/` })))}
${embedded(texts)}`);
}

interface MenuItem { path: string; icon: IconName; name: string }

function panelPage(locale: SiteLocale, version: string, panel: { script: 'app' | 'admin'; main?: MenuItem; menu: MenuItem[]; balance?: boolean }, texts: PanelTexts): string {
  const { panel: { nav: m, common }, messages: { nav, meta } } = locale;
  const base = `/${panel.script}`;
  const link = ({ path, icon, name }: MenuItem, className = '') => `<a${className && ` class="${className}"`} href="${base}/${path}">${iconSvg(icon)}<span>${esc(name)}</span></a>`;
  return page({ lang: locale.tag, title: `${panel.menu[0]!.name} | Vertikal`, description: meta.description, version, script: panel.script, styles: ['base', 'panel'], extra: PRIVATE, light: 'product-offer' }, `
<a class="skip" href="#main">${esc(nav.skip)}</a>
<div class="panel">
  <header class="phone-bar"><button type="button" class="square" id="menu" aria-label="${esc(m.menu)}" aria-expanded="false" aria-controls="side">${iconSvg('menu')}</button><a class="wordmark" href="${base}/${panel.menu[0]!.path}">Vertikal</a></header>
  <div class="side" id="side">
    <div class="brand-row"><a class="wordmark" href="${base}/${panel.menu[0]!.path}">Vertikal</a><button type="button" class="square" id="menu-close" aria-label="${esc(common.close)}">×</button></div>
    ${panel.main ? link(panel.main, 'button quiet') : ''}
    <nav aria-label="${esc(m.menu)}">${panel.menu.map((item) => link(item)).join('')}</nav>
    ${panel.balance ? `<a id="balance" href="${base}/usage" hidden><span></span><progress max="1" value="0" aria-hidden="true"></progress></a>` : ''}
    <details class="me"><summary><b id="initial" aria-hidden="true"></b><span><strong id="client"></strong><small id="email"></small></span>${iconSvg('more')}</summary>
      <div><h2>${esc(nav.language)}</h2>${locales.map((l) => `<button type="button" data-language="${l.tag}" lang="${l.tag}"${l === locale ? ' aria-current="true"' : ''}>${l.name}</button>`).join('')}
      <button type="button" id="sign-out">${iconSvg('leave')}${esc(m.signOut)}</button></div></details>
  </div>
  <main id="main" tabindex="-1"><p class="note">${esc(common.loading)}</p></main>
</div>
<p id="toast" role="status" hidden></p>
${embedded(texts)}`);
}

export function appPage(locale: SiteLocale, version: string, templates: readonly TemplateDefinition[]): string {
  const { nav } = locale.panel;
  return panelPage(locale, version, {
    script: 'app', balance: true, main: { path: 'videos/new', icon: 'create', name: nav.create },
    menu: [
      { path: 'videos', icon: 'videos', name: nav.videos }, { path: 'spreadsheet', icon: 'sheet', name: nav.sheet }, { path: 'files', icon: 'files', name: nav.files },
      { path: 'brands', icon: 'brands', name: nav.brands }, { path: 'usage', icon: 'usage', name: nav.usage }, { path: 'account', icon: 'account', name: nav.account },
    ],
  }, textsFor(locale, templates));
}

export function adminPage(locale: SiteLocale, version: string, templates: readonly TemplateDefinition[]): string {
  const { admin } = locale.panel;
  return panelPage(locale, version, {
    script: 'admin', menu: [{ path: 'clients', icon: 'clients', name: admin.title }, { path: 'history', icon: 'history', name: admin.history }, { path: 'account', icon: 'account', name: admin.account }],
  }, withoutCatalog(locale, templates));
}
