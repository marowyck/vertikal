import { AppError } from '../../../shared/errors.ts';
import type { VideoFailure, VideoStatus } from '../domain/video.ts';
import type { VideoRepository, VideoStorage } from './ports.ts';

export interface VideoView {
  id: string;
  template: string;
  status: VideoStatus;
  progress: number;
  test: boolean;
  error: VideoFailure | null;
  url: string | null;
  urlExpiresAt: string | null;
  createdAt: string;
  finishedAt: string | null;
}

export class GetVideo {
  readonly #videos: VideoRepository;
  readonly #storage: VideoStorage;

  constructor(videos: VideoRepository, storage: VideoStorage) {
    this.#videos = videos;
    this.#storage = storage;
  }

  async execute(clientId: string, id: string): Promise<VideoView> {
    const video = await this.#videos.findForClient(id, clientId);
    if (!video) throw new AppError('not_found', 'Video not found');
    const { state } = video;
    const link = state.outputKey ? await this.#storage.temporaryUrl(state.outputKey, `${state.templateId}-${id}.mp4`) : undefined;
    return {
      id, template: state.templateId, status: state.status, progress: state.progress, test: state.watermark, error: state.error,
      url: link?.url ?? null, urlExpiresAt: link?.expiresAt.toISOString() ?? null,
      createdAt: state.createdAt.toISOString(), finishedAt: state.finishedAt?.toISOString() ?? null,
    };
  }
}
