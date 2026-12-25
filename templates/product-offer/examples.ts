import type { OfferData } from './schema.ts';

/** What changes in example.json for each language of the playground. */
export const examples: Record<string, Partial<OfferData>> = {
  en: {
    productName: 'Double smash with fries',
    price: 12.5,
    originalPrice: 17,
    priceNote: 'Drink included',
    headline: 'This weekend only',
    benefits: ['Two 90 g patties, smashed to order', 'Brioche buns baked every day', 'At your door in 40 minutes'],
    callToAction: 'Order now',
    contact: '+1 512 555 0188',
    locale: 'en',
    currency: 'USD',
  },
  es: {
    productName: 'Doble smash con patatas',
    price: 11.9,
    originalPrice: 15.9,
    priceNote: 'Bebida incluida',
    headline: 'Solo este fin de semana',
    benefits: ['Dos smash de 90 g hechos al momento', 'Pan brioche horneado cada día', 'En tu casa en 40 minutos'],
    callToAction: 'Pide por WhatsApp',
    contact: '+34 600 555 188',
    locale: 'es',
    currency: 'EUR',
  },
  fr: {
    productName: 'Double smash et frites',
    price: 12.9,
    originalPrice: 16.9,
    priceNote: 'Boisson comprise',
    headline: 'Ce week-end seulement',
    benefits: ['Deux steaks de 90 g, saisis minute', 'Pain brioché cuit chaque jour', 'Chez vous en 40 minutes'],
    callToAction: 'Commandez en ligne',
    contact: 'brasa.example',
    locale: 'fr',
    currency: 'EUR',
  },
  de: {
    productName: 'Doppel-Smash mit Pommes',
    price: 12.9,
    originalPrice: 16.9,
    priceNote: 'Getränk inklusive',
    headline: 'Nur dieses Wochenende',
    benefits: ['Zwei Patties à 90 g, frisch gesmasht', 'Brioche, jeden Tag gebacken', 'In 40 Minuten bei dir'],
    callToAction: 'Jetzt bestellen',
    contact: 'brasa.example',
    locale: 'de',
    currency: 'EUR',
  },
  it: {
    productName: 'Doppio smash con patatine',
    price: 11.9,
    originalPrice: 15.9,
    priceNote: 'Bibita inclusa',
    headline: 'Solo questo weekend',
    benefits: ['Due smash da 90 g fatti al momento', 'Pane brioche sfornato ogni giorno', 'A casa tua in 40 minuti'],
    callToAction: 'Ordina ora',
    contact: 'brasa.example',
    locale: 'it',
    currency: 'EUR',
  },
};

// The bundled fonts have no Japanese characters yet, so a Japanese example would be refused.
examples.ja = examples.en!;
