import type { PlaygroundTexts, Schema } from '../texts.ts';

export const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, name: string) => String(values[name]));

export const inEnglish = (name: string) => name.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).replace(/ Url$/, ' URL');

/** The API answers in English. The schema and the value are enough to say the same in any language. */
export function explain(schema: Schema, value: unknown, message: string, errors: PlaygroundTexts['ui']['fieldErrors'], gone?: string): string {
  if (value === undefined || value === '') return errors.required;
  if (Array.isArray(value)) return fill(errors.count, { min: schema.minItems ?? 0, max: schema.maxItems ?? '' });
  if (message.startsWith('Must be higher')) return errors.higher;
  if (message.startsWith('Must be after')) return errors.after;
  if (typeof value === 'number') {
    const inside = value >= (schema.minimum ?? -Infinity) && value <= (schema.maximum ?? Infinity);
    if (!inside) return fill(errors.range, { min: schema.minimum ?? 0, max: schema.maximum ?? '' });
    return message.startsWith('Must') ? errors.invalid : errors.number;
  }
  if (schema.type === 'number' || schema.type === 'integer') return errors.number;
  if (schema.format === 'color') return errors.color;
  if (schema.format === 'date') return message.startsWith('Must be a date') ? errors.date : errors.invalid;
  if (schema.format === 'uri' && String(value).startsWith('vertikal:')) return gone ?? errors.invalid;
  if (schema.format === 'uri') return URL.canParse(String(value)) && /^https?:/i.test(String(value)) ? errors.blocked : errors.url;
  if (schema.maxLength && String(value).trim().length > schema.maxLength) return fill(errors.tooLong, { max: schema.maxLength });
  return /Latin letters/.test(message) ? errors.characters : errors.invalid;
}
