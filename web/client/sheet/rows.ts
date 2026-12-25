/** From a row of the table to the data of a request, and from its problems back to the cells. */
import type { PlaygroundTexts, Schema } from '../../texts.ts';
import { explain, fill } from '../explain.ts';
import type { Column } from './columns.ts';
import { cellText, dayOrder, splitCell, valueOf } from './convert.ts';
import type { Sheet } from './read.ts';

export type Row = Record<string, string>;
/** Where a field comes from: a column of the file, or one text for every row. */
export type Source = { column: number } | { text: string };

export function rowsOf(sheet: Sheet, columns: Column[], sources: ReadonlyMap<string, Source>, language: string, options: (key: string) => Record<string, string> | undefined): Row[] {
  const readers = columns.flatMap((column) => {
    const source = sources.get(column.path);
    if (!source) return [];
    if ('text' in source) return [{ column, read: () => source.text }];
    const order = dayOrder(sheet.rows.map((row) => row[source.column] ?? null), language);
    return [{ column, read: (index: number) => cellText(sheet.rows[index]![source.column] ?? null, column, order, language, options(column.key)) }];
  });
  return sheet.rows.map((_, index) => {
    const row: Row = {};
    for (const { column: { path, list }, read } of readers) {
      const text = read(index);
      const parts = list ? splitCell(text) : [];
      if (parts.length < 2) row[path] = text;
      // The rest goes to the places after it that no column fills in. What does not fit stays together, to be seen.
      else {
        const free = Array.from({ length: list!.size - list!.index }, (_, step) => `${list!.path}.${list!.index + step}`).filter((place, step) => step === 0 || !sources.has(place));
        free.forEach((place, step) => { row[place] = step === free.length - 1 ? parts.slice(step).join('; ') : parts[step] ?? ''; });
      }
    }
    return row;
  });
}

export interface Built {
  data: Record<string, unknown>;
  /** Positions change when cells in the middle of a list are empty: `photos.1` of the data may be the cell `photos.2`. */
  cellOf: Map<string, string>;
}

type Node = Record<string, unknown>;

export function buildData(schema: Schema, columns: Column[], row: Row, files: ReadonlyMap<string, string>): Built {
  const cellOf = new Map<string, string>();
  const byPath = new Map(columns.map((column) => [column.path, column]));
  const object = (shape: Schema, from: string, to: string): Node | undefined => {
    const node: Node = {};
    let chosen = false;
    for (const [name, child] of Object.entries(shape.properties ?? {})) {
      const source = from ? `${from}.${name}` : name;
      const target = to ? `${to}.${name}` : name;
      let value: unknown;
      if (child.type === 'object') value = object(child, source, target);
      else if (child.type === 'array') {
        const items: unknown[] = [];
        for (let index = 0; index < (child.maxItems ?? 1); index++) {
          const at = `${target}.${items.length}`;
          const item = child.items!.type === 'object' ? object(child.items!, `${source}.${index}`, at) : valueOf(row[`${source}.${index}`] ?? '', byPath.get(`${source}.${index}`) ?? { schema: child.items! }, files);
          if (item === undefined) continue;
          cellOf.set(at, `${source}.${index}`);
          items.push(item);
        }
        value = items.length ? items : undefined;
      } else {
        value = valueOf(row[source] ?? '', { schema: child }, files);
        if (value !== undefined) cellOf.set(target, source);
      }
      if (value === undefined) continue;
      node[name] = value;
      // Labels in some language are not a reason for an optional group to exist.
      chosen ||= !child.enum;
    }
    return chosen || (to === '' && Object.keys(node).length > 0) ? node : undefined;
  };
  return { data: object(schema, '', '') ?? {}, cellOf };
}

export interface Problem {
  path: string;
  message: string;
}
export interface Words {
  errors: PlaygroundTexts['ui']['fieldErrors'];
  gone: string;
  /** "There is no file called {name}". */
  missing: string;
}

const isMissingFile = (schema: Schema, value: unknown) => schema.format === 'uri' && typeof value === 'string' && value !== '' && !/^[a-z][a-z\d+.-]*:/i.test(value);

/** What JSON Schema can tell without asking the server. Rules between fields are checked there, before anything is made. */
export function findProblems(schema: Schema, data: unknown, covered: ReadonlySet<string>, words: Words): Problem[] {
  const problems: Problem[] = [];
  const add = (path: string, at: Schema, value: unknown, message = '') => {
    problems.push({ path, message: isMissingFile(at, value) ? fill(words.missing, { name: String(value) }) : explain(at, value, message, words.errors, words.gone) });
  };
  const check = (at: Schema, value: unknown, path: string, required: boolean): void => {
    if (value === undefined) {
      if (!required || covered.has(path)) return;
      if (at.type === 'object') return checkObject(at, {}, path);
      return add(path, at, at.type === 'array' ? [] : undefined);
    }
    if (at.type === 'object') return checkObject(at, value as Node, path);
    if (Array.isArray(value)) {
      if (value.length < (at.minItems ?? 0) || value.length > (at.maxItems ?? Infinity)) add(path, at, value);
      return value.forEach((item, index) => check(at.items!, item, `${path}.${index}`, true));
    }
    if (at.type === 'number' || at.type === 'integer') {
      const bad = typeof value !== 'number' || value < (at.minimum ?? -Infinity) || (at.exclusiveMinimum && value <= (at.minimum ?? -Infinity)) || value > (at.maximum ?? Infinity) || (at.type === 'integer' && !Number.isInteger(value));
      return bad ? add(path, at, value) : undefined;
    }
    const text = String(value);
    if (at.enum) return at.enum.includes(text) ? undefined : add(path, at, value);
    if (at.format === 'date') return /^\d{4}-\d{2}-\d{2}$/.test(text) ? undefined : add(path, at, value, 'Must be a date');
    if (at.format === 'color') return /^#[0-9a-f]{6}$/i.test(text) ? undefined : add(path, at, value);
    if (at.format === 'uri') return /^(https?:\/\/.|vertikal:)/i.test(text) && URL.canParse(text) && text.length <= (at.maxLength ?? Infinity) ? undefined : add(path, at, value);
    if (text.length > (at.maxLength ?? Infinity)) return add(path, at, value);
    // The pattern of texts lists what the fonts can draw. Others, such as the one of phones, are about form.
    if (at.pattern && !new RegExp(at.pattern, 'u').test(text)) add(path, at, value, at.pattern.includes('\\u20AC') ? 'Latin letters' : '');
  };
  const checkObject = (at: Schema, value: Node, path: string) => {
    for (const [name, child] of Object.entries(at.properties ?? {})) check(child, value[name], path ? `${path}.${name}` : name, at.required?.includes(name) ?? false);
  };
  check(schema, data, '', true);
  return problems;
}

/** The cell where a problem is shown. Undefined when it belongs to the whole row. */
export function cellFor(path: string, { cellOf }: Built, columns: Column[]): string | undefined {
  const exact = cellOf.get(path);
  if (exact !== undefined && columns.some((column) => column.path === exact)) return exact;
  // `slides.1.title`, where the second slide of the data is the third of the table.
  const parts = path.split('.');
  for (let length = parts.length - 1; length > 0; length--) {
    const parent = cellOf.get(parts.slice(0, length).join('.'));
    if (parent !== undefined) return columns.find((column) => column.path === [parent, ...parts.slice(length)].join('.'))?.path ?? parent;
  }
  return (columns.find((column) => column.path === path) ?? columns.find((column) => column.path.startsWith(`${path}.`)))?.path;
}

/** Explains what the server refused, which it says in English. */
export function explainAt(schema: Schema, data: unknown, path: string, message: string, words: Words): string {
  let at: Schema | undefined = schema;
  let value: unknown = data;
  for (const part of path.split('.').filter(Boolean)) {
    at = at?.type === 'array' ? at.items : at?.properties?.[part];
    value = (value as Node | undefined)?.[part];
  }
  return at ? explain(at, value, message, words.errors, words.gone) : words.errors.invalid;
}
