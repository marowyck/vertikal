import { AppError } from './errors.ts';

/** Where a page of a list ended. The next one starts after it, so that new items never shift the pages. */
export interface PagePosition {
  createdAt: Date;
  id: string;
}

export const encodeCursor = ({ createdAt, id }: PagePosition) => Buffer.from(`${createdAt.toISOString()} ${id}`).toString('base64url');

export function decodeCursor(cursor: string): PagePosition {
  const [, createdAt, id] = /^(\S{24}) ([0-9a-f-]{36})$/.exec(Buffer.from(cursor, 'base64url').toString()) ?? [];
  const date = new Date(createdAt ?? '');
  if (!id || Number.isNaN(date.getTime())) {
    throw new AppError('validation_failed', 'Some fields are invalid', [{ path: 'cursor', message: 'Must be the nextCursor of a previous page' }]);
  }
  return { createdAt: date, id };
}
