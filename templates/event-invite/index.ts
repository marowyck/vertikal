import { defineTemplate, FORMATS } from '../../src/modules/catalog/index.ts';
import example from './example.json' with { type: 'json' };
import { examples } from './examples.ts';
import { type EventData, schema } from './schema.ts';
import { translations } from './translations.ts';

export default defineTemplate<EventData>({
  id: 'event-invite',
  name: 'Event invite',
  description: 'A moving poster of about 10 to 16 seconds for events, courses and shows: the date, the title, who takes part, and how to join.',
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
  brand: ({ logoUrl, primaryColor, contact, locale, musicUrl }) => ({ logoUrl, primaryColor, contact, locale, musicUrl }),
  title: ({ title }) => title,
  scenes: () => import('./scenes/index.ts'),
});
