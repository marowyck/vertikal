import { defineTemplate, FORMATS } from '../../src/modules/catalog/index.ts';
import example from './example.json' with { type: 'json' };
import { examples } from './examples.ts';
import { schema, type StoryData } from './schema.ts';
import { translations } from './translations.ts';

export default defineTemplate<StoryData>({
  id: 'story',
  name: 'Story',
  description: 'Three to eight slides on any subject: tips, news, testimonials, announcements. From 8 to 60 seconds, depending on how much there is to read.',
  format: FORMATS['9:16'],
  schema,
  example,
  examples,
  translations,
  media: (data) => ({
    images: {
      ...Object.fromEntries(data.slides.flatMap(({ photoUrl }, index) => (photoUrl ? [[`photo${index}`, photoUrl]] : []))),
      ...(data.logoUrl ? { logo: data.logoUrl } : {}),
    },
    ...(data.musicUrl ? { audio: data.musicUrl } : {}),
  }),
  brand: ({ name, logoUrl, primaryColor, contact, musicUrl }, { callToAction }) => ({
    author: name, logoUrl, primaryColor, musicUrl,
    // Only the last slide has a place for it.
    ...(callToAction === undefined ? {} : { contact }),
  }),
  title: ({ slides }) => slides[0]!.title,
  scenes: () => import('./scenes/index.ts'),
});
