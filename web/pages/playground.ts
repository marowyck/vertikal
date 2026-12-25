import type { TemplateDefinition } from '../../src/modules/catalog/index.ts';
import { locales, type SiteLocale } from '../i18n/index.ts';
import type { PlaygroundTexts } from '../texts.ts';
import { esc, page } from './html.ts';

export function playground(locale: SiteLocale, version: string, publicUrl: string, templates: TemplateDefinition[]): string {
  const { nav, playground: m } = locale.messages;
  const languageLinks = locales
    .map((l) => `<a href="${l.path}playground/" hreflang="${l.tag}" lang="${l.tag}"${l === locale ? ' aria-current="page"' : ''}>${l.name}</a>`).join('');
  const alternates = locales.map((l) => `<link rel="alternate" hreflang="${l.tag}" href="${publicUrl}${l.path}playground/">`).join('\n');
  const texts: PlaygroundTexts = {
    ui: m,
    templates: Object.fromEntries(templates.flatMap(({ id, translations }) => (translations?.[locale.tag] ? [[id, translations[locale.tag]!]] : []))),
    examples: Object.fromEntries(templates.map(({ id, examples }) => [id, (examples?.[locale.tag] ?? {}) as Record<string, unknown>])),
  };
  return page({
    lang: locale.tag, title: `${m.title} | Vertikal`, description: m.description, version, script: 'playground', styles: ['base', 'playground'], extra: alternates,
  }, `
<header class="bar"><a class="wordmark" href="${locale.path}">Vertikal</a><nav>
  <a href="/docs">${esc(nav.docs)}</a>
  <details class="languages"><summary aria-label="${esc(nav.language)}: ${locale.name}">${locale.name}</summary><div>${languageLinks}</div></details>
</nav></header>
<main class="studio">
  <form novalidate>
    <h1>${esc(m.title)}</h1>
    <div class="field key">
      <label for="api-key">${esc(m.key)}</label>
      <input id="api-key" type="password" autocomplete="off" spellcheck="false" placeholder="vk_test_…" aria-describedby="key-note">
      <p class="note" id="key-note">${esc(m.keyNote)}</p>
    </div>
    <div class="field"><label for="template">${esc(m.template)}</label><select id="template"></select><p class="note" id="template-note"></p></div>
    <div id="fields"></div>
    <div class="submit"><button class="button" type="submit">${esc(m.submit)}</button><p role="alert" id="form-error"></p></div>
  </form>
  <aside>
    <div class="stage" data-state="empty">
      <canvas class="glow" width="18" height="32" aria-hidden="true"></canvas>
      <div class="frame">
        <video controls playsinline loop hidden></video>
        <div class="status" role="status" aria-live="polite"><p id="status">${esc(m.empty)}</p><progress max="100" value="0" hidden></progress></div>
      </div>
    </div>
    <p class="result" hidden><a class="button" id="download" target="_blank" rel="noopener">${esc(m.open)}</a> <span id="expires"></span></p>
    <details class="json"><summary>${esc(m.json)}</summary><pre><code id="json"></code></pre></details>
  </aside>
</main>
<script type="application/json" id="texts">${JSON.stringify(texts).replace(/</g, '\\u003c')}</script>`);
}
