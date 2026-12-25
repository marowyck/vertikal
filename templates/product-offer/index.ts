import { defineTemplate, FORMATS } from '../../src/modules/catalog/index.ts';
import example from './example.json' with { type: 'json' };
import { examples } from './examples.ts';
import { type OfferData, schema } from './schema.ts';
import { translations } from './translations.ts';

export default defineTemplate<OfferData>({
  id: 'product-offer',
  name: 'Product offer',
  description: 'About 10 to 15 seconds for shops and restaurants: the product, its benefits, the price with the discount, and how to buy.',
  format: FORMATS['9:16'],
  schema,
  example,
  examples,
  translations,
  media: (data) => ({
    images: {
      ...Object.fromEntries(data.photos.map((url, index) => [`photo${index}`, url])),
      ...(data.logoUrl ? { logo: data.logoUrl } : {}),
    },
    ...(data.musicUrl ? { audio: data.musicUrl } : {}),
  }),
  brand: ({ logoUrl, primaryColor, contact, locale, currency, musicUrl }) => ({ logoUrl, primaryColor, contact, locale, currency, musicUrl }),
  title: ({ productName }) => productName,
  scenes: () => import('./scenes/index.ts'),
});
