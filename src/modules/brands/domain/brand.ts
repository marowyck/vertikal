import { z } from 'zod';
import type { BrandDetails } from '../../catalog/index.ts';
import { CURRENCIES, LOCALES } from '../../../shared/localization.ts';
import { hexColor, mediaUrl, phone, text } from '../../../shared/schema-fields.ts';

export const MAX_BRANDS = 20;

export const brandDetails = z.strictObject({
  name: text(50),
  logoUrl: mediaUrl().optional(),
  primaryColor: hexColor().optional(),
  contact: text(60).optional(),
  phone: phone().optional(),
  locale: z.enum(LOCALES).optional(),
  currency: z.enum(CURRENCIES).optional(),
  musicUrl: mediaUrl().optional(),
}) satisfies z.ZodType<BrandDetails>;

export interface Brand {
  id: string;
  isDefault: boolean;
  details: BrandDetails;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** What the request says always wins. The brand only fills in what is missing, also inside groups such as `agent`. */
export function fillMissing(data: unknown, brand: Record<string, unknown>): unknown {
  if (!isObject(data)) return data;
  const filled = { ...data };
  for (const [name, value] of Object.entries(brand)) {
    if (value === undefined) continue;
    if (filled[name] === undefined) {
      const known = isObject(value) ? fillMissing({}, value) : value;
      if (!isObject(known) || Object.keys(known).length > 0) filled[name] = known;
    } else if (isObject(value)) filled[name] = fillMissing(filled[name], value);
  }
  return filled;
}
