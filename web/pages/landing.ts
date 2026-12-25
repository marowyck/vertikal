import type { TemplateDefinition } from '../../src/modules/catalog/index.ts';
import { ASPECT_RATIOS } from '../../src/modules/catalog/index.ts';
import { type Currency, formatPrice, type Locale } from '../../src/shared/localization.ts';
import { highlight } from '../docs/markdown.ts';
import { PREVIEW_SECONDS, RENDER_SECONDS } from '../facts.ts';
import { locales, type SiteLocale } from '../i18n/index.ts';
import { MENU, OFFER, SHOWCASE, TAGS, type Timelines } from '../showcase.ts';
import timelines from '../timelines.json' with { type: 'json' };
import { footer } from './footer.ts';
import { docsPath, esc, page } from './html.ts';
import { requestLines, snippets } from './samples.ts';

export function landing(locale: SiteLocale, version: string, publicUrl: string, templates: readonly TemplateDefinition[]): string {
  const m = locale.messages;
  const language = locale.video;
  const media = (name: string) => `/assets/media/${language}-${name}`;
  const docs = docsPath(locale.tag);
  const fill = (text: string, values: Record<string, number>) => text.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name]));
  const alternates = locales.map((l) => `<link rel="alternate" hreflang="${l.tag}" href="${publicUrl}${l.path}">`).join('\n');
  const languageLinks = locales
    .map((l) => `<a href="${l.path}" hreflang="${l.tag}" lang="${l.tag}"${l === locale ? ' aria-current="page"' : ''}>${l.name}</a>`).join('');
  const first = SHOWCASE[0].id;

  const code = SHOWCASE.map(({ id }) => {
    const { scenes } = (timelines as Timelines)[id][language];
    const lines = requestLines(templates.find((template) => template.id === id)!, language).map(({ html, scene }) => {
      const start = scenes.find((s) => s.id === scene)?.start;
      return start === undefined ? `<div>${html}</div>` : `<button type="button" data-start="${start}">${html}</button>`;
    });
    return `<div class="code${id === first ? ' shown' : ''}" data-request="${id}" role="group" aria-label="JSON" translate="no">${lines.join('')}</div>`;
  }).join('');

  const menu = MENU[language];
  const price = (value: number) => formatPrice(value, menu.currency as Currency, TAGS[language] as Locale).replace(/\u00a0/g, ' ');

  const body = `
<a class="skip" href="#main">${esc(m.nav.skip)}</a>
<header class="bar">
  <a class="wordmark" href="${locale.path}">Vertikal</a>
  <nav>
    <a class="to-docs" href="${docs}">${esc(m.nav.docs)}</a>
    <a class="to-play" href="${locale.path}playground/">${esc(m.nav.playground)}</a>
    <details class="languages"><summary aria-label="${esc(m.nav.language)}: ${locale.name}">${locale.name}</summary><div>${languageLinks}</div></details>
    <a class="enter" href="${locale.path}enter/">${esc(locale.panel.enter.title)}</a>
  </nav>
</header>
<main id="main">
  <section class="hero">
    <div class="pitch">
      <h1>${esc(m.hero.title)}</h1>
      <p class="lead">${esc(m.hero.lead)}</p>
      <p class="actions"><a class="button" id="try" href="${locale.path}playground/">${esc(m.hero.try)}</a><a class="link" href="${docs}">${esc(m.hero.docs)}</a></p>
    </div>
    <div class="request">
      <div class="codes">${code}</div>
      <p class="hint">${esc(m.hero.hint)}</p>
    </div>
    <div class="screen">
      <canvas class="glow" width="18" height="32" aria-hidden="true"></canvas>
      <video src="${media(first)}.mp4" poster="${media(first)}.webp" width="540" height="960" muted playsinline preload="auto" aria-label="${esc(m.hero.video)}"></video>
      <button type="button" class="toggle" data-play="${esc(m.hero.play)}" data-pause="${esc(m.hero.pause)}" aria-label="${esc(m.hero.play)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M7 4v16l13-8z"/><path class="i-pause" d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg></button>
    </div>
    <fieldset class="picker">
      <legend>${esc(m.hero.pick)}</legend>
      <div>${SHOWCASE.map(({ id }) => `<label data-of="${id}"><input type="radio" name="template" value="${id}" data-video="${media(id)}"${id === first ? ' checked' : ''}><img src="${media(id)}.webp" width="480" height="853" alt=""><span>${esc(m.audiences.items[id].name)}</span></label>`).join('')}</div>
    </fieldset>
  </section>

  <section class="audiences">
    <h2>${esc(m.audiences.title)}</h2>
    <ul class="strip" tabindex="0" aria-label="${esc(m.audiences.title)}">
      ${SHOWCASE.map(({ id }) => {
        const item = m.audiences.items[id];
        return `<li data-of="${id}"><a href="${locale.path}playground/?template=${id}" title="${esc(m.audiences.open)}"><div class="still"><img src="${media(id)}.webp" width="480" height="853" alt="" loading="lazy"><video data-src="${media(id)}.mp4" muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"></video></div><h3>${esc(item.name)}</h3></a><p>${esc(item.text)}</p><p class="send"><strong>${esc(m.audiences.send)}</strong> ${esc(item.send)}</p></li>`;
      }).join('')}
    </ul>
  </section>

  <section class="inside">
    <div class="heading"><h2>${esc(m.panel.title)}</h2><p class="lead">${esc(m.panel.text)}</p></div>
    <picture class="window"><source media="(max-width: 700px)" srcset="/assets/panel/${locale.tag}-phone.webp" width="780" height="1360"><img src="/assets/panel/${locale.tag}.webp" width="1920" height="1140" alt="${esc(m.panel.picture)}" loading="lazy"></picture>
    <ul class="points">${m.panel.points.map((point) => `<li><h3>${esc(point.title)}</h3><p>${esc(point.text)}</p></li>`).join('')}</ul>
  </section>

  <section class="formats">
    <div class="heading"><h2>${esc(m.formats.title)}</h2><p class="lead">${esc(m.formats.text)}</p></div>
    <div class="shapes">${ASPECT_RATIOS.map((ratio) => {
      const name = media(OFFER + (ratio === '9:16' ? '' : `-${ratio.replace(':', '')}`));
      return `<figure><video src="${name}.mp4" poster="${name}.webp" muted loop playsinline preload="none" aria-label="${ratio}"></video><figcaption><code translate="no">"format": <b>"${ratio}"</b></code>${esc(m.formats.places[ratio])}</figcaption></figure>`;
    }).join('')}</div>
  </section>

  <section class="batch">
    <div class="words"><h2>${esc(m.batch.title)}</h2><p class="lead">${esc(m.batch.text)}</p><p><a class="link" href="${docs}batch/">${esc(m.batch.link)}</a></p></div>
    <div class="sheet">
      <table>
        <thead><tr><td></td><th scope="col">${esc(m.batch.columns.name)}</th><th scope="col">${esc(m.batch.columns.price)}</th><th scope="col">${esc(m.batch.columns.before)}</th></tr></thead>
        <tbody lang="${TAGS[language]}">${menu.rows.map((row, i) => `<tr data-row="${i}"><td>${i + 2}</td><td>${esc(row.name)}</td><td>${price(row.price)}</td><td>${row.before ? price(row.before) : ''}</td></tr>`).join('')}</tbody>
      </table>
    </div>
    <div class="wall">${menu.rows.map((row, i) => `<img src="${media(`menu-${i + 1}`)}.webp" data-row="${i}" width="360" height="640" alt="${esc(row.name)}" loading="lazy">`).join('')}</div>
  </section>

  <section class="same">
    <div class="heading"><h2>${esc(m.same.title)}</h2><p class="lead">${esc(m.same.text)}</p></div>
    <dl class="specs">
      <div><dt>${esc(m.same.specs.size)}</dt><dd>1080 × 1920, 1350, 1080</dd></div>
      <div><dt>${esc(m.same.specs.codec)}</dt><dd>MP4, H.264, 30 fps</dd></div>
      <div><dt>${esc(m.same.specs.length)}</dt><dd>${esc(m.same.length)}</dd></div>
      <div><dt>${esc(m.same.specs.preview)}</dt><dd>${esc(fill(m.same.preview, { seconds: PREVIEW_SECONDS }))}</dd></div>
      <div><dt>${esc(m.same.specs.render)}</dt><dd>${esc(fill(m.same.render, RENDER_SECONDS))}<small>${esc(m.same.note)}</small></dd></div>
    </dl>
  </section>

  <section class="calls">
    <div>
      <h2>${esc(m.code.title)}</h2>
      <ol class="steps">${m.code.steps.map((s) => `<li><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join('')}</ol>
    </div>
    <div class="sample">
      <div class="tabs" role="tablist">${Object.keys(snippets).map((name, i) => `<button type="button" role="tab" id="tab-${i}" aria-controls="panel-${i}" aria-selected="${i === 0}"${i ? ' tabindex="-1"' : ''}>${name}</button>`).join('')}<button type="button" class="copy" data-copied="${esc(m.code.copied)}">${esc(m.code.copy)}</button></div>
      ${Object.values(snippets).map((s, i) => `<pre role="tabpanel" id="panel-${i}" aria-labelledby="tab-${i}" tabindex="0" translate="no"${i ? ' hidden' : ''}><code>${highlight(s.code, s.language)}</code></pre>`).join('')}
    </div>
  </section>

  <section class="security">
    <h2>${esc(m.security.title)}</h2>
    <dl>${m.security.items.map((item) => `<div><dt>${esc(item.title)}</dt><dd>${esc(item.text)}</dd></div>`).join('')}</dl>
  </section>

  <section class="faq">
    <h2>${esc(m.faq.title)}</h2>
    <div>${m.faq.items.map((item) => `<details><summary>${esc(item.q)}</summary><p>${esc(item.a)}</p></details>`).join('')}</div>
  </section>

  <section class="closing">
    <h2>${esc(m.closing.title)}</h2>
    <p class="lead">${esc(m.closing.text)}</p>
    <p class="actions"><a class="button" href="${locale.path}playground/">${esc(m.hero.try)}</a></p>
    <div class="access" hidden><h3>${esc(m.access.title)}</h3><p>${esc(m.access.text)}</p><a class="link" data-contact data-subject="${esc(m.access.subject)}">${esc(m.access.button)}</a></div>
    <div class="row" aria-hidden="true">${['story', 'property-spotlight', OFFER, 'event-invite', 'job-opening'].map((id) => `<img src="${media(id)}.webp" width="480" height="853" alt="" loading="lazy">`).join('')}</div>
  </section>
</main>
${footer(locale.tag, locales.map((l) => ({ tag: l.tag, name: l.name, href: l.path })))}`;

  return page({
    lang: locale.tag, title: m.meta.title, description: m.meta.description, version, script: 'landing', styles: ['base', 'landing'], light: first,
    extra: `${alternates}
<link rel="alternate" hreflang="x-default" href="${publicUrl}/">
<link rel="canonical" href="${publicUrl}${locale.path}">
<meta property="og:title" content="${esc(m.meta.title)}">
<meta property="og:description" content="${esc(m.meta.description)}">
<meta property="og:image" content="${publicUrl}${media(first)}.webp">`,
  }, body);
}
