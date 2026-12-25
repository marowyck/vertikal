import type { PagePosition } from '../../../shared/cursor.ts';
import type { Transaction } from '../../../shared/database.ts';
import type { ObjectStorage } from '../../../shared/object-storage.ts';
import type { AspectRatio } from '../../catalog/index.ts';
import type { Video, VideoStatus } from '../domain/video.ts';
import type { PreviewOutcome } from './preview-video.ts';

export interface VideoQuery {
  status: VideoStatus | undefined;
  templateId: string | undefined;
  batchId?: string | undefined;
  after: PagePosition | undefined;
  limit: number;
  /** Also reads what the client sent, which may be long. */
  withData?: boolean;
}

export interface VideoRepository {
  insert(tx: Transaction, videos: Video[]): Promise<void>;
  /** The client is part of the query: a video of someone else simply does not exist. */
  findForClient(id: string, clientId: string): Promise<Video | undefined>;
  /** Newest first, without the submitted data. */
  listForClient(clientId: string, query: VideoQuery): Promise<Video[]>;
  /** Locks the row until the transaction ends. */
  findForUpdate(tx: Transaction, id: string): Promise<Video | undefined>;
  save(tx: Transaction, video: Video): Promise<void>;
  saveProgress(id: string, attempt: number, progress: number): Promise<void>;
  /** Videos that should have a job by now: queued for a while, or rendering for longer than allowed. */
  findStranded(queuedSeconds: number, renderingSeconds: number): Promise<string[]>;
  /** Finished longer ago than the retention time, and not erased yet. */
  findExpired(days: number, limit: number): Promise<string[]>;
  /** Erased, but with files still in the storage. */
  findWithLeftoverFiles(limit: number): Promise<Video[]>;
  /** Of this client, not deleted yet and not being rendered. */
  findErasable(clientId: string, limit: number): Promise<string[]>;
  /** Whether anything the client sent, or was made from it, is still kept. */
  hasContent(clientId: string): Promise<boolean>;
  forgetFiles(id: string): Promise<void>;
  /** Whether a video still to be made mentions this file. */
  needsFile(clientId: string, reference: string): Promise<boolean>;
}

export interface BatchView {
  id: string;
  name: string;
  /** Rows confirmed. Smaller numbers below mean that the sending stopped halfway. */
  total: number;
  created: number;
  ready: number;
  failed: number;
  active: number;
  createdAt: Date;
}

export interface BatchVideo {
  id: string;
  templateId: string;
  data: unknown;
  outputKey: string;
  position: number;
}

export interface BatchRepository {
  /** False when the id is taken by a batch of someone else, or of another size. */
  open(batch: { id: string; clientId: string; name: string; total: number }): Promise<boolean>;
  totalOf(id: string, clientId: string): Promise<number | undefined>;
  place(tx: Transaction, id: string, videoIds: string[], offset: number): Promise<void>;
  list(clientId: string, limit: number): Promise<BatchView[]>;
  find(id: string, clientId: string): Promise<BatchView | undefined>;
  readyVideos(id: string, clientId: string): Promise<BatchVideo[]>;
  /** Batches, and answers and webhooks already sent, which repeat parts of videos. */
  deleteAll(clientId: string): Promise<void>;
  /** Names of spreadsheets go away with the last of their videos. */
  forgetEmpty(): Promise<void>;
}

export interface IdempotencyStore {
  /** What a finished request with this key answered. */
  find(apiKeyId: string, key: string): Promise<{ fingerprint: string; response: unknown } | undefined>;
  /** Claims the key, or returns what the first request with it left behind. */
  claim(tx: Transaction, apiKeyId: string, key: string, fingerprint: string): Promise<{ fingerprint: string; response: unknown } | undefined>;
  saveResponse(tx: Transaction, apiKeyId: string, key: string, response: unknown): Promise<void>;
}

export interface RenderQueue {
  /** Adding a video that already has a job does nothing. */
  add(videoIds: string[]): Promise<void>;
}

export type VideoStorage = Pick<ObjectStorage, 'upload' | 'remove' | 'temporaryUrl'>;

export interface PreviewJob {
  clientId: string;
  templateId: string;
  data: unknown;
  ratio: AspectRatio;
  watermark: boolean;
}

export interface PreviewQueue {
  /** Resolves to undefined when no worker answers in time. */
  run(job: PreviewJob, timeoutMs: number): Promise<PreviewOutcome | undefined>;
}
