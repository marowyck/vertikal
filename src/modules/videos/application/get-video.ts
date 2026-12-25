import { AppError } from '../../../shared/errors.ts';
import type { VideoRepository, VideoStorage } from './ports.ts';
import { type VideoView, viewOf } from './video-view.ts';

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
    return viewOf(video, this.#storage);
  }
}
