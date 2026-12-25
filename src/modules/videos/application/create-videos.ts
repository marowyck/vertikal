import { randomUUID } from 'node:crypto';
import { sha256 } from '../../../shared/crypto.ts';
import type { Database, Transaction } from '../../../shared/database.ts';
import { AppError } from '../../../shared/errors.ts';
import { type Caller, type UsageLedger, usagePeriod } from '../../access/index.ts';
import { type AspectRatio, DEFAULT_RATIO } from '../../catalog/index.ts';
import { Video } from '../domain/video.ts';
import type { IdempotencyStore, RenderQueue, VideoRepository } from './ports.ts';
import type { RequestValidator, VideoRequest } from './request-validator.ts';

export interface CreatedVideo {
  id: string;
  template: string;
  format: AspectRatio;
  status: 'queued';
  test: boolean;
  createdAt: string;
}

export interface CreateVideosDependencies {
  db: Database;
  validator: RequestValidator;
  usage: UsageLedger;
  videos: VideoRepository;
  idempotency: IdempotencyStore;
  queue: RenderQueue;
  onEnqueueError(error: unknown): void;
}

export class CreateVideos {
  readonly #deps: CreateVideosDependencies;

  constructor(deps: CreateVideosDependencies) {
    this.#deps = deps;
  }

  /** All or nothing: one bad item, or too little left in the month, and no video is created. */
  async execute(
    caller: Caller, requests: VideoRequest[], options: { idempotencyKey?: string | undefined; batch: boolean; /** Part of the same transaction. */ onCreated?(tx: Transaction, ids: string[]): Promise<void> },
  ): Promise<{ videos: CreatedVideo[]; replayed: boolean }> {
    const { db, validator, usage, videos: repository, idempotency, queue, onEnqueueError } = this.#deps;
    const { idempotencyKey } = options;
    const fingerprint = sha256(JSON.stringify([options.batch, requests]));
    const answerAgain = (previous: { fingerprint: string; response: unknown }) => {
      if (previous.fingerprint !== fingerprint) {
        throw new AppError('idempotency_conflict', 'This Idempotency-Key was already used with a different request');
      }
      return { videos: previous.response as CreatedVideo[], replayed: true };
    };
    // Before anything else: the brand or the files of the first request may be gone by now, and the answer is the same.
    const finished = idempotencyKey === undefined ? undefined : await idempotency.find(caller.apiKeyId, idempotencyKey);
    if (finished) return answerAgain(finished);

    const now = new Date();
    const period = usagePeriod(now);
    const videos = (await validator.validate(caller.clientId, requests, options.batch)).map((request) =>
      Video.create({
        id: randomUUID(), clientId: caller.clientId, apiKeyId: caller.apiKeyId, templateId: request.template, data: request.data,
        ratio: request.format ?? DEFAULT_RATIO,
        watermark: caller.mode === 'test', webhookUrl: request.webhookUrl ?? null, usagePeriod: period, createdAt: now,
      }));
    const result = await db.transaction(async (tx) => {
      if (idempotencyKey !== undefined) {
        const previous = await idempotency.claim(tx, caller.apiKeyId, idempotencyKey, fingerprint);
        if (previous) return answerAgain(previous);
      }
      const refused = await usage.reserve(tx, caller, period, videos.length);
      if (refused) throw new AppError('monthly_limit_reached', `This request would exceed the limit of ${refused.exceeded} videos per month`);
      await repository.insert(tx, videos);
      await options.onCreated?.(tx, videos.map(({ state }) => state.id));
      const created = videos.map(({ state }): CreatedVideo => ({
        id: state.id, template: state.templateId, format: state.ratio, status: 'queued', test: state.watermark, createdAt: state.createdAt.toISOString(),
      }));
      if (idempotencyKey !== undefined) await idempotency.saveResponse(tx, caller.apiKeyId, idempotencyKey, created);
      return { videos: created, replayed: false };
    });

    // The videos are safely stored. If Redis is down now, the worker's sweep queues them later.
    if (!result.replayed) await queue.add(result.videos.map((video) => video.id)).catch(onEnqueueError);
    return result;
  }
}
