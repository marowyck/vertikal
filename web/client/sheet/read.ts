/** From the bytes of a file to headers and rows. Nothing here touches the page or the network. */

export type Cell = string | number | boolean | Date | null;
export interface Sheet {
  headers: string[];
  rows: Cell[][];
}

/** Spreadsheet programs save CSV in the encoding of the system, not always in UTF-8. */
export function decode(bytes: Uint8Array, language: string): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  for (const encoding of ['utf-8', ...(language === 'ja' ? ['shift_jis'] : [])]) {
    try {
      return new TextDecoder(encoding, { fatal: true }).decode(bytes);
    } catch { /* The next one. */ }
  }
  return new TextDecoder('windows-1252').decode(bytes);
}

/** The separator that splits the first line with something in it the most. Excel uses a semicolon where the comma is for decimals. */
function separatorOf(text: string): string {
  const counts = new Map([[',', 0], [';', 0], ['\t', 0]]);
  let quoted = false;
  let any = false;
  for (const char of text) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && char === '\n' && any) break;
    else if (!quoted && counts.has(char)) counts.set(char, counts.get(char)! + 1);
    any ||= char.trim() !== '';
  }
  return [...counts].reduce((best, next) => (next[1] > best[1] ? next : best))[0];
}

export function parseCsv(source: string): string[][] {
  let text = source.replace(/^\uFEFF/, '');
  // Excel accepts, and some programs write, the separator in the first line.
  const declared = /^sep=(.)\r?\n/i.exec(text);
  if (declared) text = text.slice(declared[0].length);
  const separator = declared?.[1] ?? separatorOf(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') cell += text[++i];
      else quoted = false;
    } else if (char === '"' && cell.trim() === '') {
      cell = '';
      quoted = true;
    } else if (char === separator || char === '\n' || (char === '\r' && text[i + 1] !== '\n')) {
      row.push(cell);
      cell = '';
      if (char !== separator) {
        rows.push(row);
        row = [];
      }
    } else if (char !== '\r') cell += char;
  }
  if (cell !== '' || row.length > 0) rows.push([...row, cell]);
  return rows;
}

const isEmpty = (cell: Cell | undefined) => cell === null || cell === undefined || (typeof cell === 'string' && cell.trim() === '');

/** The first row with at least two cells names the columns: titles above a table have one. Empty rows and columns are left out. */
export function tidy(grid: Cell[][]): Sheet {
  const full = grid.filter((row) => row.some((cell) => !isEmpty(cell)));
  const start = Math.max(0, full.findIndex((row) => row.filter((cell) => !isEmpty(cell)).length > 1));
  const [names = [], ...rows] = full.slice(start);
  const width = Math.max(names.length, ...rows.map((row) => row.length));
  const used = Array.from({ length: width }, (_, index) => index).filter((index) => !isEmpty(names[index]) || rows.some((row) => !isEmpty(row[index])));
  return {
    headers: used.map((index) => (isEmpty(names[index]) ? '' : String(names[index]).trim())),
    rows: rows.map((row) => used.map((index) => (isEmpty(row[index]) ? null : row[index]!))),
  };
}
