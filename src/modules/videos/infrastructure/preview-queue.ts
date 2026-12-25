import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { Queue, Worker } from 'bullmq';
import type { Redis } from 'ioredis';
import type { PreviewJob, PreviewQueue } from '../application/ports.ts';
import type { PreviewOutcome } from '../application/preview-video.ts';

const POLL_MS = 60;
const RESULT_TTL_SECONDS = 30;

interface QueuedPreview {
  job: PreviewJob;
  /** After this moment nobody is waiting any more. */
  deadline: number;
}

const resultKey = (queue: string, id: string) => `${queue}:result:${id}`;

/** Has its own queue, so that a preview never waits behind the videos of a batch. */
export class RedisPreviewQueue implements PreviewQueue {
  readonly #redis: Redis;
  readonly #name: string;
  readonly #queue: Queue<QueuedPreview>;

  constructor(redis: Redis, name: string) {
    this.#redis = redis;
    this.#name = name;
    this.#queue = new Queue(name, { connection: redis });
    this.#queue.on('error', () => {});
  }

  async run(job: PreviewJob, timeoutMs: number): Promise<PreviewOutcome | undefined> {
    const id = randomUUID();
    const deadline = Date.now() + timeoutMs;
    await this.#queue.add('preview', { job, deadline }, { jobId: id, removeOnComplete: true, removeOnFail: true });
    while (Date.now() < deadline) {
      const result = await this.#redis.getdel(resultKey(this.#name, id));
      if (result) return JSON.parse(result) as PreviewOutcome;
      await sleep(POLL_MS);
    }
    return undefined;
  }

  close(): Promise<void> {
    return this.#queue.close();
  }
}

export function createPreviewWorker(
  redis: Redis, concurrency: number, process: (job: PreviewJob) => Promise<PreviewOutcome>, name: string,
): Worker<QueuedPreview> {
  return new Worker<QueuedPreview>(
    name,
    async ({ id, data }) => {
      if (Date.now() > data.deadline) return;
      const outcome = await process(data.job);
      await redis.set(resultKey(name, id!), JSON.stringify(outcome), 'EX', RESULT_TTL_SECONDS);
    },
    { connection: redis, concurrency },
  );
}
