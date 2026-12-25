import { AppError } from '../../../shared/errors.ts';
import type { VideoStatus } from '../domain/video.ts';
import type { PagePosition, VideoRepository, VideoStorage } from './ports.ts';
import { type VideoView, viewOf } from './video-view.ts';

export interface VideoFilters {
  status?: VideoStatus | undefined;
  template?: string | undefined;
  limit: number;
  cursor?: string | undefined;
}

const encode = ({ createdAt, id }: PagePosition) => Buffer.from(`${createdAt.toISOString()} ${id}`).toString('base64url');

function decode(cursor: string): PagePosition {
  const [, createdAt, id] = /^(\S{24}) ([0-9a-f-]{36})$/.exec(Buffer.from(cursor, 'base64url').toString()) ?? [];
  const date = new Date(createdAt ?? '');
  if (!id || Number.isNaN(date.getTime())) {
    throw new AppError('validation_failed', 'Some fields are invalid', [{ path: 'cursor', message: 'Must be the nextCursor of a previous page' }]);
  }
  return { createdAt: date, id };
}

export class ListVideos {
  readonly #videos: VideoRepository;
  readonly #storage: VideoStorage;

  constructor(videos: VideoRepository, storage: VideoStorage) {
    this.#videos = videos;
    this.#storage = storage;
  }

  /** Newest first. Pages start after a given video, so new videos never shift them. */
  async execute(clientId: string, { status, template, limit, cursor }: VideoFilters): Promise<{ videos: VideoView[]; nextCursor: string | null }> {
    const after = cursor === undefined ? undefined : decode(cursor);
    const found = await this.#videos.listForClient(clientId, { status, templateId: template, after, limit: limit + 1 });
    const page = found.slice(0, limit);
    return {
      videos: await Promise.all(page.map((video) => viewOf(video, this.#storage))),
      nextCursor: found.length > limit ? encode(page.at(-1)!.state) : null,
    };
  }
}
