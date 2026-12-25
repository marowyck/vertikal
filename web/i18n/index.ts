import de from './de.ts';
import en, { type Messages } from './en.ts';
import es from './es.ts';
import fr from './fr.ts';
import it from './it.ts';
import ja from './ja.ts';
import ptBr from './pt-br.ts';

import type { ShowcaseLanguage } from '../showcase.ts';

export type { Messages };

export interface SiteLocale {
  tag: string;
  path: string;
  name: string;
  /** Language of the sample videos. */
  video: ShowcaseLanguage;
  messages: Messages;
}

export const locales: SiteLocale[] = [
  { tag: 'en', path: '/', name: 'English', video: 'en', messages: en },
  { tag: 'pt-BR', path: '/pt-br/', name: 'Português', video: 'pt-br', messages: ptBr },
  { tag: 'es', path: '/es/', name: 'Español', video: 'es', messages: es },
  { tag: 'fr', path: '/fr/', name: 'Français', video: 'en', messages: fr },
  { tag: 'de', path: '/de/', name: 'Deutsch', video: 'en', messages: de },
  { tag: 'it', path: '/it/', name: 'Italiano', video: 'en', messages: it },
  { tag: 'ja', path: '/ja/', name: '日本語', video: 'en', messages: ja },
];

function shape(value: unknown, path = ''): string[] {
  if (typeof value === 'string') return value.trim() ? [path] : [`${path} (empty)`];
  return Object.entries(value as object).flatMap(([key, child]) => shape(child, path ? `${path}.${key}` : key));
}

/** The build strips types without checking them, so missing or empty texts are also caught here. */
export function assertComplete(): void {
  const expected = shape(en).join('\n');
  for (const { tag, messages } of locales) {
    if (shape(messages).join('\n') !== expected) throw new Error(`Translation "${tag}" does not have the same texts as English`);
  }
}
