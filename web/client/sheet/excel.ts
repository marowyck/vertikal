/** The two libraries for Excel files. They are large, so the page only loads this when one is opened or made. */
import readXlsxFile from 'read-excel-file/universal-single-thread';
import writeXlsxFile, { type Row } from 'write-excel-file/universal-single-thread';
import type { Cell } from './read.ts';

/** The first sheet with something in it. */
export async function readExcel(file: Blob): Promise<Cell[][]> {
  const sheets = await readXlsxFile(file);
  return (sheets.find(({ data }) => data.length > 1) ?? sheets[0])?.data ?? [];
}

export function writeExcel(name: string, headers: string[], values: (string | number | Date | undefined)[]): Promise<Blob> {
  const rows: Row[] = [
    headers.map((value) => ({ value, type: String, fontWeight: 'bold' as const })),
    values.map((value) => (value instanceof Date ? { value, type: Date, format: 'yyyy-mm-dd' } : value)),
  ];
  // Excel refuses these characters, and more than 31 of them, in the name of a sheet.
  const sheet = name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);
  return writeXlsxFile(rows, { sheet, columns: headers.map((header) => ({ width: Math.max(16, Math.min(40, header.length + 4)) })), stickyRowsCount: 1 }).toBlob();
}
