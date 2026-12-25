import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Database } from '../../../shared/database.ts';
import type { UsageLedger } from '../../access/index.ts';
import { DEFAULT_TEMPLATES_DIR, type TemplateRegistry } from '../../catalog/index.ts';
import { type FetchMedia, MediaError } from '../../media/index.ts';
import type { Webhooks } from '../../notifications/index.ts';
import { RenderError, renderVideo } from '../../rendering/index.ts';
import type { Video, VideoFailure } from '../domain/video.ts';
import type { VideoRepository, VideoStorage } from './ports.ts';

export const WORK_PREFIX = 'vertikal-render-';

export interface ProcessVideoDependencies {
  db: Database;
  templates: TemplateRegistry;
  templatesDir?: string;
  videos: VideoRepository;
  storage: VideoStorage;
  media: FetchMedia;
  usage: UsageLedger;
  webhooks: Webhooks;
  workDir: string;
  renderTimeoutMs: number;
  log: { info(data: object, message: string): void; error(data: object, message: string): void };
}

/** What the client is told. Internal details stay in the log. */
function describeFailure(error: unknown): VideoFailure {
  if (error instanceof MediaError) return { code: error.code, message: error.message };
  if (error instanceof RenderError && error.code === 'render_timeout') return { code: error.code, message: error.message };
  return { code: 'render_failed', message: 'The video could not be rendered' };
}

const isRetryable = (error: unknown) => {
  if (error instanceof MediaError) return error.retryable;
  return !(error instanceof RenderError && error.code === 'render_timeout');
};

export class ProcessVideo {
  readonly #deps: ProcessVideoDependencies;

  constructor(deps: ProcessVideoDependencies) {
    this.#deps = deps;
  }

  /** Returns 'retry' when the attempt failed for a reason that may go away. */
  async execute(id: string): Promise<'done' | 'retry'> {
    const { log } = this.#deps;
    const video = await this.#start(id);
    if (!video) return 'done';
    const started = performance.now();
    try {
      const { outputKey, posterKey } = await this.#render(video);
      await this.#finish(video, (current) => current.complete(outputKey, new Date(), posterKey));
      log.info({ videoId: id, seconds: Number(((performance.now() - started) / 1000).toFixed(2)) }, 'video ready');
      return 'done';
    } catch (error) {
      const retry = isRetryable(error) && video.canRetry;
      log.error({ videoId: id, attempt: video.state.attempts, retry, err: error }, 'render attempt failed');
      if (retry) return 'retry';
      await this.#finish(video, (current) => current.fail(describeFailure(error), new Date()));
      return 'done';
    }
  }

  async #start(id: string): Promise<Video | undefined> {
    return this.#deps.db.transaction(async (tx) => {
      const video = await this.#deps.videos.findForUpdate(tx, id);
      if (!video || video.isFinished) return undefined;
      if (!video.canRetry) {
        // Every attempt ended with the worker dying: stop here instead of trying for ever.
        await this.#save(tx, video.fail({ code: 'render_failed', message: 'The video could not be rendered' }, new Date()));
        return undefined;
      }
      const rendering = video.startRendering(new Date());
      await this.#deps.videos.save(tx, rendering);
      return rendering;
    });
  }

  /** The attempt number works as a fence: a worker that lost its video to another cannot finish it. */
  async #finish(video: Video, change: (current: Video) => Video): Promise<void> {
    await this.#deps.db.transaction(async (tx) => {
      const current = await this.#deps.videos.findForUpdate(tx, video.state.id);
      if (!current || current.isFinished || current.state.attempts !== video.state.attempts) return;
      await this.#save(tx, change(current));
    });
  }

  /** Final state, refund and webhook are one transaction: none of them happens without the others, or twice. */
  async #save(tx: Parameters<VideoRepository['save']>[0], video: Video): Promise<void> {
    const { state } = video;
    await this.#deps.videos.save(tx, video);
    if (state.status === 'failed') await this.#deps.usage.refund(tx, state.apiKeyId, state.usagePeriod);
    if (state.webhookUrl) {
      await this.#deps.webhooks.schedule(tx, {
        clientId: state.clientId, videoId: state.id, url: state.webhookUrl, event: `video.${state.status}`,
        // No download link here: it expires, and a retry may arrive a day later.
        data: { id: state.id, template: state.templateId, format: state.ratio, status: state.status, test: state.watermark, error: state.error },
      });
    }
  }

  async #render({ state }: Video): Promise<{ outputKey: string; posterKey: string }> {
    const { templates, templatesDir = DEFAULT_TEMPLATES_DIR, videos, storage, media, workDir, renderTimeoutMs, log } = this.#deps;
    const template = templates.find(state.templateId);
    if (!template) throw new RenderError('render_failed', `Template ${state.templateId} no longer exists`);
    const directory = await mkdtemp(join(workDir, WORK_PREFIX));
    try {
      const files = await media.execute(state.clientId, template.media(state.data), directory);
      const output = join(directory, 'video.mp4');
      const poster = join(directory, 'poster.jpg');
      await renderVideo(
        { templatesDir, templateId: template.id, data: state.data, ...files, watermark: state.watermark, ratio: state.ratio, output, poster },
        {
          timeoutMs: renderTimeoutMs,
          onProgress: (percent) => {
            // 100 is only reported once the file can be downloaded.
            videos.saveProgress(state.id, state.attempts, Math.min(percent, 99))
              .catch((err: unknown) => log.error({ videoId: state.id, err }, 'could not save progress'));
          },
        },
      );
      const key = `videos/${state.clientId}/${state.id}`;
      const [outputKey, posterKey] = [`${key}.mp4`, `${key}.jpg`];
      await Promise.all([storage.upload(outputKey, output, 'video/mp4'), storage.upload(posterKey, poster, 'image/jpeg')]);
      return { outputKey, posterKey };
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }
}
