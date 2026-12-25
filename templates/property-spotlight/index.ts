import { defineTemplate, FORMATS } from '../../src/modules/catalog/index.ts';
import example from './example.json' with { type: 'json' };
import { examples } from './examples.ts';
import { type PropertyData, schema } from './schema.ts';
import { translations } from './translations.ts';

export default defineTemplate<PropertyData>({
  id: 'property-spotlight',
  name: 'Property spotlight',
  description: 'About 15 seconds for a real estate listing: cover, photo tour, features, price and agent contact.',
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
  brand: ({ name, phone, logoUrl, primaryColor, locale, currency, musicUrl }) => ({ agent: { name, phone }, logoUrl, primaryColor, locale, currency, musicUrl }),
  title: ({ title }) => title,
  scenes: () => import('./scenes/index.ts'),
});
