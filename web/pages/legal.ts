import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from '../docs/guide.ts';
import { type Rendered, renderMarkdown } from '../docs/markdown.ts';
import { insideOf } from './docs.ts';
import { footer } from './footer.ts';
import { iconSvg } from '../icons.ts';
import { docsPath, esc, legalPath, page } from './html.ts';

export const LEGAL_PAGES = ['terms', 'privacy', 'acceptable-use', 'data-processing'] as const;
/** Change it whenever a text in legal/ changes in meaning. */
export const LEGAL_UPDATED = '2026-12-25';

export const LEGAL_LOCALES = [
  {
    id: 'en', tag: 'en', name: 'English', home: '/',
    texts: {
      menu: 'Legal', docs: 'Docs', playground: 'Playground', language: 'Language', skip: 'Skip to content', onThisPage: 'On this page', updated: 'Last updated:',
      draft: 'Draft. The company that operates this service has not been identified yet, so this text is not in force.',
      placeholders: { name: '[company]', id: '[registration number]', address: '[address]', jurisdiction: '[city and country]', email: '[e-mail]', retention: '30' },
    },
  },
  {
    id: 'pt-br', tag: 'pt-BR', name: 'Português', home: '/pt-br/',
    texts: {
      menu: 'Jurídico', docs: 'Documentação', playground: 'Playground', language: 'Idioma', skip: 'Ir para o conteúdo', onThisPage: 'Nesta página', updated: 'Última atualização:',
      draft: 'Rascunho. A empresa que opera este serviço ainda não foi identificada, por isso este texto não está em vigor.',
      placeholders: { name: '[empresa]', id: '[CNPJ]', address: '[endereço]', jurisdiction: '[cidade e país]', email: '[e-mail]', retention: '30' },
    },
  },
] as const;
type LegalLocale = (typeof LEGAL_LOCALES)[number];

export interface LegalPage extends Rendered {
  slug: string;
  href: string;
}

export function legalPages(locale: LegalLocale): LegalPage[] {
  const hrefOf = (target: string) => (target.startsWith('/') ? target : `${legalPath(locale.tag)}${target}/`);
  const { placeholders } = locale.texts;
  return LEGAL_PAGES.map((slug) => {
    const source = readFileSync(join(ROOT, 'legal', locale.id, `${slug}.md`), 'utf8').replaceAll('\r\n', '\n');
    const rendered = renderMarkdown(source, { root: ROOT, copy: '', hrefOf });
    const fill = (text: string, wrap: (key: string, value: string) => string) => text.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
      if (!(key in placeholders)) throw new Error(`Unknown placeholder "${key}" in legal/${locale.id}/${slug}.md`);
      return wrap(key, placeholders[key as keyof typeof placeholders]);
    });
    return {
      ...rendered, slug, href: hrefOf(slug),
      // The browser puts the details of the operator here, from the settings of the server.
      html: fill(rendered.html, (key, value) => `<span data-legal="${key}">${esc(value)}</span>`),
      description: fill(rendered.description, () => 'Vertikal'),
    };
  });
}

export function legalPage(locale: LegalLocale, pages: LegalPage[], current: LegalPage, version: string, publicUrl: string): string {
  const t = locale.texts;
  const addressIn = (other: LegalLocale) => `${legalPath(other.tag)}${current.slug}/`;
  const languages = LEGAL_LOCALES.map((l) => ({ tag: l.tag, name: l.name, href: addressIn(l) }));
  const date = new Date(`${LEGAL_UPDATED}T00:00:00Z`).toLocaleDateString(locale.tag === 'en' ? 'en-GB' : locale.tag, { dateStyle: 'long', timeZone: 'UTC' });
  const body = `
<a class="skip" href="#main">${esc(t.skip)}</a>
<header class="bar">
  <a class="wordmark" href="${locale.home}">Vertikal</a>
  <nav>
    <a class="to-docs" href="${docsPath(locale.tag)}">${esc(t.docs)}</a>
    <a href="${locale.home}playground/">${esc(t.playground)}</a>
    <details class="languages"><summary aria-label="${esc(t.language)}: ${locale.name}">${locale.name}</summary><div>${languages.map((l) => `<a href="${l.href}" hreflang="${l.tag}" lang="${l.tag}"${l.tag === locale.tag ? ' aria-current="page"' : ''}>${l.name}</a>`).join('')}</div></details>
  </nav>
</header>
<div class="guide legal">
  <details class="menu" open><summary>${iconSvg('menu')}<span>${esc(current.title)}</span></summary><nav aria-label="${esc(t.menu)}"><h2>${esc(t.menu)}</h2><ul>${pages.map((p) => `<li><a href="${p.href}"${p === current ? ' aria-current="page"' : ''}>${esc(p.title)}</a>${p === current ? insideOf(p) : ''}</li>`).join('')}</ul></nav></details>
  <main id="main">
    <article>
      <p class="updated">${esc(t.updated)} <time datetime="${LEGAL_UPDATED}">${date}</time></p>
      <p class="unsigned" role="note">${esc(t.draft)}</p>
      ${current.html}
    </article>
  </main>
  <nav class="toc" aria-label="${esc(t.onThisPage)}"><h2>${esc(t.onThisPage)}</h2><ul>${current.headings.filter(({ level }) => level === 2).map(({ id, text }) => `<li><a href="#${id}">${esc(text)}</a></li>`).join('')}</ul></nav>
</div>${footer(locale.tag, languages)}`;
  return page({
    lang: locale.tag, title: `${current.title} | Vertikal`, description: current.description, version, script: 'legal', styles: ['base', 'docs'],
    extra: `${languages.map((l) => `<link rel="alternate" hreflang="${l.tag}" href="${publicUrl}${l.href}">`).join('\n')}
<link rel="canonical" href="${publicUrl}${addressIn(locale)}">`,
  }, body);
}
