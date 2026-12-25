/**
 * Runs in its own process, once per video. Untrusted images are decoded here, with no access to
 * credentials, and the parent can kill the whole process group when time runs out.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { type AspectRatio, formatFor, loadTemplates } from '../../catalog/index.ts';
import type { AudioTrack } from './ffmpeg.ts';
import { ffmpegArguments } from './ffmpeg.ts';
import { createFramePainter } from './frame-painter.ts';

export interface RenderInstructions {
  templatesDir: string;
  templateId: string;
  data: unknown;
  images: Record<string, string>;
  audio?: AudioTrack;
  /** The template's default when missing. */
  ratio?: AspectRatio;
  watermark: boolean;
  output: string;
}

export type RenderMessage = { type: 'progress'; percent: number } | { type: 'done' } | { type: 'error'; message: string };

const send = (message: RenderMessage) => new Promise<void>((resolve) => process.send!(message, () => resolve()));

async function render(job: RenderInstructions): Promise<void> {
  const template = (await loadTemplates(job.templatesDir)).find(job.templateId);
  if (!template) throw new Error(`Unknown template ${job.templateId}`);
  const format = formatFor(template, job.ratio);
  const painter = await createFramePainter(template, job.data, job.images, job.watermark, format);
  const { totalFrames } = painter.timeline;

  const ffmpeg = spawn('ffmpeg', ffmpegArguments(format, totalFrames, job.output, job.audio), {
    stdio: ['pipe', 'ignore', 'pipe'],
  });
  let stderr = '';
  ffmpeg.stderr.on('data', (chunk: Buffer) => (stderr = (stderr + chunk).slice(-4000)));
  const closed = new Promise<void>((resolve, reject) => {
    ffmpeg.once('error', reject);
    ffmpeg.once('close', (code) => (code === 0 ? resolve() : reject(new Error(`FFmpeg exited with ${code}: ${stderr}`))));
  });
  closed.catch(() => {});
  // If FFmpeg dies midway the write fails with EPIPE; the exit code above tells the real reason.
  ffmpeg.stdin.on('error', () => {});

  let reported = 0;
  for (let frame = 0; frame < totalFrames && ffmpeg.exitCode === null; frame++) {
    if (!ffmpeg.stdin.write(Buffer.from(painter.paint(frame).data()))) {
      await Promise.race([once(ffmpeg.stdin, 'drain'), closed]);
    }
    const percent = Math.floor(((frame + 1) / totalFrames) * 100);
    if (percent >= reported + 5) {
      reported = percent;
      void send({ type: 'progress', percent });
    }
  }
  ffmpeg.stdin.end();
  await closed;
}

process.once('message', (job: RenderInstructions) => {
  render(job).then(
    async () => {
      await send({ type: 'done' });
      process.exit(0);
    },
    async (error: unknown) => {
      await send({ type: 'error', message: error instanceof Error ? error.message : String(error) });
      process.exit(1);
    },
  );
});
