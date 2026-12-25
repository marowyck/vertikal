import { type ConnectionOptions, DelayedError, Queue, Worker } from 'bullmq';
import type { RenderQueue } from '../application/ports.ts';

const RETRY_DELAY_MS = 5_000;

export class BullRenderQueue implements RenderQueue {
  readonly #queue: Queue;

  constructor(connection: ConnectionOptions, name = 'vertikal-render') {
    this.#queue = new Queue(name, { connection });
    this.#queue.on('error', () => {});
  }

  async add(videoIds: string[]): Promise<void> {
    // The job only carries the id. Removing finished jobs frees it to be queued again by the sweep.
    await this.#queue.addBulk(
      videoIds.map((id) => ({ name: 'render', data: { id }, opts: { jobId: id, removeOnComplete: true, removeOnFail: true } })),
    );
  }

  close(): Promise<void> {
    return this.#queue.close();
  }
}

export function createRenderWorker(
  connection: ConnectionOptions, concurrency: number, process: (id: string) => Promise<'done' | 'retry'>, name = 'vertikal-render',
): Worker<{ id: string }> {
  return new Worker<{ id: string }>(
    name,
    async (job, token) => {
      if ((await process(job.data.id)) === 'done') return;
      await job.moveToDelayed(Date.now() + RETRY_DELAY_MS, token);
      throw new DelayedError();
    },
    { connection, concurrency },
  );
}
