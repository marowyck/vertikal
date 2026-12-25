import { z } from 'zod';
import { currency, day, hexColor, logoUrl, mediaUrl, musicUrl, text, videoLocale } from '../../src/shared/schema-fields.ts';

const amount = () =>
  z.number().positive().max(999_999_999).refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, 'Must have at most two decimals');

export const schema = z
  .strictObject({
    productName: text(60).describe('What is on offer.'),
    price: amount().describe('Up to two decimals. 39.9 becomes R$ 39,90.'),
    originalPrice: amount().optional().describe('Higher than the price. Appears struck through, with the discount worked out.'),
    priceNote: text(50).optional().describe('Small line under the price, such as instalments or the unit.'),
    headline: text(40).optional().describe('Short reason to look now, such as “This weekend only”.'),
    benefits: z.array(text(60)).max(4).default([]).describe('Up to four, one per beat of the video.'),
    photos: z.array(mediaUrl()).min(1).max(5).describe('One to five JPEG, PNG or WebP URLs. The first one opens the video.'),
    callToAction: text(40).describe('What to do next, such as “Order now”.'),
    contact: text(60).describe('Where to do it: phone, website, address or profile.'),
    validUntil: day().optional().describe('Last day of the offer, as YYYY-MM-DD.'),
    logoUrl: logoUrl(),
    primaryColor: hexColor(),
    musicUrl: musicUrl(),
    locale: videoLocale(),
    currency: currency(),
  })
  .refine((data) => data.originalPrice === undefined || data.originalPrice > data.price, {
    path: ['originalPrice'],
    message: 'Must be higher than the price',
  });

export type OfferData = z.output<typeof schema>;
