import type { Guide, GuidePage } from '../docs/guide.ts';
import { DOCS_LOCALES, docsTexts } from '../docs/texts.ts';
import { footer } from './footer.ts';
import { esc, page } from './html.ts';

export function docsPage(guide: Guide, current: GuidePage, version: string, publicUrl: string): string {
  const { locale, groups, pages } = guide;
  const t = docsTexts[locale.id];
  const addressIn = (other: (typeof DOCS_LOCALES)[number]) => `${other.path}${current.slug === 'index' ? '' : `${current.slug}/`}`;
  const position = pages.indexOf(current);
  const [previous, next] = [pages[position - 1], pages[position + 1]];
  const menu = groups.map(({ id, pages: members }) => `<h2>${esc(t.groups[id])}</h2><ul>${members.map((p) =>
    `<li><a href="${p.href}"${p === current ? ' aria-current="page"' : ''}>${esc(p.title)}</a></li>`).join('')}</ul>`).join('')
    + `<ul><li><a href="/docs/api">${esc(t.reference)}</a></li></ul>`;
  const languages = DOCS_LOCALES.map((l) => `<a href="${addressIn(l)}" hreflang="${l.tag}" lang="${l.tag}"${l === locale ? ' aria-current="page"' : ''}>${l.name}</a>`).join('');
  const headings = current.headings.filter(({ level }) => level === 2);

  const body = `
<a class="skip" href="#main">${esc(t.skip)}</a>
<header class="bar">
  <a class="wordmark" href="${locale.home}">Vertikal</a>
  <div class="search" role="search">
    <input type="search" placeholder="${esc(t.search)}" aria-label="${esc(t.search)}" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="results" data-index="${locale.path}search.json?v=${version}">
    <kbd aria-hidden="true">/</kbd>
    <div id="results" role="listbox" aria-label="${esc(t.results)}" data-empty="${esc(t.noResults)}" hidden></div>
  </div>
  <nav>
    <a href="${locale.home}playground/">${esc(t.playground)}</a>
    <details class="languages"><summary aria-label="${esc(t.language)}: ${locale.name}">${locale.name}</summary><div>${languages}</div></details>
  </nav>
</header>
<div class="guide">
  <details class="menu" open><summary>${esc(t.menu)}</summary><nav aria-label="${esc(t.menu)}">${menu}</nav></details>
  <main id="main" data-copied="${esc(t.copied)}">
    <article>${current.html}</article>
    <nav class="around">${previous ? `<a href="${previous.href}" rel="prev"><small>${esc(t.previous)}</small>${esc(previous.title)}</a>` : '<span></span>'}${next ? `<a href="${next.href}" rel="next"><small>${esc(t.next)}</small>${esc(next.title)}</a>` : ''}</nav>
  </main>
  ${headings.length > 1 ? `<nav class="toc" aria-label="${esc(t.onThisPage)}"><h2>${esc(t.onThisPage)}</h2><ul>${headings.map(({ id, text }) => `<li><a href="#${id}">${esc(text)}</a></li>`).join('')}</ul></nav>` : ''}
</div>${footer(locale.tag, DOCS_LOCALES.map((l) => ({ tag: l.tag, name: l.name, href: addressIn(l) })))}`;
  return page({
    lang: locale.tag, title: `${current.title} · ${t.site}`, description: current.description, version, script: 'docs', styles: ['base', 'docs'],
    extra: `${DOCS_LOCALES.map((l) => `<link rel="alternate" hreflang="${l.tag}" href="${publicUrl}${addressIn(l)}">`).join('\n')}
<link rel="canonical" href="${publicUrl}${addressIn(locale)}">`,
  }, body);
}

/** What the search downloads the first time it is used. */
export const searchIndex = ({ pages }: Guide): string => JSON.stringify(pages.flatMap((p) =>
  p.sections.map(({ id, heading, text }) => ({ page: p.title, heading, href: p.href + (id ? `#${id}` : ''), text: text.replace(/\s+/g, ' ').trim() }))));
