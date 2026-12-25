import type { PropertyData } from './schema.ts';

const english: Partial<PropertyData> = {
  title: 'Contemporary home with garden and open deck', neighborhood: 'Hyde Park', city: 'Austin',
  price: 1285000, currency: 'USD', locale: 'en', agent: { name: 'Helena Duarte', phone: '+1 512 555 0142' },
};

/**
 * What changes in example.json for each language of the playground. Labels drawn in the video
 * exist in Portuguese, English and Spanish, so the other languages use the English ones.
 */
export const examples: Record<string, Partial<PropertyData>> = {
  en: english,
  es: {
    title: 'Casa contemporánea con jardín y terraza', neighborhood: 'Pedralbes', city: 'Barcelona',
    price: 1450000, currency: 'EUR', locale: 'es', agent: { name: 'Helena Duarte', phone: '+34 600 555 142' },
  },
  fr: {
    title: 'Maison contemporaine avec jardin et terrasse', neighborhood: 'Montchat', city: 'Lyon',
    price: 1190000, currency: 'EUR', locale: 'en', agent: { name: 'Hélène Durand', phone: '01 99 00 01 42' },
  },
  de: {
    title: 'Modernes Haus mit Garten und großer Terrasse', neighborhood: 'Zehlendorf', city: 'Berlin',
    price: 1650000, currency: 'EUR', locale: 'en', agent: { name: 'Helena Brandt', phone: '030 23125 142' },
  },
  it: {
    title: 'Casa contemporanea con giardino e terrazza', neighborhood: 'Città Studi', city: 'Milano',
    price: 1380000, currency: 'EUR', locale: 'en', agent: { name: 'Elena Conti', phone: '+39 02 5550 142' },
  },
  // The bundled fonts have no Japanese characters yet, so a Japanese example would be refused.
  ja: english,
};
