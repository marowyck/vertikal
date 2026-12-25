import { z } from 'zod';
import { hexColor, mediaUrl, text } from '../../src/shared/schema-fields.ts';

export const LOCALES = ['pt-BR', 'en', 'es'] as const;
export const CURRENCIES = ['BRL', 'USD', 'EUR', 'GBP', 'MXN', 'ARS', 'CLP', 'COP'] as const;

export const schema = z
  .strictObject({
    title: text(90).describe('Headline of the opening scene.'),
    neighborhood: text(50),
    city: text(50),
    price: z.int().min(1).max(999_999_999_999).describe('Whole amount, without cents. 450000 becomes R$ 450.000.'),
    bedrooms: z.int().min(0).max(99).describe('Zero hides this feature, as in all counters below.'),
    bathrooms: z.int().min(0).max(99),
    parkingSpots: z.int().min(0).max(99),
    area: z.number().positive().max(9_999_999).describe('Square metres.'),
    photos: z.array(mediaUrl()).min(3).max(6).describe('Three to six JPEG, PNG or WebP URLs, any aspect ratio.'),
    logoUrl: mediaUrl().optional().describe('PNG, JPEG or WebP. Transparent logos get a contrasting backdrop.'),
    primaryColor: hexColor(),
    agent: z.strictObject({
      name: text(60),
      phone: z.string().trim().max(24).regex(/^(?=(?:\D*\d){6})\+?[0-9(][0-9 ()./-]*$/, 'Must be a phone number'),
    }),
    musicUrl: mediaUrl().optional().describe('MP3, M4A, WAV or OGG. Loops if short and fades out at the end.'),
    coverPhotoIndex: z.int().min(0).max(5).optional()
      .describe('Photo used in the opening. By default, the one that keeps the most detail in a vertical crop.'),
    locale: z.enum(LOCALES).default('pt-BR').describe('Language of the labels drawn in the video.'),
    currency: z.enum(CURRENCIES).default('BRL'),
  })
  .refine((data) => data.coverPhotoIndex === undefined || data.coverPhotoIndex < data.photos.length, {
    path: ['coverPhotoIndex'],
    message: 'Must be the position of one of the photos',
  });

export type PropertyData = z.output<typeof schema>;
