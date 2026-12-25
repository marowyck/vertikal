import { decimalSeparator, groupThousands, type Locale } from '../../src/shared/localization.ts';

export function formatArea(area: number, locale: Locale): string {
  const [whole, decimals] = String(Math.round(area * 10) / 10).split('.');
  return `${groupThousands(Number(whole), locale)}${decimals ? decimalSeparator(locale) + decimals : ''} m²`;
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
  fr: {
    bedrooms: ['chambre', 'chambres'], bathrooms: ['salle de bains', 'salles de bains'], parkingSpots: ['parking', 'parkings'],
    area: 'de surface', price: 'Prix de vente', contact: 'Réservez votre visite avec',
  },
  de: {
    bedrooms: ['Schlafzimmer', 'Schlafzimmer'], bathrooms: ['Badezimmer', 'Badezimmer'], parkingSpots: ['Stellplatz', 'Stellplätze'],
    area: 'Fläche', price: 'Kaufpreis', contact: 'Besichtigung mit',
  },
  it: {
    bedrooms: ['camera', 'camere'], bathrooms: ['bagno', 'bagni'], parkingSpots: ['posto auto', 'posti auto'],
    area: 'di superficie', price: 'Prezzo', contact: 'Prenota una visita con',
  },
} as const satisfies Record<Locale, unknown>;
