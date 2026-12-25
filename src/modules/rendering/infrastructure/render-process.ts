/**
 * Runs in its own process, once per video. Untrusted images are decoded here, with no access to
 * credentials, and the parent can kill the whole process group when time runs out.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { type AspectRatio, formatFor, loadTemplates, type Scene } from '../../catalog/index.ts';
import type { AudioTrack } from './ffmpeg.ts';
import { ffmpegArguments } from './ffmpeg.ts';
import { createFramePainter } from './frame-painter.ts';

interface Instructions {
  templatesDir: string;
  templateId: string;
  data: unknown;
  images: Record<string, string>;
  /** The template's default when missing. */
  ratio?: AspectRatio;
  watermark: boolean;
}

export interface RenderInstructions extends Instructions {
  audio?: AudioTrack;
  output: string;
  /** Where to write the cover, a JPEG of the first scene. */
  poster?: string;
}

export interface StillInstructions extends Instructions {
  /** Folder for the pictures, one per scene. */
  directory: string;
  width: number;
}

export interface ThumbnailInstructions {
  input: string;
  output: string;
  width: number;
}

export interface StillsResult {
  durationSeconds: number;
  stills: { scene: string; second: number; file: string }[];
}

export type RenderMessage = { type: 'progress'; percent: number } | { type: 'done'; result?: StillsResult } | { type: 'error'; message: string };

const send = (message: RenderMessage) => new Promise<void>((resolve) => process.send!(message, () => resolve()));

async function open(job: Instructions) {
  const template = (await loadTemplates(job.templatesDir)).find(job.templateId);
  if (!template) throw new Error(`Unknown template ${job.templateId}`);
  const format = formatFor(template, job.ratio);
  const painter = await createFramePainter(template, job.data, job.images, job.watermark, format);
  return { painter, format };
}

/** Absolute frame that shows a scene at its best. */
const stillOf = ({ start, duration, still = Math.floor(duration * 0.7) }: Scene) => start + still;

async function drawStills(job: StillInstructions): Promise<StillsResult> {
  const { painter, format } = await open(job);
  const { scenes, totalFrames } = painter.timeline;
  const small = createCanvas(job.width, Math.round((format.height / format.width) * job.width));
  const ctx = small.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  const stills = [];
  for (const [index, scene] of scenes.entries()) {
    ctx.drawImage(painter.paint(stillOf(scene)), 0, 0, small.width, small.height);
    const file = join(job.directory, `still-${index}.jpg`);
    await writeFile(file, small.toBuffer('image/jpeg', 84));
    stills.push({ scene: scene.id, second: Number((stillOf(scene) / format.fps).toFixed(2)), file });
  }
  return { durationSeconds: Number((totalFrames / format.fps).toFixed(2)), stills };
}

async function render(job: RenderInstructions): Promise<void> {
  const { painter, format } = await open(job);
  const { scenes, totalFrames } = painter.timeline;
  if (job.poster) await writeFile(job.poster, painter.paint(stillOf(scenes[0]!)).toBuffer('image/jpeg', 88));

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

async function drawThumbnail({ input, output, width }: ThumbnailInstructions): Promise<void> {
  const image = await loadImage(input);
  const scale = Math.min(1, width / image.width);
  const canvas = createCanvas(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)));
  const ctx = canvas.getContext('2d');
  // Logos are often transparent, and JPEG is not.
  ctx.fillStyle = '#8b8e96';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  await writeFile(output, canvas.toBuffer('image/jpeg', 82));
}

process.once('message', (job: RenderInstructions | StillInstructions | ThumbnailInstructions) => {
  const work: Promise<StillsResult | void> = 'input' in job ? drawThumbnail(job) : 'directory' in job ? drawStills(job) : render(job);
  work.then(
    async (result) => {
      await send(result ? { type: 'done', result } : { type: 'done' });
      process.exit(0);
    },
    async (error: unknown) => {
      await send({ type: 'error', message: error instanceof Error ? error.message : String(error) });
      process.exit(1);
    },
  );
});
