import { z } from 'zod';
import { day, hexColor, logoUrl, mediaUrl, musicUrl, text, videoLocale } from '../../src/shared/schema-fields.ts';

export const schema = z
  .strictObject({
    title: text(70).describe('Name of the event, course or show.'),
    date: day().describe('First day, as YYYY-MM-DD.'),
    endDate: day().optional().describe('Last day, when the event takes more than one.'),
    time: text(20).optional().describe('Drawn as written, such as “7:30 pm” or “19h30”.'),
    venue: text(60).describe('Name of the place, or “Online”.'),
    city: text(50).optional(),
    lineup: z.array(z.strictObject({ name: text(40), role: text(60).optional() })).max(6).default([])
      .describe('Up to six artists, speakers or topics.'),
    admission: text(50).optional().describe('Price or condition, such as “Free entry”.'),
    photos: z.array(mediaUrl()).min(1).max(2).describe('One or two JPEG, PNG or WebP URLs. They are tinted with your colour.'),
    callToAction: text(40).describe('What to do next, such as “Get your ticket”.'),
    contact: text(60).describe('Where to do it: website, phone or profile.'),
    logoUrl: logoUrl(),
    primaryColor: hexColor(),
    musicUrl: musicUrl(),
    locale: videoLocale(),
  })
  .refine((data) => data.endDate === undefined || data.endDate > data.date, { path: ['endDate'], message: 'Must be after the first day' });

export type EventData = z.output<typeof schema>;
