import { locales } from '../i18n/index.ts';
import { docsPath, esc, legalPath } from './html.ts';

const YEAR = new Date().getFullYear();

/** The same on every page. `languages` leads to the current page in each language it has. */
export function footer(tag: string, languages: { tag: string; name: string; href: string }[]): string {
  const { path, panel, messages: { footer: m, nav } } = locales.find((l) => l.tag === tag)!;
  const docs = docsPath(tag);
  const legal = legalPath(tag);
  // The guide and the legal texts exist in two languages; elsewhere the link says where it leads.
  const foreign = tag === 'en' || tag === 'pt-BR' ? '' : ' hreflang="en"';
  const link = (href: string, text: string) => `<li><a href="${href}"${foreign}>${esc(text)}</a></li>`;
  const group = (title: string, links: string) => `<div><h2>${esc(title)}</h2><ul>${links}</ul></div>`;
  return `
<footer>
  <div class="map">
    <div class="about"><a class="wordmark" href="${path}">Vertikal</a><p>${esc(m.tagline)}</p><p class="contact" hidden><a data-contact>${esc(m.contact)}</a></p></div>
    <nav aria-label="Vertikal">
      ${group(m.product, `<li><a href="${path}playground/">${esc(nav.playground)}</a></li><li><a href="${path}enter/">${esc(panel.enter.title)}</a></li>${link(`${docs}templates/`, m.templates)}${link(`${docs}formats/`, m.formats)}${link(`${docs}batch/`, m.batch)}`)}
      ${group(m.developers, `${link(docs, m.guide)}<li><a href="/docs/api" hreflang="en">${esc(m.reference)}</a></li>${link(`${docs}javascript/`, m.library)}${link(`${docs}security/`, m.security)}`)}
      ${group(m.legal, `${link(`${legal}terms/`, m.terms)}${link(`${legal}privacy/`, m.privacy)}${link(`${legal}acceptable-use/`, m.acceptableUse)}${link(`${legal}data-processing/`, m.dataProcessing)}`)}
    </nav>
  </div>
  <div class="colophon">
    <p>© ${YEAR} <span data-legal="name">Vertikal</span>. ${esc(m.rights)}<br>${esc(m.samples)}</p>
    <nav aria-label="${esc(nav.language)}">${languages.map((l) => `<a href="${l.href}" hreflang="${l.tag}" lang="${l.tag}"${l.tag === tag ? ' aria-current="page"' : ''}>${l.name}</a>`).join('')}</nav>
  </div>
</footer>`;
}
