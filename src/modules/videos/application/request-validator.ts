import type { ZodError } from 'zod';
import { AppError, type FieldError } from '../../../shared/errors.ts';
import type { AspectRatio, TemplateRegistry } from '../../catalog/index.ts';
import type { UrlPolicy } from '../../media/index.ts';

export interface VideoRequest {
  template: string;
  data: unknown;
  format?: AspectRatio | undefined;
  webhookUrl?: string | undefined;
}

export const toFieldErrors = (error: ZodError, prefix: PropertyKey[] = []): FieldError[] =>
  error.issues.map((issue) => ({ path: [...prefix, ...issue.path].join('.'), message: issue.message }));

/** Finds where a value sits inside the data, to point at the field that holds a refused URL. */
function pathOf(value: unknown, target: string, path: string[] = []): string[] | undefined {
  if (value === target) return path;
  if (typeof value !== 'object' || value === null) return undefined;
  for (const [key, child] of Object.entries(value)) {
    const found = pathOf(child, target, [...path, key]);
    if (found) return found;
  }
  return undefined;
}

/** Checks requests against their templates and the URL rules, and fills in the defaults of the schema. */
export class RequestValidator {
  readonly #templates: TemplateRegistry;
  readonly #urls: UrlPolicy;

  constructor(templates: TemplateRegistry, urls: UrlPolicy) {
    this.#templates = templates;
    this.#urls = urls;
  }

  /** Throws with every problem of every request. `batch` decides how the fields are named. */
  validate(requests: VideoRequest[], batch: boolean): VideoRequest[] {
    const errors: FieldError[] = [];
    const valid = requests.map((request, index) => {
      const prefix = batch ? ['videos', String(index)] : [];
      const template = this.#templates.find(request.template);
      if (!template) {
        errors.push({ path: [...prefix, 'template'].join('.'), message: 'Unknown template. See GET /v1/templates' });
        return request;
      }
      if (request.webhookUrl !== undefined) {
        const violation = this.#urls.violation(request.webhookUrl, { httpsOnly: true });
        if (violation) errors.push({ path: [...prefix, 'webhookUrl'].join('.'), message: violation });
      }
      const parsed = template.schema.safeParse(request.data);
      if (!parsed.success) {
        errors.push(...toFieldErrors(parsed.error, [...prefix, 'data']));
        return request;
      }
      const media = template.media(parsed.data);
      for (const url of new Set([...Object.values(media.images), ...(media.audio ? [media.audio] : [])])) {
        const violation = this.#urls.violation(url);
        if (violation) errors.push({ path: [...prefix, 'data', ...(pathOf(parsed.data, url) ?? [])].join('.'), message: violation });
      }
      return { ...request, data: parsed.data };
    });
    if (errors.length > 0) throw new AppError('validation_failed', 'Some fields are invalid', errors);
    return valid;
  }
}
