/** Composition root: the one place where modules are wired to real infrastructure. */
import { tmpdir } from 'node:os';
import { Redis } from 'ioredis';
import { pino } from 'pino';
import { AccessRepository, RateLimiter, UsageLedger } from '../modules/access/index.ts';
import { loadTemplates } from '../modules/catalog/index.ts';
import { FetchMedia, SafeHttp, UrlPolicy } from '../modules/media/index.ts';
import { Webhooks } from '../modules/notifications/index.ts';
import {
  BullRenderQueue, CreateVideos, GetVideo, PostgresIdempotencyStore, PostgresVideoRepository, ProcessVideo, S3Storage,
} from '../modules/videos/index.ts';
import type { Config } from '../shared/config.ts';
import { SecretBox } from '../shared/crypto.ts';
import { Database } from '../shared/database.ts';

const MEGABYTE = 1024 * 1024;

export interface ContainerOptions {
  templatesDir?: string;
  queueName?: string;
  workDir?: string;
}

export async function createContainer(config: Config, options: ContainerOptions = {}) {
  const { templatesDir, queueName = 'vertikal-render', workDir = tmpdir() } = options;
  const log = pino({ level: config.LOG_LEVEL });
  const db = new Database(config.DATABASE_URL);
  // BullMQ requires null here: its blocking commands must not be given up.
  const redis = new Redis(config.REDIS_URL, { maxRetriesPerRequest: null });
  redis.on('error', (err: Error) => log.error({ err }, 'redis connection error'));

  const templates = await loadTemplates(templatesDir);
  const urls = new UrlPolicy(config.ALLOW_INTERNAL_HOSTS);
  const http = new SafeHttp(urls);
  const access = new AccessRepository(db.pool, new SecretBox(config.ENCRYPTION_KEY));
  const usage = new UsageLedger();
  const videos = new PostgresVideoRepository(db.pool);
  const storage = new S3Storage(config);
  const queue = new BullRenderQueue(redis, queueName);
  const webhooks = new Webhooks({
    db: db.pool,
    secretOf: (clientId) => access.webhookSecret(clientId),
    post: (...parameters) => http.post(...parameters),
  });
  const media = new FetchMedia(http, {
    maxImageBytes: config.MAX_IMAGE_MB * MEGABYTE,
    maxAudioBytes: config.MAX_AUDIO_MB * MEGABYTE,
    maxPixels: config.MAX_IMAGE_MEGAPIXELS * 1_000_000,
    timeoutMs: config.DOWNLOAD_TIMEOUT_SECONDS * 1000,
  });

  return {
    config, log, db, redis, templates, access, storage, queue, queueName, videos, webhooks, workDir,
    limiter: new RateLimiter(redis, queueName),
    createVideos: new CreateVideos({
      db, templates, urls, usage, videos, queue, idempotency: new PostgresIdempotencyStore(),
      onEnqueueError: (err) => log.error({ err }, 'could not queue videos; the worker sweep will'),
    }),
    getVideo: new GetVideo(videos, storage),
    processVideo: new ProcessVideo({
      db, templates, videos, storage, media, usage, webhooks, workDir, log, renderTimeoutMs: config.RENDER_TIMEOUT_SECONDS * 1000,
      ...(templatesDir ? { templatesDir } : {}),
    }),
    async close() {
      await queue.close();
      await http.close();
      redis.disconnect();
      await db.close();
    },
  };
}

export type Container = Awaited<ReturnType<typeof createContainer>>;
