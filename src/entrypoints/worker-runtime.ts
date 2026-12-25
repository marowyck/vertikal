import { readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { createPreviewWorker, createRenderWorker, WORK_PREFIX } from '../modules/videos/index.ts';
import type { Container } from './container.ts';

const POLL_MS = 1_000;
const SWEEP_MS = 30_000;
const ERASE_MS = 60_000;
const QUEUED_GRACE_SECONDS = 30;

/** Runs `task` again and again, one at a time, until stopped. */
function every(ms: number, task: () => Promise<unknown>, onError: (error: unknown) => void) {
  let stopped = false;
  let wake = () => {};
  const running = (async () => {
    while (!stopped) {
      await task().catch(onError);
      await new Promise<void>((resolve) => {
        wake = resolve;
        setTimeout(resolve, ms).unref();
      });
    }
  })();
  return async () => {
    stopped = true;
    wake();
    await running;
  };
}

export async function startWorker(container: Container) {
  const { config, log, redis, queue, queueName, videos, previewQueueName, processVideo, processPreview, eraseVideos, webhooks, workDir, accounts, makeThumbnails } = container;
  const renderLimit = config.RENDER_TIMEOUT_SECONDS + config.DOWNLOAD_TIMEOUT_SECONDS + 60;

  // Folders left behind by a worker that was killed.
  for (const name of await readdir(workDir)) {
    if (!name.startsWith(WORK_PREFIX)) continue;
    const path = join(workDir, name);
    const age = Date.now() - (await stat(path).catch(() => ({ mtimeMs: Date.now() }))).mtimeMs;
    if (age > renderLimit * 1000) await rm(path, { recursive: true, force: true });
  }

  const worker = createRenderWorker(redis, config.RENDER_CONCURRENCY, (id) => processVideo.execute(id), queueName);
  worker.on('error', (err) => log.error({ err }, 'render worker error'));
  const previews = createPreviewWorker(redis, config.PREVIEW_CONCURRENCY, (job) => processPreview.execute(job), previewQueueName);
  previews.on('error', (err) => log.error({ err }, 'preview worker error'));
  const stopErasing = every(ERASE_MS, () => Promise.all([eraseVideos.sweep(), accounts.sweep(), container.forgetEmptyBatches(), container.clientDesk.eraseClosed()]), (err) => log.error({ err }, 'erase sweep error'));
  const stopWebhooks = every(POLL_MS, () => webhooks.deliverDue(), (err) => log.error({ err }, 'webhook delivery error'));
  const stopThumbnails = every(POLL_MS, () => makeThumbnails.execute(), (err) => log.error({ err }, 'thumbnail error'));
  const stopSweep = every(
    SWEEP_MS,
    async () => {
      const ids = await videos.findStranded(QUEUED_GRACE_SECONDS, renderLimit);
      if (ids.length > 0) await queue.add(ids);
    },
    (err) => log.error({ err }, 'sweep error'),
  );
  log.info({ concurrency: config.RENDER_CONCURRENCY }, 'worker started');

  return async function stop() {
    // Waits for the video being rendered.
    await Promise.all([worker.close(), previews.close(), stopWebhooks(), stopSweep(), stopErasing(), stopThumbnails()]);
  };
}
