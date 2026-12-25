import { z } from 'zod';
import { CURRENCIES, LOCALES } from './localization.ts';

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

/**
 * The address of a file, or the reference of one kept here (`vertikal:file/...`).
 * Both are checked again later: an address after DNS resolution, a reference against the files of the client.
 */
export const mediaUrl = () => z.url({ protocol: /^(https?|vertikal)$/ }).max(2048);

export const phone = () => z.string().trim().max(24).regex(/^(?=(?:\D*\d){6})\+?[0-9(][0-9 ()./-]*$/, 'Must be a phone number');

/** A calendar day, without time or time zone. */
export const day = () => z.iso.date('Must be a date like 2027-03-14');

export const videoLocale = () => z.enum(LOCALES).default('pt-BR').describe('Language of the labels, prices and dates drawn in the video.');
export const currency = () => z.enum(CURRENCIES).default('BRL');
export const logoUrl = () => mediaUrl().optional().describe('PNG, JPEG or WebP. Transparent logos get a contrasting backdrop.');
export const musicUrl = () => mediaUrl().optional().describe('MP3, M4A, WAV or OGG. Loops if short and fades out at the end.');
