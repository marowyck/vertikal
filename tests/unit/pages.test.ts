import { expect, test } from 'vitest';
import { languageOf } from '../../src/entrypoints/pages.ts';
import { matchPath } from '../../web/client/panel/match-path.ts';

test('a panel opens in the language the person chose, or in that of the browser', () => {
  expect(languageOf({ cookie: 'vertikal=x; language=de', 'accept-language': 'pt-BR' })).toBe('de');
  expect(languageOf({ cookie: 'language=../../etc', 'accept-language': 'xx, pt-PT;q=0.9, en;q=0.8' })).toBe('pt-BR');
  expect(languageOf({ 'accept-language': 'ja' })).toBe('ja');
  expect(languageOf({ 'accept-language': 'zh' })).toBe('en');
  expect(languageOf({})).toBe('en');
});

test('an address leads to one view, with the values in it', () => {
  expect(matchPath('clients/:id', 'clients/42')).toEqual({ id: '42' });
  expect(matchPath('videos/new', 'videos/new')).toEqual({});
  expect(matchPath('videos', 'videos/new')).toBeUndefined();
  expect(matchPath('clients/:id', 'clients/')).toBeUndefined();
});
