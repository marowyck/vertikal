import type { Database } from '../../../shared/database.ts';
import { AppError } from '../../../shared/errors.ts';
import type { UsageLedger } from '../../access/index.ts';
import type { Video } from '../domain/video.ts';
import type { VideoRepository, VideoStorage } from './ports.ts';

export interface EraseVideosDependencies {
  db: Database;
  videos: VideoRepository;
  storage: VideoStorage;
  usage: UsageLedger;
  /** 0 keeps videos for ever. */
  retentionDays: number;
  onStorageError(error: unknown): void;
}

/**
 * Removes files and submitted data, at the client's request or when the retention time is over.
 * The database changes first; files that could not be removed right then are tried again by the sweep.
 */
export class EraseVideos {
  readonly #deps: EraseVideosDependencies;

  constructor(deps: EraseVideosDependencies) {
    this.#deps = deps;
  }

  /** A queued video is cancelled and does not count. One being rendered cannot be deleted. */
  async delete(clientId: string, id: string): Promise<void> {
    const { db, videos, usage, onStorageError } = this.#deps;
    const deleted = await db.transaction(async (tx) => {
      const video = await videos.findForUpdate(tx, id);
      if (!video || video.state.clientId !== clientId || video.state.deletedAt) throw new AppError('not_found', 'Video not found');
      if (video.state.status === 'rendering') {
        throw new AppError('video_rendering', 'This video is being rendered. Delete it once it is ready or has failed');
      }
      const next = video.delete(new Date());
      await videos.save(tx, next);
      if (video.state.status === 'queued') await usage.refund(tx, video.state.apiKeyId, video.state.usagePeriod);
      return next;
    });
    await this.#removeFiles(deleted).catch(onStorageError);
  }

  /** When the account is closed. True once nothing is left: a video being rendered has to finish first. */
  async deleteAll(clientId: string): Promise<boolean> {
    const { db, videos, usage, onStorageError } = this.#deps;
    let ids: string[];
    while ((ids = await videos.findErasable(clientId, 100)).length > 0) {
      for (const id of ids) {
        const deleted = await db.transaction(async (tx) => {
          const video = await videos.findForUpdate(tx, id);
          // Taken by a worker since the list was read. The next sweep finds it again.
          if (!video || video.state.deletedAt || video.state.status === 'rendering') return undefined;
          const next = video.delete(new Date());
          await videos.save(tx, next);
          if (video.state.status === 'queued') await usage.refund(tx, video.state.apiKeyId, video.state.usagePeriod);
          return next;
        });
        if (deleted) await this.#removeFiles(deleted).catch(onStorageError);
      }
    }
    return !(await videos.hasContent(clientId));
  }

  /** Erases what is past its time and finishes earlier removals. Returns how many videos were handled. */
  async sweep(limit = 100): Promise<number> {
    const { db, videos, retentionDays, onStorageError } = this.#deps;
    const expired = retentionDays > 0 ? await videos.findExpired(retentionDays, limit) : [];
    for (const id of expired) {
      await db.transaction(async (tx) => {
        const video = await videos.findForUpdate(tx, id);
        if (video && !video.state.erasedAt) await videos.save(tx, video.erase(new Date()));
      });
    }
    const leftovers = await videos.findWithLeftoverFiles(limit);
    for (const video of leftovers) await this.#removeFiles(video).catch(onStorageError);
    return leftovers.length;
  }

  async #removeFiles({ state }: Video): Promise<void> {
    const keys = [state.outputKey, state.posterKey].filter((key) => key !== null);
    if (keys.length === 0) return;
    await this.#deps.storage.remove(keys);
    await this.#deps.videos.forgetFiles(state.id);
  }
}
