import { decodeCursor, encodeCursor } from '../../../shared/cursor.ts';
import type { VideoStatus } from '../domain/video.ts';
import type { VideoRepository, VideoStorage } from './ports.ts';
import { type VideoView, viewOf } from './video-view.ts';

export interface VideoFilters {
  status?: VideoStatus | undefined;
  template?: string | undefined;
  batch?: string | undefined;
  limit: number;
  cursor?: string | undefined;
}

export class ListVideos {
  readonly #videos: VideoRepository;
  readonly #storage: VideoStorage;

  constructor(videos: VideoRepository, storage: VideoStorage) {
    this.#videos = videos;
    this.#storage = storage;
  }

  /** Newest first. Pages start after a given video, so new videos never shift them. */
  async execute(clientId: string, filters: VideoFilters): Promise<{ videos: VideoView[]; nextCursor: string | null }> {
    const { videos, nextCursor } = await this.page(clientId, filters);
    return { videos, nextCursor };
  }

  /** The same, together with the videos themselves. */
  async page(clientId: string, { status, template, batch, limit, cursor }: VideoFilters, withData = false) {
    const after = cursor === undefined ? undefined : decodeCursor(cursor);
    const found = await this.#videos.listForClient(clientId, { status, templateId: template, batchId: batch, after, limit: limit + 1, withData });
    const page = found.slice(0, limit);
    return {
      page,
      videos: await Promise.all(page.map((video) => viewOf(video, this.#storage))),
      nextCursor: found.length > limit ? encodeCursor(page.at(-1)!.state) : null,
    };
  }
}
