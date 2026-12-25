import type { PropertyData } from './schema.ts';

type Locale = PropertyData['locale'];

const SYMBOLS: Record<PropertyData['currency'], string> = {
  BRL: 'R$', USD: 'US$', EUR: '€', GBP: '£', MXN: 'MX$', ARS: 'AR$', CLP: 'CL$', COP: 'CO$',
};

/** Written by hand instead of with Intl so the output never changes with the ICU version. */
function group(value: number, locale: Locale): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, locale === 'en' ? ',' : '.');
}

export function formatPrice(price: number, currency: PropertyData['currency'], locale: Locale): string {
  const symbol = currency === 'USD' && locale === 'en' ? '$' : SYMBOLS[currency];
  const amount = group(price, locale);
  return locale === 'en' ? `${symbol}${amount}` : `${symbol} ${amount}`;
}

export function formatArea(area: number, locale: Locale): string {
  const [whole, decimals] = String(Math.round(area * 10) / 10).split('.');
  const separator = locale === 'en' ? '.' : ',';
  return `${group(Number(whole), locale)}${decimals ? separator + decimals : ''} m²`;
}

export const LABELS = {
  'pt-BR': {
    bedrooms: ['quarto', 'quartos'], bathrooms: ['banheiro', 'banheiros'], parkingSpots: ['vaga', 'vagas'],
    area: 'de área', price: 'Valor do imóvel', contact: 'Agende sua visita com',
  },
  en: {
    bedrooms: ['bedroom', 'bedrooms'], bathrooms: ['bathroom', 'bathrooms'], parkingSpots: ['parking spot', 'parking spots'],
    area: 'of space', price: 'Asking price', contact: 'Book a visit with',
  },
  es: {
    bedrooms: ['dormitorio', 'dormitorios'], bathrooms: ['baño', 'baños'], parkingSpots: ['cochera', 'cocheras'],
    area: 'de superficie', price: 'Precio', contact: 'Agenda tu visita con',
  },
} as const satisfies Record<Locale, unknown>;
