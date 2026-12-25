import { AppError, type ErrorCode } from '../../../shared/errors.ts';
import type { Caller } from '../../access/index.ts';
import type { AspectRatio } from '../../catalog/index.ts';
import type { PreviewQueue } from './ports.ts';
import type { RequestValidator, VideoRequest } from './request-validator.ts';

export interface PreviewImage {
  scene: string;
  /** Moment of the video, in seconds. */
  second: number;
  /** JPEG as a data URL. */
  image: string;
}

export interface PreviewView {
  template: string;
  format: AspectRatio;
  test: boolean;
  durationSeconds: number;
  images: PreviewImage[];
}

export type PreviewOutcome = { durationSeconds: number; images: PreviewImage[] } | { error: { code: ErrorCode; message: string } };

/** One picture per scene, drawn by the worker while the client waits. Nothing is stored or counted. */
export class PreviewVideo {
  readonly #validator: RequestValidator;
  readonly #queue: PreviewQueue;
  readonly #timeoutMs: number;

  constructor(validator: RequestValidator, queue: PreviewQueue, timeoutMs: number) {
    this.#validator = validator;
    this.#queue = queue;
    this.#timeoutMs = timeoutMs;
  }

  async execute(caller: Caller, request: VideoRequest): Promise<PreviewView> {
    const [{ template, data, format = '9:16' }] = (await this.#validator.validate(caller.clientId, [request], false)) as [VideoRequest];
    const test = caller.mode === 'test';
    const outcome = await this.#queue.run({ clientId: caller.clientId, templateId: template, data, ratio: format, watermark: test }, this.#timeoutMs);
    if (!outcome) throw new AppError('preview_unavailable', 'The preview took too long. Try again in a moment');
    if ('error' in outcome) throw new AppError(outcome.error.code, outcome.error.message);
    return { template, format, test, ...outcome };
  }
}
