import type { Locale } from '../../src/shared/localization.ts';

interface Labels {
  hiring: string;
  workModel: { onsite: string; hybrid: string; remote: string };
  salary: string;
  per: { hour: string; month: string; year: string };
  /** The no-break space keeps the word with the second figure. */
  range(min: string, max: string): string;
  requirements: string;
  benefits: string;
  applyBy(day: string): string;
}

export const LABELS: Record<Locale, Labels> = {
  'pt-BR': {
    hiring: 'Vaga aberta', workModel: { onsite: 'Presencial', hybrid: 'Híbrido', remote: 'Remoto' }, salary: 'Salário',
    per: { hour: 'por hora', month: 'por mês', year: 'por ano' }, range: (min, max) => `${min} a\u00A0${max}`,
    requirements: 'O que pedimos', benefits: 'O que oferecemos', applyBy: (day) => `Inscrições até ${day}`,
  },
  en: {
    hiring: 'We’re hiring', workModel: { onsite: 'On site', hybrid: 'Hybrid', remote: 'Remote' }, salary: 'Salary',
    per: { hour: 'per hour', month: 'per month', year: 'per year' }, range: (min, max) => `${min} to\u00A0${max}`,
    requirements: 'What you bring', benefits: 'What you get', applyBy: (day) => `Apply by ${day}`,
  },
  es: {
    hiring: 'Buscamos', workModel: { onsite: 'Presencial', hybrid: 'Híbrido', remote: 'Remoto' }, salary: 'Salario',
    per: { hour: 'por hora', month: 'al mes', year: 'al año' }, range: (min, max) => `${min} a\u00A0${max}`,
    requirements: 'Qué pedimos', benefits: 'Qué ofrecemos', applyBy: (day) => `Postula hasta el ${day}`,
  },
  fr: {
    hiring: 'On recrute', workModel: { onsite: 'Sur site', hybrid: 'Hybride', remote: 'À distance' }, salary: 'Salaire',
    per: { hour: 'par heure', month: 'par mois', year: 'par an' }, range: (min, max) => `${min} à\u00A0${max}`,
    requirements: 'Votre profil', benefits: 'Ce que nous offrons', applyBy: (day) => `Candidatures jusqu’au ${day}`,
  },
  de: {
    hiring: 'Wir stellen ein', workModel: { onsite: 'Vor Ort', hybrid: 'Hybrid', remote: 'Remote' }, salary: 'Gehalt',
    per: { hour: 'pro Stunde', month: 'pro Monat', year: 'pro Jahr' }, range: (min, max) => `${min} bis\u00A0${max}`,
    requirements: 'Das bringst du mit', benefits: 'Das bieten wir', applyBy: (day) => `Bewerben bis ${day}`,
  },
  it: {
    hiring: 'Stiamo assumendo', workModel: { onsite: 'In sede', hybrid: 'Ibrido', remote: 'Da remoto' }, salary: 'Stipendio',
    per: { hour: 'all’ora', month: 'al mese', year: 'all’anno' }, range: (min, max) => `${min} –\u00A0${max}`,
    requirements: 'Cosa cerchiamo', benefits: 'Cosa offriamo', applyBy: (day) => `Candidature fino al ${day}`,
  },
};
