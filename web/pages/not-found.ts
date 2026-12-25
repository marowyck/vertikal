import type { SiteLocale } from '../i18n/index.ts';
import { esc, page } from './html.ts';

export const notFoundPage = ({ tag, path, messages: { notFound: m, nav } }: SiteLocale, version: string) => page({
  lang: tag, title: `${m.title} | Vertikal`, description: m.text, version, styles: ['base', 'panel'], extra: '<meta name="robots" content="noindex">', light: 'product-offer',
}, `
<a class="skip" href="#main">${esc(nav.skip)}</a>
<header class="bar"><a class="wordmark" href="${path}">Vertikal</a></header>
<main class="enter" id="main"><div class="box"><h1>${esc(m.title)}</h1><p>${esc(m.text)}</p><a class="button" href="${path}">${esc(m.home)}</a></div></main>`);
