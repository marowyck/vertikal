/** What a cell means. The table holds texts, as people type them; requests hold numbers, dates and references. */
import type { Column } from './columns.ts';
import { normal } from './columns.ts';
import type { Cell } from './read.ts';

/** `39,90`, `39.90`, `R$ 1.234,56`, `1,234.56` and `1 234,56`. A single separator before exactly three digits groups thousands. */
export function parseNumber(text: string): number | undefined {
  const clean = text.replace(/[\s\u00a0\u202f'’]/g, '').replace(/^(-?)(?:[A-Za-z]{0,3}[$€£¥]|[A-Z]{3})/, '$1').replace(/(?:[$€£¥]|[A-Z]{3}|m²|m2)$/, '');
  if (!/^-?\d[\d.,]*$/.test(clean)) return undefined;
  const last = Math.max(clean.lastIndexOf(','), clean.lastIndexOf('.'));
  if (last < 0) return Number(clean);
  const separator = clean[last]!;
  const other = separator === ',' ? '.' : ',';
  const once = clean.indexOf(separator) === last;
  const grouped = (part: string, mark: string) => part.split(mark).every((group, index) => (index === 0 ? /^-?\d{1,3}$/ : /^\d{3}$/).test(group));
  if (clean.includes(other)) return once && grouped(clean.slice(0, last), other) ? Number(`${clean.slice(0, last).replaceAll(other, '')}.${clean.slice(last + 1)}`) : undefined;
  if (once && !(grouped(clean, separator) && !/^-?0/.test(clean))) return Number(`${clean.slice(0, last)}.${clean.slice(last + 1)}`);
  return grouped(clean, separator) ? Number(clean.replaceAll(separator, '')) : undefined;
}

/** Written as in the language of the page, and so that `parseNumber` reads the same number back. */
function numberText(value: number, language: string): string {
  const text = String(Number(value.toPrecision(12)));
  const decimal = (1.5).toLocaleString(language)[1]!;
  return (/\.\d{3}$/.test(text) ? `${text}0` : text).replace('.', decimal);
}

export type DayOrder = 'dmy' | 'mdy';
const WRITTEN = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})$/;

/** Reads the whole column: one day after the twelfth tells which number is the month. */
export function dayOrder(cells: Cell[], language: string): DayOrder {
  for (const cell of cells) {
    const [, first, second] = WRITTEN.exec(String(cell ?? '').trim()) ?? [];
    if (Number(first) > 12) return 'dmy';
    if (Number(second) > 12) return 'mdy';
  }
  return /^en(-US)?$/i.test(language) ? 'mdy' : 'dmy';
}

export function isoDay(text: string, order: DayOrder): string | undefined {
  const [, y, ym, yd] = /^(\d{4})[./-](\d{1,2})[./-](\d{1,2})(?:[T ].*)?$/.exec(text) ?? /^(\d{4})年(\d{1,2})月(\d{1,2})日$/.exec(text) ?? [];
  const [, a, b, c] = WRITTEN.exec(text) ?? [];
  const [year, month, day] = y ? [y, ym, yd] : c ? [c.length === 2 ? `20${c}` : c, ...(order === 'dmy' ? [b, a] : [a, b])] : [];
  if (!year) return undefined;
  const iso = `${year}-${month!.padStart(2, '0')}-${day!.padStart(2, '0')}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? iso : undefined;
}

/** A cell of the file as the text the table starts with. `options` gives the names of choices in the language of the page. */
export function cellText(cell: Cell, { schema }: Pick<Column, 'schema'>, order: DayOrder, language: string, options?: Record<string, string>): string {
  if (cell === null) return '';
  if (cell instanceof Date) {
    if (Number.isNaN(cell.getTime())) return '';
    // Excel keeps a time alone as a moment of its first day.
    if (cell.getUTCFullYear() < 1901) return cell.toISOString().slice(11, 16);
    return schema.format === 'date' ? cell.toISOString().slice(0, 10) : cell.toLocaleDateString(language, { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });
  }
  if (typeof cell === 'number') return schema.type === 'number' || schema.type === 'integer' ? numberText(cell, language) : String(Number(cell.toPrecision(15)));
  const text = String(cell).trim();
  if (schema.format === 'date') return isoDay(text, order) ?? text;
  if (schema.enum) return schema.enum.find((option) => [option, options?.[option] ?? option].some((name) => normal(name) === normal(text))) ?? text;
  return text;
}

/** Several values in one cell, as people write them. Addresses may have commas, so those do not count. */
export const splitCell = (text: string) => text.split(/[\n;|]/).map((part) => part.trim()).filter(Boolean);

/** The same cleaning that names go through when files are sent. */
export const fileKey = (name: string) => name.replace(/[\u0000-\u001f\u007f"\\/<>|:*?]/g, ' ').trim().normalize('NFC').toLowerCase();

/** Reference by name, with and without the extension. The newest file with a name wins. */
export function indexFiles(files: { name: string; reference: string }[]): Map<string, string> {
  const index = new Map<string, string>();
  for (const { name, reference } of files) {
    const key = fileKey(name);
    for (const each of [key, key.replace(/\.\w{2,4}$/, '')]) if (!index.has(each)) index.set(each, reference);
  }
  return index;
}

/** The value for the request, or the text as it is when it means nothing: the problem is then shown in the cell. */
export function valueOf(text: string, { schema }: Pick<Column, 'schema'>, files: ReadonlyMap<string, string>): unknown {
  const value = text.replace(/\s+/g, ' ').trim();
  if (value === '') return undefined;
  if (schema.type === 'number' || schema.type === 'integer') return parseNumber(value) ?? value;
  if (schema.format === 'color') return /^[0-9a-f]{6}$/i.test(value) ? `#${value}` : value;
  if (schema.format !== 'uri') return value;
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(value) || value.startsWith('vertikal:')) return value;
  // From folders of the computer, only the name of the file matters.
  const name = value.split(/[\\/]/).at(-1)!;
  return files.get(fileKey(value)) ?? files.get(fileKey(name)) ?? (/^[\w-]+(\.[\w-]+)+\/\S+$/.test(value) ? `https://${value}` : value);
}
