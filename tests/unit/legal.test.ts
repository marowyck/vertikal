import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { loadTemplates } from '../../src/modules/catalog/index.ts';
import { legalIdentity, loadConfig } from '../../src/shared/config.ts';
import { buildGuides } from '../../web/docs/guide.ts';
import { locales } from '../../web/i18n/index.ts';
import { footer } from '../../web/pages/footer.ts';
import { LEGAL_LOCALES, LEGAL_PAGES, legalPages } from '../../web/pages/legal.ts';

const addresses = new Set([
  '/docs/api',
  ...locales.flatMap(({ path }) => [path, `${path}playground/`, `${path}enter/`]),
  ...buildGuides((await loadTemplates()).all()).flatMap(({ pages }) => pages.map(({ href }) => href)),
  ...LEGAL_LOCALES.flatMap((locale) => legalPages(locale).map(({ href }) => href)),
]);

describe('the legal pages', () => {
  test('say the same in every language', () => {
    const shape = (language: string, page: string) =>
      [...readFileSync(`legal/${language}/${page}.md`, 'utf8').matchAll(/^(#+ |- |\| )|\{\{\w+\}\}|\]\([^)]+\)/gm)].map(([mark]) => mark.replace('/pt-br', ''));
    for (const { id } of LEGAL_LOCALES) {
      expect(readdirSync(`legal/${id}`).sort()).toEqual(LEGAL_PAGES.map((page) => `${page}.md`).sort());
      for (const page of LEGAL_PAGES) expect(shape(id, page), `${id}/${page}`).toEqual(shape('en', page));
    }
  });

  test('leave no placeholder without a place', () => {
    for (const { html, description } of LEGAL_LOCALES.flatMap(legalPages)) expect(html + description).not.toMatch(/\{\{|\}\}/);
  });
});

test('the links of the legal pages and of the footer lead somewhere', () => {
  const pages = [
    ...LEGAL_LOCALES.flatMap(legalPages).map(({ html }) => html),
    ...locales.map(({ tag }) => footer(tag, locales.map((l) => ({ tag: l.tag, name: l.name, href: l.path })))),
  ];
  for (const html of pages) {
    for (const [, href] of html.matchAll(/href="(\/[^"#]*)"/g)) expect(addresses, href).toContain(href);
  }
});

test('the operator is only named when every detail is known', () => {
  const env = {
    DATABASE_URL: 'x', REDIS_URL: 'x', ENCRYPTION_KEY: Buffer.alloc(32).toString('base64'), S3_ENDPOINT: 'http://s3', S3_BUCKET: 'bucket',
    S3_ACCESS_KEY_ID: 'x', S3_SECRET_ACCESS_KEY: 'x', CONTACT_EMAIL: 'legal@acme.example',
    LEGAL_NAME: 'Acme', LEGAL_ID: '1', LEGAL_ADDRESS: 'Street 1', LEGAL_JURISDICTION: 'Lisbon, Portugal',
  };
  expect(legalIdentity(loadConfig(env))).toMatchObject({ name: 'Acme', email: 'legal@acme.example', retention: 30 });
  expect(legalIdentity(loadConfig({ ...env, LEGAL_ID: '' }))).toBeNull();
  expect(legalIdentity(loadConfig({ ...env, VIDEO_RETENTION_DAYS: '0' }))).toBeNull();
});
