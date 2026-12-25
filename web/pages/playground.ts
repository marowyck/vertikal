import { existsSync } from 'node:fs';
import { ASPECT_RATIOS, DEFAULT_RATIO, type TemplateDefinition } from '../../src/modules/catalog/index.ts';
import { textsOf } from '../docs/template-page.ts';
import { locales, type SiteLocale } from '../i18n/index.ts';
import type { PlaygroundPageTexts } from '../texts.ts';
import { footer } from './footer.ts';
import { docsPath, esc, page } from './html.ts';
import { sortTemplates, stillOf } from './panel.ts';

export function playground(locale: SiteLocale, version: string, publicUrl: string, templates: readonly TemplateDefinition[]): string {
  const { nav, playground: m } = locale.messages;
  const languageLinks = locales
    .map((l) => `<a href="${l.path}playground/" hreflang="${l.tag}" lang="${l.tag}"${l === locale ? ' aria-current="page"' : ''}>${l.name}</a>`).join('');
  const alternates = locales.map((l) => `<link rel="alternate" hreflang="${l.tag}" href="${publicUrl}${l.path}playground/">`).join('\n');
  const sorted = sortTemplates(templates);
  const sample = (id: string, ratio: string) => {
    const path = `/assets/media/${locale.video}-${id}${ratio === DEFAULT_RATIO ? '' : `-${ratio.replace(':', '')}`}.mp4`;
    return existsSync(new URL(`..${path}`, import.meta.url)) ? [[ratio, path]] : [];
  };
  const texts: PlaygroundPageTexts = {
    ui: m,
    templates: Object.fromEntries(templates.flatMap(({ id, translations }) => (translations?.[locale.tag] ? [[id, translations[locale.tag]!]] : []))),
    examples: Object.fromEntries(templates.map(({ id, examples }) => [id, (examples?.[locale.tag] ?? {}) as Record<string, unknown>])),
    samples: Object.fromEntries(templates.map(({ id }) => [id, Object.fromEntries(ASPECT_RATIOS.flatMap((ratio) => sample(id, ratio)))])),
  };
  const still = (id: string) => {
    const path = stillOf(locale, id);
    return path ? `<img src="${path}" alt="" width="480" height="853">` : '<i></i>';
  };
  const codes = ['JSON', 'curl', 'JavaScript'];
  return page({
    lang: locale.tag, title: `${m.title} | Vertikal`, description: m.description, version, script: 'playground', styles: ['base', 'playground'], extra: alternates, light: sorted[0]!.id,
  }, `
<a class="skip" href="#form">${esc(nav.skip)}</a>
<header class="bar"><a class="wordmark" href="${locale.path}">Vertikal</a><nav>
  <a class="to-docs" href="${docsPath(locale.tag)}">${esc(nav.docs)}</a>
  <details class="languages"><summary aria-label="${esc(nav.language)}: ${locale.name}">${locale.name}</summary><div>${languageLinks}</div></details>
  <a class="enter" href="${locale.path}enter/">${esc(locale.panel.enter.title)}</a>
</nav></header>
<main class="studio">
  <header class="intro"><h1>${esc(m.title)}</h1><p>${esc(m.description)}</p></header>
  <form novalidate id="form">
    <section class="box">
      <fieldset class="choice templates"><legend>${esc(m.template)}</legend>${sorted.map((template, i) =>
        `<label><input type="radio" name="template" value="${template.id}"${i ? '' : ' checked'}>${still(template.id)}<span>${esc(textsOf(template, locale.tag).name)}</span></label>`).join('')}</fieldset>
      <p class="note" id="template-note"></p>
      <fieldset class="choice formats"><legend>${esc(m.format)}</legend>${ASPECT_RATIOS.map((ratio) =>
        `<label><input type="radio" name="format" value="${ratio}"${ratio === DEFAULT_RATIO ? ' checked' : ''}><i class="r${ratio.replace(':', '')}"></i><span>${ratio}</span></label>`).join('')}</fieldset>
    </section>
    <section class="box">
      <header class="box-head"><h2>${esc(m.content)}</h2><button type="button" class="small" id="reset">${esc(m.reset)}</button></header>
      <div id="fields"></div>
      <p class="note draft">${esc(m.draft)}</p>
    </section>
    <section class="box field">
      <label for="api-key">${esc(m.key)}</label>
      <input id="api-key" type="password" autocomplete="off" spellcheck="false" placeholder="vk_test_…" aria-describedby="key-note">
      <p class="note" id="key-note">${esc(m.keyNote)}</p>
    </section>
  </form>
  <aside>
    <div class="views" role="tablist">${[m.video, m.codeTab].map((name, i) => `<button type="button" role="tab" id="view-${i}" aria-controls="${i ? 'code' : 'result'}" aria-selected="${!i}"${i ? ' tabindex="-1"' : ''}>${esc(name)}</button>`).join('')}</div>
    <div id="result" role="tabpanel" aria-labelledby="view-0">
      <div class="stage" data-state="empty" data-format="${DEFAULT_RATIO}">
        <canvas class="glow" width="18" height="32" aria-hidden="true"></canvas>
        <div class="frame">
          <img class="backdrop" alt="" hidden>
          <video controls playsinline loop hidden></video>
          <img id="scene" alt="" hidden>
          <span class="tag">${esc(m.example)}</span>
          <div class="status" role="status" aria-live="polite"><p id="status">${esc(m.empty)}</p><progress max="100" value="0" hidden></progress></div>
        </div>
      </div>
      <div class="scenes" role="group" aria-label="${esc(m.preview)}" hidden></div>
      <p class="result" hidden><a class="small" id="download" target="_blank" rel="noopener">${esc(m.open)}</a><a class="small" id="cover" target="_blank" rel="noopener">${esc(m.cover)}</a><span id="expires"></span></p>
    </div>
    <div id="code" class="code" role="tabpanel" aria-labelledby="view-1" hidden>
      <div class="tabs" role="tablist" aria-label="${esc(m.code)}">${codes.map((name, i) => `<button type="button" role="tab" id="tab-${i}" aria-controls="code-${i}" aria-selected="${i === 0}"${i ? ' tabindex="-1"' : ''}>${name}</button>`).join('')}<button type="button" class="copy" data-copied="${esc(m.copied)}">${esc(m.copy)}</button></div>
      ${codes.map((_, i) => `<pre role="tabpanel" id="code-${i}" aria-labelledby="tab-${i}" tabindex="0" translate="no"${i ? ' hidden' : ''}></pre>`).join('')}
    </div>
    <div class="submit"><p role="alert" id="form-error"></p><button class="button quiet" type="button" id="preview">${esc(m.preview)}</button><button class="button" type="submit" form="form">${esc(m.submit)}</button></div>
  </aside>
</main>${footer(locale.tag, locales.map((l) => ({ tag: l.tag, name: l.name, href: `${l.path}playground/` })))}
<script type="application/json" id="texts">${JSON.stringify(texts).replace(/</g, '\\u003c')}</script>`);
}
