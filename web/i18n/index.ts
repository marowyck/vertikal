import de from './de.ts';
import en, { type Messages } from './en.ts';
import es from './es.ts';
import fr from './fr.ts';
import it from './it.ts';
import ja from './ja.ts';
import ptBr from './pt-br.ts';
import panelDe from './panel/de.ts';
import panelEn, { type PanelMessages } from './panel/en.ts';
import panelEs from './panel/es.ts';
import panelFr from './panel/fr.ts';
import panelIt from './panel/it.ts';
import panelJa from './panel/ja.ts';
import panelPtBr from './panel/pt-br.ts';

import type { ShowcaseLanguage } from '../showcase.ts';

export type { Messages, PanelMessages };

export interface SiteLocale {
  tag: string;
  path: string;
  name: string;
  /** Language of the sample videos. */
  video: ShowcaseLanguage;
  messages: Messages;
  /** Texts of the pages behind the sign-in. */
  panel: PanelMessages;
}

export const locales: SiteLocale[] = [
  { tag: 'en', path: '/', name: 'English', video: 'en', messages: en, panel: panelEn },
  { tag: 'pt-BR', path: '/pt-br/', name: 'Português', video: 'pt-br', messages: ptBr, panel: panelPtBr },
  { tag: 'es', path: '/es/', name: 'Español', video: 'es', messages: es, panel: panelEs },
  { tag: 'fr', path: '/fr/', name: 'Français', video: 'en', messages: fr, panel: panelFr },
  { tag: 'de', path: '/de/', name: 'Deutsch', video: 'en', messages: de, panel: panelDe },
  { tag: 'it', path: '/it/', name: 'Italiano', video: 'en', messages: it, panel: panelIt },
  { tag: 'ja', path: '/ja/', name: '日本語', video: 'en', messages: ja, panel: panelJa },
];

function shape(value: unknown, path = ''): string[] {
  if (typeof value === 'string') return value.trim() ? [path] : [`${path} (empty)`];
  return Object.entries(value as object).flatMap(([key, child]) => shape(child, path ? `${path}.${key}` : key));
}

/** The build strips types without checking them, so missing or empty texts are also caught here. */
export function assertComplete(): void {
  const expected = shape([en, panelEn]).join('\n');
  for (const { tag, messages, panel } of locales) {
    if (shape([messages, panel]).join('\n') !== expected) throw new Error(`Translation "${tag}" does not have the same texts as English`);
  }
}
