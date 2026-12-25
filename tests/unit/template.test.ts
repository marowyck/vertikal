import { createCanvas } from '@napi-rs/canvas';
import * as fontkit from 'fontkit';
import { describe, expect, test } from 'vitest';
import { contrast, fitText, parseHex, readableOn } from '../../src/modules/rendering/kit/index.ts';
import example from '../../templates/property-spotlight/example.json' with { type: 'json' };
import { formatArea, formatPrice } from '../../templates/property-spotlight/format.ts';
import { pickCover } from '../../templates/property-spotlight/scenes/stage.ts';
import { schema } from '../../templates/property-spotlight/schema.ts';
import { locales } from '../../web/i18n/index.ts';
import { loadTemplates, TemplateRegistry } from '../../src/modules/catalog/index.ts';
import { templateFields } from '../../src/modules/videos/index.ts';

test('formats prices and areas', () => {
  expect(formatPrice(450000, 'BRL', 'pt-BR')).toBe('R$ 450.000');
  expect(formatPrice(1250000, 'BRL', 'pt-BR')).toBe('R$ 1.250.000');
  expect(formatPrice(900, 'BRL', 'pt-BR')).toBe('R$ 900');
  expect(formatPrice(785000, 'USD', 'en')).toBe('$785,000');
  expect(formatArea(28.5, 'pt-BR')).toBe('28,5 m²');
  expect(formatArea(1234567.8, 'en')).toBe('1,234,567.8 m²');
});

describe('schema', () => {
  const errorsOf = (change: object) => schema.safeParse({ ...example, ...change }).error?.issues.map((issue) => issue.path.join('.'));
  const url = 'https://example.com/a.jpg';

  test('accepts the example and fills the defaults', () => {
    const { locale, currency, ...input } = example;
    expect(schema.parse(input)).toMatchObject({ locale: 'pt-BR', currency: 'BRL' });
  });
  test.each([
    ['title', { title: '' }], ['title', { title: '   ' }], ['title', { title: 'a'.repeat(91) }], ['title', { title: 'Casa 🏠' }], ['title', { title: '家' }],
    ['price', { price: '450000' }], ['price', { price: 0 }], ['price', { price: 10.5 }],
    ['photos', { photos: [url, url] }], ['photos', { photos: Array(7).fill(url) }], ['photos.1', { photos: [url, 'ftp://x/a.jpg', url] }],
    ['primaryColor', { primaryColor: 'red' }], ['coverPhotoIndex', { photos: [url, url, url], coverPhotoIndex: 3 }],
    ['agent.phone', { agent: { name: 'Ana', phone: 'call me' } }], ['', { surprise: 1 }], ['bedrooms', { bedrooms: -1 }],
  ])('refuses a bad %s', (path, change) => expect(errorsOf(change)).toEqual([path]));

  test('normalizes spaces and decomposed accents', () => {
    expect(schema.parse({ ...example, title: '  São\n Paulo ' }).title).toBe('São Paulo');
  });
});

test('every accepted character exists in the bundled fonts', () => {
  const fonts = ['BricolageGrotesque-Bold', 'Figtree-Bold', 'Figtree-Medium'].map((name) => fontkit.openSync(`assets/fonts/${name}.ttf`) as fontkit.Font);
  const missing: string[] = [];
  for (let code = 0x20; code < 0x2200; code++) {
    const character = String.fromCodePoint(code).normalize('NFC');
    if (!schema.safeParse({ ...example, title: `a${character}a` }).success || /\s/.test(character)) continue;
    if (!fonts.every((font) => font.hasGlyphForCodePoint(character.codePointAt(0)!))) missing.push(`${character} U+${code.toString(16)}`);
  }
  expect(missing).toEqual([]);
});

test('fitted text never leaves its box', () => {
  const ctx = createCanvas(10, 10).getContext('2d');
  for (const text of ['Casa', 'Uma casa muito bonita perto da praia com quatro quartos', 'W'.repeat(90), `a ${'Ç'.repeat(60)} b`]) {
    const fitted = fitText(ctx, text, { font: '{size}px sans-serif', maxWidth: 840, maxLines: 5, maxSize: 124, minSize: 72 });
    expect(fitted.lines.length).toBeLessThanOrEqual(5);
    expect(fitted.width).toBeLessThanOrEqual(840);
    expect(fitted.lines.join('').replaceAll(' ', '')).toBe(text.replaceAll(' ', ''));
  }
});

test('text on the client colour is always readable', () => {
  for (const color of ['#000000', '#FFFFFF', '#FFE14D', '#D9482B', '#808080', '#00FF00', '#1D4ED8']) {
    const background = parseHex(color);
    expect(contrast(background, readableOn(background, [12, 12, 13]))).toBeGreaterThanOrEqual(3.9);
  }
});

test('the cover is the photo that survives a vertical crop best', () => {
  expect(pickCover([{ width: 4000, height: 1000 }, { width: 1200, height: 2000 }, { width: 1800, height: 1200 }])).toBe(1);
  expect(pickCover([{ width: 1800, height: 1200 }, { width: 1800, height: 1200 }])).toBe(0);
});

test('every language of the site has its own example, and a bad one stops the start', async () => {
  const template = (await loadTemplates()).find('property-spotlight')!;
  expect(Object.keys(template.examples!).sort()).toEqual(locales.map((l) => l.tag).filter((tag) => tag !== 'pt-BR').sort());
  expect(() => new TemplateRegistry([{ ...template, examples: { ja: { title: '家' } } }])).toThrow(/ja example/);
});

test('a translated template names every field, in every language it offers', async () => {
  type Node = { type?: string; description?: string; properties?: Record<string, Node> };
  const walk = (node: Node, path = ''): [string, boolean][] =>
    Object.entries(node.properties ?? {}).flatMap(([key, child]) => {
      const name = path ? `${path}.${key}` : key;
      return [[name, child.description !== undefined] as [string, boolean], ...walk(child, name)];
    });
  for (const template of (await loadTemplates()).all()) {
    const expected = Object.fromEntries(walk(templateFields(template)));
    for (const [language, { fields }] of Object.entries(template.translations ?? {})) {
      const actual = Object.fromEntries(Object.entries(fields).map(([path, { note }]) => [path, note !== undefined]));
      expect(actual, `${template.id} in ${language}`).toEqual(expected);
    }
  }
});
