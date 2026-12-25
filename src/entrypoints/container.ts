/** Composition root: the one place where modules are wired to real infrastructure. */
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Redis } from 'ioredis';
import { pino } from 'pino';
import { AccessRepository, RateLimiter, UsageLedger } from '../modules/access/index.ts';
import { AccountsRepository, type Mailer, SignIn, SmtpMailer, Team } from '../modules/accounts/index.ts';
import { BrandBook, BrandRepository } from '../modules/brands/index.ts';
import { loadTemplates } from '../modules/catalog/index.ts';
import { FileLibrary, FileRepository, MakeThumbnails, MediaRules } from '../modules/files/index.ts';
import { FetchMedia, SafeHttp, UrlPolicy } from '../modules/media/index.ts';
import { ClientDesk, ClientsRepository, HistoryRepository } from '../modules/operations/index.ts';
import { Webhooks } from '../modules/notifications/index.ts';
import {
  Batches, BullRenderQueue, CreateVideos, EraseVideos, GetVideo, ListVideos, PostgresBatchRepository, PostgresIdempotencyStore, PostgresVideoRepository, PanelVideos, PreviewVideo,
  ProcessPreview, ProcessVideo, RedisPreviewQueue, RequestValidator, WORK_PREFIX,
} from '../modules/videos/index.ts';
import type { Config } from '../shared/config.ts';
import { SecretBox } from '../shared/crypto.ts';
import { Database } from '../shared/database.ts';
import { S3Storage } from '../shared/object-storage.ts';

const MEGABYTE = 1024 * 1024;

export interface ContainerOptions {
  templatesDir?: string;
  queueName?: string;
  workDir?: string;
  mailer?: Mailer;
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
  const previewQueueName = `${queueName}-preview`;
  const previewQueue = new RedisPreviewQueue(redis, previewQueueName);
  const files = new FileRepository(db.pool);
  const mediaRules = new MediaRules(files, urls);
  const brandRepository = new BrandRepository(db.pool);
  const brands = new BrandBook({ db, brands: brandRepository, mediaRules });
  const validator = new RequestValidator(templates, urls, mediaRules, brands);
  const webhooks = new Webhooks({
    db: db.pool,
    secretOf: (clientId) => access.webhookSecret(clientId),
    post: (...parameters) => http.post(...parameters),
  });
  const limits = {
    maxImageBytes: config.MAX_IMAGE_MB * MEGABYTE,
    maxAudioBytes: config.MAX_AUDIO_MB * MEGABYTE,
    maxPixels: config.MAX_IMAGE_MEGAPIXELS * 1_000_000,
    timeoutMs: config.DOWNLOAD_TIMEOUT_SECONDS * 1000,
  };
  const fileLibrary = new FileLibrary({
    db, files, storage, limits, maxBytesPerClient: config.FILES_MB_PER_CLIENT * MEGABYTE,
    usedBy: async (clientId, reference) => ((await videos.needsFile(clientId, reference)) ? 'video' : (await brandRepository.usesFile(clientId, reference)) ? 'brand' : undefined),
    onStorageError: (err) => log.error({ err }, 'could not remove a file'),
  });
  const media = new FetchMedia(http, limits, fileLibrary);

  const smtp = config.SMTP_URL ? new SmtpMailer(config.SMTP_URL, config.MAIL_FROM) : undefined;
  const accounts = new AccountsRepository(db.pool);
  const signIn = new SignIn({ db, accounts, mailer: options.mailer ?? smtp, publicUrl: config.PUBLIC_URL });
  const team = new Team({ db, accounts, signIn, clientName: (id) => access.clientName(id) });

  const batchRepository = new PostgresBatchRepository(db.pool);
  const createVideos = new CreateVideos({
    db, validator, usage, videos, queue, idempotency: new PostgresIdempotencyStore(db.pool),
    onEnqueueError: (err) => log.error({ err }, 'could not queue videos; the worker sweep will'),
  });
  const listVideos = new ListVideos(videos, storage);

  const eraseVideos = new EraseVideos({
    db, videos, storage, usage, retentionDays: config.VIDEO_RETENTION_DAYS,
    onStorageError: (err) => log.error({ err }, 'could not remove files; the worker sweep will try again'),
  });
  const history = new HistoryRepository(db.pool);
  const clientDesk = new ClientDesk({
    clients: new ClientsRepository(db.pool), history, access, accounts, signIn, team,
    erasers: [
      (id) => eraseVideos.deleteAll(id),
      // Brands and videos no longer need them.
      async (id) => {
        await brandRepository.deleteAll(id);
        await fileLibrary.deleteAll(id);
        await batchRepository.deleteAll(id);
        return true;
      },
    ],
  });

  return {
    config, log, db, redis, templates, access, storage, queue, queueName, previewQueueName, videos, usage, webhooks, workDir,
    accounts, signIn, team, brands, fileLibrary,
    makeThumbnails: new MakeThumbnails(files, storage, join(workDir, WORK_PREFIX)),
    limiter: new RateLimiter(redis, queueName),
    createVideos,
    batches: new Batches(batchRepository, createVideos, validator, templates, storage),
    forgetEmptyBatches: () => batchRepository.forgetEmpty(),
    getVideo: new GetVideo(videos, storage),
    listVideos,
    panelVideos: new PanelVideos(videos, listVideos, templates, storage),
    eraseVideos,
    history,
    clientDesk,
    previewVideo: new PreviewVideo(validator, previewQueue, config.PREVIEW_TIMEOUT_SECONDS * 1000),
    processPreview: new ProcessPreview({
      templates, media, workDir, log, timeoutMs: config.PREVIEW_TIMEOUT_SECONDS * 1000, ...(templatesDir ? { templatesDir } : {}),
    }),
    processVideo: new ProcessVideo({
      db, templates, videos, storage, media, usage, webhooks, workDir, log, renderTimeoutMs: config.RENDER_TIMEOUT_SECONDS * 1000,
      ...(templatesDir ? { templatesDir } : {}),
    }),
    async close() {
      await Promise.all([queue.close(), previewQueue.close()]);
      smtp?.close();
      await http.close();
      redis.disconnect();
      await db.close();
    },
  };
}

export type Container = Awaited<ReturnType<typeof createContainer>>;
