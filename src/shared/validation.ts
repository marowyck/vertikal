import type { ZodError, ZodType } from 'zod';
import { AppError, type FieldError } from './errors.ts';

export const toFieldErrors = (error: ZodError, prefix: PropertyKey[] = []): FieldError[] =>
  error.issues.map((issue) => ({ path: [...prefix, ...issue.path].join('.'), message: issue.message }));

export function parseInput<T>(schema: ZodType<T>, value: unknown, path: string[] = []): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new AppError('validation_failed', 'Some fields are invalid', toFieldErrors(result.error, path));
  return result.data;
}
