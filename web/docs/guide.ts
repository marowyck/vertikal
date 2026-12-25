import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TemplateDefinition } from '../../src/modules/catalog/index.ts';
import { type Rendered, renderMarkdown } from './markdown.ts';
import { overviewPage } from './overview-page.ts';
import { templateIndex, templatePage } from './template-page.ts';
import { DOCS_LOCALES, type DocsLocale, docsTexts } from './texts.ts';

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));

/** Order of the menu. Every page is a file in docs/<language>/ with the same name in each language. The overview comes from them. */
export const NAVIGATION = {
  start: ['quickstart', 'panel', 'keys'],
  guides: ['formats', 'preview', 'batch', 'webhooks', 'manage', 'media', 'idempotency', 'errors', 'limits', 'javascript'],
  templates: [],
  operate: ['install', 'configuration', 'clients', 'production', 'security', 'new-template'],
} as const;
export type GroupId = keyof typeof NAVIGATION;

export interface GuidePage extends Rendered {
  slug: string;
  href: string;
  /** Name in the menu, when it is not the title. */
  label?: string;
  /** Template whose colour lights the page. */
  light?: string;
}

export interface Guide {
  locale: DocsLocale;
  groups: { id: GroupId; pages: GuidePage[] }[];
  pages: GuidePage[];
}

export function hrefOf(locale: DocsLocale, page: string): string {
  const [slug = '', anchor] = page.split('#');
  if (slug === 'api') return '/docs/api';
  return `${locale.path}${slug === 'index' ? '' : `${slug}/`}${anchor ? `#${anchor}` : ''}`;
}

export const markdownFiles = (locale: DocsLocale) =>
  readdirSync(join(ROOT, 'docs', locale.id)).filter((name) => name.endsWith('.md')).map((name) => name.slice(0, -3)).sort();

export function buildGuide(locale: DocsLocale, templates: readonly TemplateDefinition[]): Guide {
  const texts = docsTexts[locale.id];
  const stillsOf = (id: string, ratio: string) => {
    const file = (n: number) => `/assets/docs/${locale.id}/${id}-${ratio.replace(':', '')}-${n}.webp`;
    const found = [];
    for (let n = 1; existsSync(join(ROOT, 'web', file(n))); n++) found.push(file(n));
    return found;
  };
  const written = (slug: string): GuidePage => ({
    slug, href: hrefOf(locale, slug),
    ...renderMarkdown(readFileSync(join(ROOT, 'docs', locale.id, `${slug}.md`), 'utf8').replaceAll('\r\n', '\n'), {
      root: ROOT, copy: texts.copy, hrefOf: (page) => hrefOf(locale, page),
    }),
  });
  const groups: Guide['groups'] = (Object.keys(NAVIGATION) as GroupId[]).map((id) => ({
    id,
    pages: id !== 'templates' ? NAVIGATION[id].map(written) : [
      { slug: 'templates', href: hrefOf(locale, 'templates'), ...templateIndex(templates, locale, texts, (template) => stillsOf(template, '9:16')[0]) },
      ...templates.map((template) => ({
        slug: `templates/${template.id}`, light: template.id, href: hrefOf(locale, `templates/${template.id}`),
        ...templatePage(template, locale, texts, (ratio) => stillsOf(template.id, ratio), `/assets/media/${locale.id}-${template.id}`),
      })),
    ],
  }));
  groups[0]!.pages.unshift({ slug: 'index', href: locale.path, label: texts.home.menu, ...overviewPage(groups, templates, locale, texts, (id) => stillsOf(id, '9:16')[0]) });
  return { locale, groups, pages: groups.flatMap(({ pages }) => pages) };
}

export const buildGuides = (templates: readonly TemplateDefinition[]) => DOCS_LOCALES.map((locale) => buildGuide(locale, templates));
