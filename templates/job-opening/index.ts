import { defineTemplate, FORMATS } from '../../src/modules/catalog/index.ts';
import example from './example.json' with { type: 'json' };
import { examples } from './examples.ts';
import { type JobData, schema } from './schema.ts';
import { translations } from './translations.ts';

export default defineTemplate<JobData>({
  id: 'job-opening',
  name: 'Job opening',
  description: 'About 10 to 20 seconds for a vacancy: the role, where and how, the salary, what you ask and offer, and how to apply. Needs no photos.',
  format: FORMATS['9:16'],
  schema,
  example,
  examples,
  translations,
  media: (data) => ({
    images: { ...(data.photoUrl ? { photo: data.photoUrl } : {}), ...(data.logoUrl ? { logo: data.logoUrl } : {}) },
    ...(data.musicUrl ? { audio: data.musicUrl } : {}),
  }),
  brand: ({ name, logoUrl, primaryColor, contact, locale, currency, musicUrl }) => ({ company: name, logoUrl, primaryColor, contact, locale, currency, musicUrl }),
  title: ({ role }) => role,
  scenes: () => import('./scenes/index.ts'),
});
