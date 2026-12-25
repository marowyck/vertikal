import type { AspectRatio } from '../../catalog/index.ts';
import type { Video, VideoFailure, VideoStatus } from '../domain/video.ts';
import type { VideoStorage } from './ports.ts';

/** What a client sees of a video. */
export interface VideoView {
  id: string;
  template: string;
  format: AspectRatio;
  status: VideoStatus;
  progress: number;
  test: boolean;
  error: VideoFailure | null;
  url: string | null;
  posterUrl: string | null;
  urlExpiresAt: string | null;
  createdAt: string;
  finishedAt: string | null;
  erasedAt: string | null;
}

export async function viewOf({ state }: Video, storage: VideoStorage): Promise<VideoView> {
  const link = (key: string | null, extension: string) =>
    key && !state.erasedAt ? storage.temporaryUrl(key, `${state.templateId}-${state.id}.${extension}`) : undefined;
  const [video, poster] = await Promise.all([link(state.outputKey, 'mp4'), link(state.posterKey, 'jpg')]);
  return {
    id: state.id, template: state.templateId, format: state.ratio, status: state.status, progress: state.progress, test: state.watermark,
    error: state.error, url: video?.url ?? null, posterUrl: poster?.url ?? null, urlExpiresAt: video?.expiresAt.toISOString() ?? null,
    createdAt: state.createdAt.toISOString(), finishedAt: state.finishedAt?.toISOString() ?? null, erasedAt: state.erasedAt?.toISOString() ?? null,
  };
}
