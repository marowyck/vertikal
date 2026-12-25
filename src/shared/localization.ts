/**
 * Prices, dates and numbers drawn in videos. Written by hand instead of with Intl,
 * so the output never changes with the ICU version of the machine.
 */
export const LOCALES = ['pt-BR', 'en', 'es', 'fr', 'de', 'it'] as const;
export type Locale = (typeof LOCALES)[number];
export const CURRENCIES = ['BRL', 'USD', 'EUR', 'GBP', 'MXN', 'ARS', 'CLP', 'COP'] as const;
export type Currency = (typeof CURRENCIES)[number];

const SYMBOLS: Record<Currency, string> = {
  BRL: 'R$', USD: 'US$', EUR: '€', GBP: '£', MXN: 'MX$', ARS: 'AR$', CLP: 'CL$', COP: 'CO$',
};
const THOUSANDS: Record<Locale, string> = { 'pt-BR': '.', en: ',', es: '.', fr: '\u00A0', de: '.', it: '.' };
const symbolLast = (locale: Locale) => locale === 'fr' || locale === 'de';

export const decimalSeparator = (locale: Locale) => (locale === 'en' ? '.' : ',');
export const groupThousands = (value: number, locale: Locale) =>
  String(value).replace(/\B(?=(\d{3})+(?!\d))/g, THOUSANDS[locale]);

export interface PriceParts {
  before: string;
  whole: string;
  /** Two digits, or empty for a round amount. */
  cents: string;
  after: string;
}

export function priceParts(price: number, currency: Currency, locale: Locale): PriceParts {
  const total = Math.round(price * 100);
  const cents = total % 100;
  const symbol = currency === 'USD' && locale === 'en' ? '$' : SYMBOLS[currency];
  return {
    before: symbolLast(locale) ? '' : symbol,
    whole: groupThousands(Math.floor(total / 100), locale),
    cents: cents ? String(cents).padStart(2, '0') : '',
    after: symbolLast(locale) ? symbol : '',
  };
}

export function formatPrice(price: number, currency: Currency, locale: Locale): string {
  const { before, whole, cents, after } = priceParts(price, currency, locale);
  const amount = cents ? `${whole}${decimalSeparator(locale)}${cents}` : whole;
  if (after) return `${amount} ${after}`;
  return locale === 'en' ? `${before}${amount}` : `${before} ${amount}`;
}

const list = (names: string) => names.split(' ');
const MONTHS: Record<Locale, string[]> = {
  'pt-BR': list('janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'),
  en: list('January February March April May June July August September October November December'),
  es: list('enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'),
  fr: list('janvier février mars avril mai juin juillet août septembre octobre novembre décembre'),
  de: list('Januar Februar März April Mai Juni Juli August September Oktober November Dezember'),
  it: list('gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre'),
};
const WEEKDAYS: Record<Locale, string[]> = {
  'pt-BR': list('domingo segunda-feira terça-feira quarta-feira quinta-feira sexta-feira sábado'),
  en: list('Sunday Monday Tuesday Wednesday Thursday Friday Saturday'),
  es: list('domingo lunes martes miércoles jueves viernes sábado'),
  fr: list('dimanche lundi mardi mercredi jeudi vendredi samedi'),
  de: list('Sonntag Montag Dienstag Mittwoch Donnerstag Freitag Samstag'),
  it: list('domenica lunedì martedì mercoledì giovedì venerdì sabato'),
};

export interface CalendarDate {
  day: number;
  /** 1 to 12. */
  month: number;
  monthName: string;
  weekday: string;
}

/** `date` is YYYY-MM-DD. No time zone is involved: the day written is the day drawn. */
export function readDate(date: string, locale: Locale): CalendarDate {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return { day, month, monthName: MONTHS[locale][month - 1]!, weekday: WEEKDAYS[locale][weekday]! };
}

/** Day and month in full: "14 de março", "March 14", "14. März". */
export function formatDay(date: string, locale: Locale): string {
  const { day, monthName } = readDate(date, locale);
  if (locale === 'en') return `${monthName} ${day}`;
  if (locale === 'de') return `${day}. ${monthName}`;
  if (locale === 'fr' && day === 1) return `1er ${monthName}`;
  return locale === 'pt-BR' || locale === 'es' ? `${day} de ${monthName}` : `${day} ${monthName}`;
}

/** One day or a range, without repeating the month: "12–14 de março", "March 12–14". */
export function formatDays(first: string, last: string | undefined, locale: Locale): string {
  if (!last) return formatDay(first, locale);
  const [from, to] = [readDate(first, locale), readDate(last, locale)];
  if (from.month !== to.month || first.slice(0, 4) !== last.slice(0, 4)) return `${formatDay(first, locale)} – ${formatDay(last, locale)}`;
  if (locale === 'en') return `${from.monthName} ${from.day}–${to.day}`;
  return `${from.day}${locale === 'de' ? '.' : ''}–${formatDay(last, locale)}`;
}
