import type { Locale } from '../../src/shared/localization.ts';

export const LABELS: Record<Locale, { from: string; until(day: string): string }> = {
  'pt-BR': { from: 'De', until: (day) => `Válido até ${day}` },
  en: { from: 'Was', until: (day) => `Valid until ${day}` },
  es: { from: 'Antes', until: (day) => `Válido hasta el ${day}` },
  fr: { from: 'Avant', until: (day) => `Valable jusqu’au ${day}` },
  de: { from: 'Statt', until: (day) => `Gültig bis ${day}` },
  it: { from: 'Prima', until: (day) => `Valido fino al ${day}` },
};
