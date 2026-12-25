import { z } from 'zod';
import { currency, day, hexColor, logoUrl, mediaUrl, musicUrl, text, videoLocale } from '../../src/shared/schema-fields.ts';

export const schema = z
  .strictObject({
    role: text(60).describe('Job title.'),
    company: text(50),
    location: text(60).describe('City, region or country.'),
    workModel: z.enum(['onsite', 'hybrid', 'remote']),
    contract: text(40).optional().describe('Such as “Full time” or “Internship”.'),
    salary: z
      .strictObject({
        min: z.int().min(1).max(999_999_999),
        max: z.int().min(1).max(999_999_999).optional(),
        period: z.enum(['hour', 'month', 'year']).default('month'),
      })
      .refine((salary) => salary.max === undefined || salary.max > salary.min, { path: ['max'], message: 'Must be higher than min' })
      .optional()
      .describe('Whole amounts. Leave max out for a fixed salary.'),
    requirements: z.array(text(70)).max(5).default([]).describe('Up to five short lines.'),
    benefits: z.array(text(70)).max(6).default([]).describe('Up to six short lines.'),
    callToAction: text(40).describe('What to do next, such as “Apply by Friday”.'),
    contact: text(60).describe('Where to apply: website, e-mail or phone.'),
    applyBy: day().optional().describe('Last day to apply, as YYYY-MM-DD.'),
    photoUrl: mediaUrl().optional().describe('The team or the workplace, as JPEG, PNG or WebP.'),
    logoUrl: logoUrl(),
    primaryColor: hexColor(),
    musicUrl: musicUrl(),
    locale: videoLocale(),
    currency: currency(),
  });

export type JobData = z.output<typeof schema>;
