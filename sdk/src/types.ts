import type { TemplateData, TemplateId } from './templates.ts';

export type VideoFormat = '9:16' | '4:5' | '1:1';
export type VideoStatus = 'queued' | 'rendering' | 'ready' | 'failed';

/** The fields of `data` follow from `template`. */
export type VideoRequest = {
  [Id in TemplateId]: {
    template: Id;
    data: TemplateData[Id];
    /** `9:16` when missing. */
    format?: VideoFormat;
    /** Public https address that receives a signed POST when the video is ready or fails. */
    webhookUrl?: string;
  };
}[TemplateId];

export type PreviewRequest = VideoRequest extends infer Request ? (Request extends unknown ? Omit<Request, 'webhookUrl'> : never) : never;

export interface CreatedVideo {
  id: string;
  template: string;
  format: VideoFormat;
  status: 'queued';
  /** Made with a test key, so it carries a watermark. */
  test: boolean;
  createdAt: string;
}

export interface Video {
  id: string;
  template: string;
  format: VideoFormat;
  status: VideoStatus;
  /** 0 to 100. */
  progress: number;
  test: boolean;
  error: { code: string; message: string } | null;
  /** Temporary link to the MP4. Ask again for a fresh one. */
  url: string | null;
  posterUrl: string | null;
  urlExpiresAt: string | null;
  createdAt: string;
  finishedAt: string | null;
  /** When the retention time ended and the files were removed. */
  erasedAt: string | null;
}

export type ReadyVideo = Video & { status: 'ready'; url: string; posterUrl: string | null; urlExpiresAt: string };

export interface Preview {
  template: string;
  format: VideoFormat;
  test: boolean;
  durationSeconds: number;
  /** `image` is a JPEG as a data URL. */
  images: { scene: string; second: number; image: string }[];
}

export interface Usage {
  month: string;
  used: number;
  limit: number;
  remaining: number;
  resetsAt: string;
  requestsPerMinute: number;
  test: boolean;
}

export interface WebhookEvent {
  id: string;
  event: 'video.ready' | 'video.failed';
  createdAt: string;
  data: { id: string; template: string; format: VideoFormat; status: 'ready' | 'failed'; test: boolean; error: Video['error'] };
}
