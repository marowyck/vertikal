import { COLORS, RENDER_RUNS, RENDER_SECONDS } from '../facts.ts';
import { locales, type SiteLocale } from '../i18n/index.ts';
import { esc, page } from './html.ts';
import { requestLines, snippets } from './samples.ts';

const FIELDS = [['title', 'neighborhood', 'city'], ['photos'], ['bedrooms', 'bathrooms', 'parkingSpots', 'area'], ['price', 'currency'], ['agent', 'logoUrl']];

export function landing(locale: SiteLocale, version: string, publicUrl: string): string {
  const m = locale.messages;
  const media = (color: string) => `/assets/media/${locale.video}-${color}`;
  const colors = Object.entries(COLORS) as [keyof typeof COLORS, string][];
  const alternates = locales.map((l) => `<link rel="alternate" hreflang="${l.tag}" href="${publicUrl}${l.path}">`).join('\n');
  const languageLinks = locales
    .map((l) => `<a href="${l.path}" hreflang="${l.tag}" lang="${l.tag}"${l === locale ? ' aria-current="page"' : ''}>${l.name}</a>`).join('');

  const body = `
<a class="skip" href="#main">${esc(m.nav.skip)}</a>
<header class="bar">
  <a class="wordmark" href="${locale.path}">Vertikal</a>
  <nav>
    <a href="/docs">${esc(m.nav.docs)}</a>
    <a href="${locale.path}playground/">${esc(m.nav.playground)}</a>
    <details class="languages"><summary aria-label="${esc(m.nav.language)}: ${locale.name}">${locale.name}</summary><div>${languageLinks}</div></details>
  </nav>
</header>
<main id="main" data-video-base="/assets/media/${locale.video}">
  <section class="hero">
    <div class="pitch">
      <h1>${esc(m.hero.title)}</h1>
      <p class="lead">${esc(m.hero.lead)}</p>
      <p class="actions"><a class="button" href="${locale.path}playground/">${esc(m.hero.try)}</a><a class="link" href="/docs">${esc(m.hero.docs)}</a></p>
      <fieldset class="colors">
        <legend>${esc(m.hero.color)}</legend>
        ${colors.map(([name, hex], i) => `<label><input type="radio" name="color" value="${name}" data-hex="${hex}"${i === 0 ? ' checked' : ''}><i class="swatch ${name}"></i><span>${esc(m.hero.colors[name])}</span></label>`).join('')}
      </fieldset>
    </div>
    <div class="request">
      <div class="code" role="group" aria-label="JSON">${requestLines(locale.video, COLORS.vermilion).map((line) =>
        line.scene === undefined ? `<div>${line.html}</div>` : `<button type="button" data-scene="${line.scene}">${line.html}</button>`).join('')}</div>
      <p class="hint">${esc(m.hero.hint)}</p>
    </div>
    <div class="screen">
      <canvas class="glow" width="18" height="32" aria-hidden="true"></canvas>
      <video src="${media('vermilion')}.mp4" poster="${media('vermilion')}-1.webp" width="540" height="960" muted loop playsinline preload="auto" aria-label="${esc(m.hero.video)}"></video>
      <button type="button" class="toggle" data-play="${esc(m.hero.play)}" data-pause="${esc(m.hero.pause)}" aria-label="${esc(m.hero.play)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M7 4v16l13-8z"/><path class="i-pause" d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg></button>
    </div>
  </section>

  <section class="scenes">
    <h2>${esc(m.scenes.title)}</h2>
    <p class="lead">${esc(m.scenes.lead)}</p>
    <ol class="strip" tabindex="0" aria-label="${esc(m.scenes.title)}">
      ${m.scenes.items.map((scene, i) => `<li><img src="${media('vermilion')}-${i + 1}.webp" data-still="${i + 1}" width="432" height="768" alt="" loading="lazy"><h3>${esc(scene.name)}</h3><p>${esc(scene.text)}</p><p class="fields">${FIELDS[i]!.map((f) => `<code>${f}</code>`).join(' ')}</p></li>`).join('')}
    </ol>
  </section>

  <section class="same">
    <div class="copies" aria-hidden="true">${Array(8).fill(`<img src="${media('vermilion')}-4.webp" data-still="4" width="432" height="768" alt="" loading="lazy">`).join('')}</div>
    <div><h2>${esc(m.same.title)}</h2><p class="lead">${esc(m.same.text)}</p></div>
    <dl class="specs">
      <div><dt>${esc(m.same.specs.size)}</dt><dd>1080 × 1920, 30 fps</dd></div>
      <div><dt>${esc(m.same.specs.codec)}</dt><dd>MP4, H.264</dd></div>
      <div><dt>${esc(m.same.specs.length)}</dt><dd>${esc(m.same.length)}</dd></div>
      <div><dt>${esc(m.same.specs.render)}</dt><dd>${esc(m.same.render.replace('{seconds}', String(RENDER_SECONDS)))}<small>${esc(m.same.renderNote.replace('{runs}', String(RENDER_RUNS)))}</small></dd></div>
    </dl>
  </section>

  <section class="calls">
    <div>
      <h2>${esc(m.code.title)}</h2>
      <ol class="steps">${m.code.steps.map((s) => `<li><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join('')}</ol>
      <p class="batch">${esc(m.code.batch)}</p>
    </div>
    <div class="sample">
      <div class="tabs" role="tablist">${Object.keys(snippets).map((name, i) => `<button type="button" role="tab" id="tab-${i}" aria-controls="panel-${i}" aria-selected="${i === 0}"${i ? ' tabindex="-1"' : ''}>${name}</button>`).join('')}<button type="button" class="copy" data-copied="${esc(m.code.copied)}">${esc(m.code.copy)}</button></div>
      ${Object.values(snippets).map((code, i) => `<pre role="tabpanel" id="panel-${i}" aria-labelledby="tab-${i}" tabindex="0"${i ? ' hidden' : ''}><code>${esc(code)}</code></pre>`).join('')}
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

  <section class="access" hidden>
    <h2>${esc(m.access.title)}</h2>
    <p class="lead">${esc(m.access.text)}</p>
    <a class="button" data-subject="${esc(m.access.subject)}">${esc(m.access.button)}</a>
  </section>
</main>
<footer>
  <p class="giant" aria-hidden="true">Vertikal</p>
  <div><p>${esc(m.footer)}</p><nav aria-label="${esc(m.nav.language)}">${languageLinks}</nav></div>
</footer>`;

  return page({
    lang: locale.tag, title: m.meta.title, description: m.meta.description, version, script: 'landing', styles: ['base', 'landing'],
    extra: `${alternates}
<link rel="alternate" hreflang="x-default" href="${publicUrl}/">
<link rel="canonical" href="${publicUrl}${locale.path}">
<meta property="og:title" content="${esc(m.meta.title)}">
<meta property="og:description" content="${esc(m.meta.description)}">
<meta property="og:image" content="${publicUrl}${media('vermilion')}-1.webp">`,
  }, body);
}
