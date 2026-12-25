/** What the site shows. scripts/make-showcase.ts asks the API for these, and the pages quote the same data. */
export const SHOWCASE_LANGUAGES = ['en', 'pt-br', 'es'] as const;
export type ShowcaseLanguage = (typeof SHOWCASE_LANGUAGES)[number];
export const TAGS: Record<ShowcaseLanguage, string> = { en: 'en', 'pt-br': 'pt-BR', es: 'es' };

/** Order on the site, and the scene whose picture stands for the video. */
export const SHOWCASE = [
  { id: 'product-offer', cover: 0 },
  { id: 'property-spotlight', cover: 0 },
  { id: 'event-invite', cover: 1 },
  { id: 'job-opening', cover: 0 },
  { id: 'story', cover: 0 },
] as const;
export type ShowcaseId = (typeof SHOWCASE)[number]['id'];
/** The one shown in the three formats and in the batch. */
export const OFFER = 'product-offer';

const photo = (id: string) => `https://images.unsplash.com/photo-${id}?w=1800&q=80&fm=jpg`;
const PHOTOS = ['1513104890138-7c749659a591', '1565299585323-38d6b0865b47', '1567620905732-2d1ec7ab7445', '1512621776951-a57141f2eefd', '1551024601-bec78aea704b', '1563805042-7684c019e1cb'];

interface Row {
  name: string;
  price: number;
  before?: number;
}
export const MENU: Record<ShowcaseLanguage, { currency: string; callToAction: string; contact: string; rows: Row[] }> = {
  en: {
    currency: 'USD', callToAction: 'Order now', contact: 'brasa.example',
    rows: [
      { name: 'Wood-fired pizza', price: 14.5 }, { name: 'Chickpea tacos', price: 9.9, before: 12 }, { name: 'Honey pancakes', price: 8 },
      { name: 'Garden bowl', price: 11.2, before: 14 }, { name: 'Trio of donuts', price: 6.5 }, { name: 'Cookie sundae', price: 7.9 },
    ],
  },
  'pt-br': {
    currency: 'BRL', callToAction: 'Peça agora', contact: 'brasa.example',
    rows: [
      { name: 'Pizza no forno a lenha', price: 59.9 }, { name: 'Tacos de grão-de-bico', price: 32.9, before: 39.9 }, { name: 'Panquecas com mel', price: 26 },
      { name: 'Salada da horta', price: 34.9, before: 42 }, { name: 'Trio de donuts', price: 21.5 }, { name: 'Taça de cookies', price: 24.9 },
    ],
  },
  es: {
    currency: 'EUR', callToAction: 'Pide ahora', contact: 'brasa.example',
    rows: [
      { name: 'Pizza al horno de leña', price: 13.5 }, { name: 'Tacos de garbanzos', price: 9.9, before: 12 }, { name: 'Tortitas con miel', price: 7.5 },
      { name: 'Ensalada de la huerta', price: 10.9, before: 13 }, { name: 'Trío de donuts', price: 6 }, { name: 'Copa de galletas', price: 6.9 },
    ],
  },
};

export const menuRequests = (language: ShowcaseLanguage) => {
  const { rows, ...common } = MENU[language];
  return rows.map(({ name, price, before }, i) => ({
    template: OFFER,
    data: {
      productName: name, price, ...(before ? { originalPrice: before } : {}), photos: [photo(PHOTOS[i]!)], ...common,
      primaryColor: '#F2A413', locale: TAGS[language],
    },
  }));
};

/** Written by scripts/make-showcase.ts: length of each video and where its scenes start, in seconds. */
export type Timelines = Record<ShowcaseId, Record<ShowcaseLanguage, { seconds: number; scenes: { id: string; start: number }[] }>>;
