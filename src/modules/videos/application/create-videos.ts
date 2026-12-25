import { randomUUID } from 'node:crypto';
import type { ZodError } from 'zod';
import { sha256 } from '../../../shared/crypto.ts';
import type { Database } from '../../../shared/database.ts';
import { AppError, type FieldError } from '../../../shared/errors.ts';
import { type Caller, type UsageLedger, usagePeriod } from '../../access/index.ts';
import type { TemplateRegistry } from '../../catalog/index.ts';
import type { UrlPolicy } from '../../media/index.ts';
import { Video } from '../domain/video.ts';
import type { IdempotencyStore, RenderQueue, VideoRepository } from './ports.ts';

export interface VideoRequest {
  template: string;
  data: unknown;
  webhookUrl?: string | undefined;
}

export interface CreatedVideo {
  id: string;
  template: string;
  status: 'queued';
  test: boolean;
  createdAt: string;
}

export interface CreateVideosDependencies {
  db: Database;
  templates: TemplateRegistry;
  urls: UrlPolicy;
  usage: UsageLedger;
  videos: VideoRepository;
  idempotency: IdempotencyStore;
  queue: RenderQueue;
  onEnqueueError(error: unknown): void;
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

export class CreateVideos {
  readonly #deps: CreateVideosDependencies;

  constructor(deps: CreateVideosDependencies) {
    this.#deps = deps;
  }

  /** All or nothing: one bad item, or too little left in the month, and no video is created. */
  async execute(
    caller: Caller, requests: VideoRequest[], options: { idempotencyKey?: string | undefined; batch: boolean },
  ): Promise<{ videos: CreatedVideo[]; replayed: boolean }> {
    const { db, usage, videos: repository, idempotency, queue, onEnqueueError } = this.#deps;
    const now = new Date();
    const period = usagePeriod(now);
    const videos = this.#validate(requests, options.batch).map((request) =>
      Video.create({
        id: randomUUID(), clientId: caller.clientId, apiKeyId: caller.apiKeyId, templateId: request.template, data: request.data,
        watermark: caller.mode === 'test', webhookUrl: request.webhookUrl ?? null, usagePeriod: period, createdAt: now,
      }));
    const { idempotencyKey } = options;
    const fingerprint = sha256(JSON.stringify([options.batch, requests]));

    const result = await db.transaction(async (tx) => {
      if (idempotencyKey !== undefined) {
        const previous = await idempotency.claim(tx, caller.apiKeyId, idempotencyKey, fingerprint);
        if (previous) {
          if (previous.fingerprint !== fingerprint) {
            throw new AppError('idempotency_conflict', 'This Idempotency-Key was already used with a different request');
          }
          return { videos: previous.response as CreatedVideo[], replayed: true };
        }
      }
      if (!(await usage.reserve(tx, caller.apiKeyId, period, videos.length, caller.monthlyLimit))) {
        throw new AppError('monthly_limit_reached', `This request would exceed the limit of ${caller.monthlyLimit} videos per month`);
      }
      await repository.insert(tx, videos);
      const created = videos.map(({ state }): CreatedVideo => ({
        id: state.id, template: state.templateId, status: 'queued', test: state.watermark, createdAt: state.createdAt.toISOString(),
      }));
      if (idempotencyKey !== undefined) await idempotency.saveResponse(tx, caller.apiKeyId, idempotencyKey, created);
      return { videos: created, replayed: false };
    });

    // The videos are safely stored. If Redis is down now, the worker's sweep queues them later.
    if (!result.replayed) await queue.add(result.videos.map((video) => video.id)).catch(onEnqueueError);
    return result;
  }

  #validate(requests: VideoRequest[], batch: boolean): VideoRequest[] {
    const errors: FieldError[] = [];
    const valid = requests.map((request, index) => {
      const prefix = batch ? ['videos', String(index)] : [];
      const template = this.#deps.templates.find(request.template);
      if (!template) {
        errors.push({ path: [...prefix, 'template'].join('.'), message: 'Unknown template. See GET /v1/templates' });
        return request;
      }
      if (request.webhookUrl !== undefined) {
        const violation = this.#deps.urls.violation(request.webhookUrl, { httpsOnly: true });
        if (violation) errors.push({ path: [...prefix, 'webhookUrl'].join('.'), message: violation });
      }
      const parsed = template.schema.safeParse(request.data);
      if (!parsed.success) {
        errors.push(...toFieldErrors(parsed.error, [...prefix, 'data']));
        return request;
      }
      const media = template.media(parsed.data);
      for (const url of new Set([...Object.values(media.images), ...(media.audio ? [media.audio] : [])])) {
        const violation = this.#deps.urls.violation(url);
        if (violation) errors.push({ path: [...prefix, 'data', ...(pathOf(parsed.data, url) ?? [])].join('.'), message: violation });
      }
      return { ...request, data: parsed.data };
    });
    if (errors.length > 0) throw new AppError('validation_failed', 'Some fields are invalid', errors);
    return valid;
  }
}
