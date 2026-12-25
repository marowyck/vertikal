import { AppError } from '../../../shared/errors.ts';
import type { ObjectStorage } from '../../../shared/object-storage.ts';
import type { AspectRatio, TemplateRegistry } from '../../catalog/index.ts';
import type { Video } from '../domain/video.ts';
import type { ListVideos, VideoFilters } from './list-videos.ts';
import type { VideoRepository } from './ports.ts';
import type { VideoView } from './video-view.ts';

/** What people need on top of what programs do: names, a copy of the request, and a file that downloads. */
export class PanelVideos {
  readonly #videos: VideoRepository;
  readonly #listVideos: ListVideos;
  readonly #templates: TemplateRegistry;
  readonly #storage: ObjectStorage;

  constructor(videos: VideoRepository, listVideos: ListVideos, templates: TemplateRegistry, storage: ObjectStorage) {
    this.#videos = videos;
    this.#listVideos = listVideos;
    this.#templates = templates;
    this.#storage = storage;
  }

  async list(clientId: string, filters: VideoFilters): Promise<{ videos: (VideoView & { title: string | null })[]; nextCursor: string | null }> {
    const { page, videos, nextCursor } = await this.#listVideos.page(clientId, filters, true);
    return { videos: videos.map((view, index) => ({ ...view, title: this.#titleOf(page[index]!) })), nextCursor };
  }

  /** Null once the data was erased, or when the template changed so much that it no longer reads it. */
  #titleOf({ state }: Video): string | null {
    const template = this.#templates.find(state.templateId);
    if (state.erasedAt || !template?.title) return null;
    try {
      return template.title(state.data) ?? null;
    } catch {
      return null;
    }
  }

  async #find(clientId: string, id: string): Promise<Video> {
    const video = await this.#videos.findForClient(id, clientId);
    if (!video || video.state.erasedAt) throw new AppError('not_found', 'Video not found');
    return video;
  }

  /** To make another one like it. */
  async request(clientId: string, id: string): Promise<{ template: string; format: AspectRatio; data: unknown }> {
    const { state } = await this.#find(clientId, id);
    return { template: state.templateId, format: state.ratio, data: state.data };
  }

  /** An address that saves the file, named after the video. */
  async download(clientId: string, id: string, what: 'video' | 'cover'): Promise<string> {
    const video = await this.#find(clientId, id);
    const key = what === 'video' ? video.state.outputKey : video.state.posterKey;
    if (!key) throw new AppError('not_found', 'Video not found');
    const name = (this.#titleOf(video) ?? video.state.templateId).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60);
    return (await this.#storage.temporaryUrl(key, `${name}-${id.slice(0, 8)}.${what === 'video' ? 'mp4' : 'jpg'}`, { save: true })).url;
  }
}
