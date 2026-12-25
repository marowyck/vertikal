import type { Readable } from 'node:stream';
import yazl from 'yazl';
import { AppError, type FieldError } from '../../../shared/errors.ts';
import type { ObjectStorage } from '../../../shared/object-storage.ts';
import type { Caller } from '../../access/index.ts';
import type { TemplateRegistry } from '../../catalog/index.ts';
import type { CreatedVideo, CreateVideos } from './create-videos.ts';
import type { BatchRepository, BatchView } from './ports.ts';
import type { RequestValidator, VideoRequest } from './request-validator.ts';
import { fileNameOf, titleOf } from './video-title.ts';

/** Rows of one spreadsheet. */
export const MAX_BATCH_TOTAL = 500;

/** Videos asked for together. They arrive in parts, each safe to send again, and leave in one ZIP file. */
export class Batches {
  readonly #batches: BatchRepository;
  readonly #createVideos: CreateVideos;
  readonly #validator: RequestValidator;
  readonly #templates: TemplateRegistry;
  readonly #storage: ObjectStorage;

  constructor(batches: BatchRepository, createVideos: CreateVideos, validator: RequestValidator, templates: TemplateRegistry, storage: ObjectStorage) {
    this.#batches = batches;
    this.#createVideos = createVideos;
    this.#validator = validator;
    this.#templates = templates;
    this.#storage = storage;
  }

  /** Every problem of a part, before any video of the batch exists. */
  async check(clientId: string, videos: VideoRequest[]): Promise<FieldError[]> {
    try {
      await this.#validator.validate(clientId, videos, true);
      return [];
    } catch (error) {
      if (error instanceof AppError && error.fields) return error.fields;
      throw error;
    }
  }

  /** Opening the same batch again changes nothing. */
  async open(clientId: string, id: string, name: string, total: number): Promise<void> {
    if (!(await this.#batches.open({ id, clientId, name, total }))) throw new AppError('idempotency_conflict', 'This batch already exists with other contents');
  }

  /** The place in the batch is the idempotency key: the same part never makes videos twice. */
  async add(caller: Caller, id: string, offset: number, videos: VideoRequest[]): Promise<CreatedVideo[]> {
    const total = await this.#batches.totalOf(id, caller.clientId);
    if (total === undefined) throw new AppError('not_found', 'Batch not found');
    if (offset + videos.length > total) throw new AppError('validation_failed', 'There are more videos than the batch was opened for');
    const created = await this.#createVideos.execute(caller, videos, {
      batch: true, idempotencyKey: `batch:${id}:${offset}`, onCreated: (tx, ids) => this.#batches.place(tx, id, ids, offset),
    });
    return created.videos;
  }

  list(clientId: string): Promise<BatchView[]> {
    return this.#batches.list(clientId, 20);
  }

  async get(clientId: string, id: string): Promise<BatchView> {
    const batch = await this.#batches.find(id, clientId);
    if (!batch) throw new AppError('not_found', 'Batch not found');
    return batch;
  }

  /** The videos that are ready, in the order of the spreadsheet. Each is only opened when its turn comes. */
  async zip(clientId: string, id: string): Promise<{ name: string; stream: Readable }> {
    const { name } = await this.get(clientId, id);
    const videos = await this.#batches.readyVideos(id, clientId);
    if (videos.length === 0) throw new AppError('not_found', 'No video of this batch is ready');
    const zip = new yazl.ZipFile();
    const stream = zip.outputStream as Readable;
    zip.on('error', (error: Error) => stream.destroy(error));
    let open: Readable | undefined;
    stream.on('close', () => open?.destroy());
    for (const video of videos) {
      const title = fileNameOf(titleOf(this.#templates, video.templateId, video.data) ?? video.templateId);
      // MP4 is compressed already.
      zip.addReadStreamLazy(`${String(video.position + 1).padStart(3, '0')}-${title}.mp4`, { compress: false }, (done) => {
        if (stream.destroyed) return;
        this.#storage.stream(video.outputKey).then((source) => {
          open = source;
          if (stream.destroyed) source.destroy();
          else done(null, source);
        }, (error: Error) => stream.destroy(error));
      });
    }
    zip.end();
    return { name: `${fileNameOf(name) || 'videos'}.zip`, stream };
  }
}
