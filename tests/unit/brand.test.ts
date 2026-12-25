import { expect, test } from 'vitest';
import { fillMissing } from '../../src/modules/brands/index.ts';
import { DEFAULT_TEMPLATES_DIR, loadTemplates } from '../../src/modules/catalog/index.ts';

const brand = {
  name: 'Brasa', logoUrl: 'https://example.com/logo.png', primaryColor: '#112233', contact: 'brasa.example', phone: '+55 11 99999-0000',
  locale: 'es', currency: 'EUR', musicUrl: 'https://example.com/a.mp3',
} as const;

test('fills in what is missing and never replaces what was sent', () => {
  expect(fillMissing({ a: 1, agent: { name: 'Ana' } }, { a: 2, b: 3, c: undefined, agent: { name: 'x', phone: 'y' } })).toEqual({ a: 1, b: 3, agent: { name: 'Ana', phone: 'y' } });
  expect(fillMissing({}, { agent: { phone: undefined } })).toEqual({});
  expect(fillMissing({ agent: 'text', zero: 0, none: null }, { agent: { name: 'x' }, zero: 1, none: 1 })).toEqual({ agent: 'text', zero: 0, none: null });
});

test('every template accepts a whole brand, in place of the fields it covers', async () => {
  const templates = (await loadTemplates(DEFAULT_TEMPLATES_DIR)).all();
  expect(templates.length).toBeGreaterThan(4);
  for (const template of templates) {
    const covered = template.brand!(brand, template.example as Record<string, unknown>);
    const bare = Object.fromEntries(Object.entries(template.example as object).filter(([name]) => !(name in covered)));
    expect(Object.keys(covered), template.id).toContain('primaryColor');
    const parsed = template.schema.safeParse(fillMissing(bare, covered));
    expect(parsed.error?.message, template.id).toBeUndefined();
    expect(parsed.data, template.id).toMatchObject({ primaryColor: '#112233', logoUrl: brand.logoUrl, musicUrl: brand.musicUrl });
    // A story without a last slide has no place for the contact.
    if (template.id === 'story') expect(template.schema.safeParse(fillMissing({ slides: [{ title: 'a' }, { title: 'b' }, { title: 'c' }] }, template.brand!(brand, {}))).success).toBe(true);
  }
});
