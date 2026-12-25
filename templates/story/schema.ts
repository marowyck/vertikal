import { z } from 'zod';
import { hexColor, logoUrl, mediaUrl, musicUrl, text } from '../../src/shared/schema-fields.ts';

export const schema = z
  .strictObject({
    slides: z
      .array(z.strictObject({ title: text(80), text: text(220).optional(), photoUrl: mediaUrl().optional() }))
      .min(3)
      .max(8)
      .describe('Three to eight, in order. Each stays on screen for as long as it takes to read.'),
    author: text(50).optional().describe('Name or profile shown on every slide.'),
    callToAction: text(60).optional().describe('Adds a last slide, such as “Follow for a new recipe every week”.'),
    contact: text(60).optional().describe('Under the last slide: website, phone or profile. Needs callToAction.'),
    logoUrl: logoUrl(),
    primaryColor: hexColor(),
    musicUrl: musicUrl(),
  })
  .refine((data) => data.contact === undefined || data.callToAction !== undefined, {
    path: ['contact'],
    message: 'Needs callToAction',
  });

export type StoryData = z.output<typeof schema>;
