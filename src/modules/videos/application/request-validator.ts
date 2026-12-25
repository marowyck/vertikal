import { AppError, type FieldError } from '../../../shared/errors.ts';
import { toFieldErrors } from '../../../shared/validation.ts';
import type { BrandBook } from '../../brands/index.ts';
import type { AspectRatio, TemplateRegistry } from '../../catalog/index.ts';
import type { MediaRules, MediaUse } from '../../files/index.ts';
import type { UrlPolicy } from '../../media/index.ts';

export interface VideoRequest {
  template: string;
  data: unknown;
  format?: AspectRatio | undefined;
  webhookUrl?: string | undefined;
  /** Id of a brand of the client, or "default". */
  brand?: string | undefined;
}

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

type Outcome = { request: VideoRequest; media: (MediaUse & { path: string })[] } | { errors: FieldError[] };

/** Checks requests against their templates and the rules for files, and fills in what the brand and the schema know. */
export class RequestValidator {
  readonly #templates: TemplateRegistry;
  readonly #urls: UrlPolicy;
  readonly #mediaRules: MediaRules;
  readonly #brands: BrandBook;

  constructor(templates: TemplateRegistry, urls: UrlPolicy, mediaRules: MediaRules, brands: BrandBook) {
    this.#templates = templates;
    this.#urls = urls;
    this.#mediaRules = mediaRules;
    this.#brands = brands;
  }

  /** Throws with every problem of every request. `batch` decides how the fields are named. */
  async validate(clientId: string, requests: VideoRequest[], batch: boolean): Promise<VideoRequest[]> {
    const applyBrand = requests.some(({ brand }) => brand !== undefined) ? await this.#brands.load(clientId) : undefined;
    const outcomes = requests.map((request, index) => this.#check(request, batch ? ['videos', String(index)] : [], applyBrand));
    const problemOf = await this.#mediaRules.load(clientId, outcomes.flatMap((outcome) => ('media' in outcome ? outcome.media : [])));
    const errors = outcomes.flatMap((outcome) => ('errors' in outcome ? outcome.errors : outcome.media.flatMap((use) => {
      const message = problemOf(use);
      return message ? [{ path: use.path, message }] : [];
    })));
    if (errors.length > 0) throw new AppError('validation_failed', 'Some fields are invalid', errors);
    return outcomes.map((outcome) => (outcome as { request: VideoRequest }).request);
  }

  #check(request: VideoRequest, prefix: string[], applyBrand: Awaited<ReturnType<BrandBook['load']>> | undefined): Outcome {
    const at = (...path: string[]) => [...prefix, ...path].join('.');
    const template = this.#templates.find(request.template);
    if (!template) return { errors: [{ path: at('template'), message: 'Unknown template. See GET /v1/templates' }] };
    const errors: FieldError[] = [];
    if (request.webhookUrl !== undefined) {
      const violation = this.#urls.violation(request.webhookUrl, { httpsOnly: true });
      if (violation) errors.push({ path: at('webhookUrl'), message: violation });
    }
    let { data } = request;
    if (request.brand !== undefined) {
      const branded = applyBrand!(request.brand, template, data);
      if (branded) data = branded.data;
      else errors.push({ path: at('brand'), message: 'There is no such brand' });
    }
    const parsed = template.schema.safeParse(data);
    if (!parsed.success) errors.push(...toFieldErrors(parsed.error, [...prefix, 'data']));
    if (!parsed.success || errors.length > 0) return { errors };
    const { images, audio } = template.media(parsed.data);
    const uses = [...[...new Set(Object.values(images))].map((value) => ({ value, kind: 'image' as const })), ...(audio ? [{ value: audio, kind: 'audio' as const }] : [])];
    return { request: { ...request, data: parsed.data }, media: uses.map((use) => ({ ...use, path: at('data', ...(pathOf(parsed.data, use.value) ?? [])) })) };
  }
}
