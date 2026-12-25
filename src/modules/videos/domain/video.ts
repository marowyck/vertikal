import type { AspectRatio } from '../../catalog/index.ts';

export const VIDEO_STATUSES = ['queued', 'rendering', 'ready', 'failed'] as const;
export type VideoStatus = (typeof VIDEO_STATUSES)[number];

export interface VideoFailure {
  code: string;
  message: string;
}

export interface VideoState {
  id: string;
  clientId: string;
  apiKeyId: string;
  templateId: string;
  data: unknown;
  ratio: AspectRatio;
  watermark: boolean;
  webhookUrl: string | null;
  /** Month whose limit this video used, needed to give it back. */
  usagePeriod: string;
  status: VideoStatus;
  progress: number;
  attempts: number;
  outputKey: string | null;
  posterKey: string | null;
  error: VideoFailure | null;
  createdAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
  /** When files and submitted data were removed. */
  erasedAt: Date | null;
  /** When the client deleted it. */
  deletedAt: Date | null;
}

export type NewVideo = Pick<
  VideoState, 'id' | 'clientId' | 'apiKeyId' | 'templateId' | 'data' | 'ratio' | 'watermark' | 'webhookUrl' | 'usagePeriod' | 'createdAt'
>;

export const MAX_ATTEMPTS = 3;

/** queued -> rendering -> ready | failed. A finished video never changes again, except to be erased. */
export class Video {
  readonly state: Readonly<VideoState>;

  private constructor(state: VideoState) {
    this.state = state;
  }

  static create(input: NewVideo): Video {
    return new Video({
      ...input, status: 'queued', progress: 0, attempts: 0, outputKey: null, posterKey: null, error: null,
      startedAt: null, finishedAt: null, erasedAt: null, deletedAt: null,
    });
  }

  static restore(state: VideoState): Video {
    return new Video(state);
  }

  get isFinished(): boolean {
    return this.state.status === 'ready' || this.state.status === 'failed' || this.state.deletedAt !== null;
  }

  get canRetry(): boolean {
    return !this.isFinished && this.state.attempts < MAX_ATTEMPTS;
  }

  /** Also accepts a video already rendering: its worker may have died. */
  startRendering(now: Date): Video {
    this.#assertOpen('start');
    return new Video({ ...this.state, status: 'rendering', progress: 0, attempts: this.state.attempts + 1, startedAt: now });
  }

  complete(outputKey: string, now: Date, posterKey: string | null = null): Video {
    this.#assertRendering('complete');
    return new Video({ ...this.state, status: 'ready', progress: 100, outputKey, posterKey, finishedAt: now });
  }

  fail(error: VideoFailure, now: Date): Video {
    this.#assertOpen('fail');
    return new Video({ ...this.state, status: 'failed', error, finishedAt: now });
  }

  /** Forgets what the client sent. The file keys stay until the storage confirms the removal. */
  erase(now: Date): Video {
    if (!this.isFinished) throw new Error(`Cannot erase a video that is ${this.state.status}`);
    return new Video({ ...this.state, data: {}, webhookUrl: null, erasedAt: this.state.erasedAt ?? now });
  }

  /** Also cancels a video still in the queue. */
  delete(now: Date): Video {
    if (this.state.status === 'rendering') throw new Error('Cannot delete a video that is rendering');
    return new Video({ ...this.state, deletedAt: now }).erase(now);
  }

  #assertOpen(action: string): void {
    if (this.isFinished) throw new Error(`Cannot ${action} a video that is ${this.state.status}`);
  }

  #assertRendering(action: string): void {
    if (this.state.status !== 'rendering') throw new Error(`Cannot ${action} a video that is ${this.state.status}`);
  }
}
