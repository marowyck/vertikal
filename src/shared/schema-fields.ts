import { z } from 'zod';

/**
 * What the bundled fonts can draw: Latin with accents, digits, punctuation and a few symbols.
 * The first group lists letters of that range the fonts lack; a test compares this with the font files.
 */
const DRAWABLE =
  /^(?:(?![¤ĈĉĔĕĜĝĤĥĨĩĬĭĴĵĸĿŀŉŎŏŜŝŢţŦŧŨũſ])[\u0020-\u007E\u00A1-\u00AC\u00AE-\u017F\u2013\u2014\u2018-\u201A\u201C-\u201E\u2022\u2026\u20AC\u2122])*$/u;

/** One line of text drawn in a video. */
export const text = (max: number) =>
  z
    .string()
    .overwrite((value) => value.normalize('NFC').replace(/\s+/g, ' ').trim())
    .min(1, 'Must not be empty')
    .max(max, `Must have at most ${max} characters`)
    .regex(DRAWABLE, 'Only Latin letters, digits and common punctuation are supported (no emoji)');

export const hexColor = () => z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Must be a colour like #D9482B').meta({ format: 'color' });

/** The address itself is checked again, after DNS resolution, when the file is downloaded. */
export const mediaUrl = () => z.url({ protocol: /^https?$/ }).max(2048);
