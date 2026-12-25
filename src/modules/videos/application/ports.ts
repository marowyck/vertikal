import type { Transaction } from '../../../shared/database.ts';
import type { Video } from '../domain/video.ts';

export interface VideoRepository {
  insert(tx: Transaction, videos: Video[]): Promise<void>;
  /** The client is part of the query: a video of someone else simply does not exist. */
  findForClient(id: string, clientId: string): Promise<Video | undefined>;
  /** Locks the row until the transaction ends. */
  findForUpdate(tx: Transaction, id: string): Promise<Video | undefined>;
  save(tx: Transaction, video: Video): Promise<void>;
  saveProgress(id: string, attempt: number, progress: number): Promise<void>;
  /** Videos that should have a job by now: queued for a while, or rendering for longer than allowed. */
  findStranded(queuedSeconds: number, renderingSeconds: number): Promise<string[]>;
}

export interface IdempotencyStore {
  /** Claims the key, or returns what the first request with it left behind. */
  claim(tx: Transaction, apiKeyId: string, key: string, fingerprint: string): Promise<{ fingerprint: string; response: unknown } | undefined>;
  saveResponse(tx: Transaction, apiKeyId: string, key: string, response: unknown): Promise<void>;
}

export interface RenderQueue {
  /** Adding a video that already has a job does nothing. */
  add(videoIds: string[]): Promise<void>;
}

export interface VideoStorage {
  upload(key: string, file: string): Promise<void>;
  temporaryUrl(key: string, downloadName: string): Promise<{ url: string; expiresAt: Date }>;
}
