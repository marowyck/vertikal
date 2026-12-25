import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { DEFAULT_TEMPLATES_DIR, loadTemplates } from '../../src/modules/catalog/index.ts';
import { createFramePainter, renderVideo } from '../../src/modules/rendering/index.ts';
import { jpeg, wav } from '../support/images.ts';

const run = promisify(execFile);
let directory: string;
let images: Record<string, string>;
const template = (await loadTemplates()).find('property-spotlight')!;
const data = template.schema.parse({
  ...(template.example as object), title: 'Cobertura à beira-mar com três suítes e terraço', price: 450000, logoUrl: undefined, musicUrl: 'https://example.com/a.wav',
  photos: ['a', 'b', 'c'].map((name) => `https://example.com/${name}.jpg`),
});

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'render-test-'));
  images = {};
  for (const [index, [width, height]] of ([[1600, 1000], [900, 1600], [2400, 600]] as const).entries()) {
    images[`photo${index}`] = join(directory, `photo${index}`);
    await writeFile(images[`photo${index}`]!, jpeg(width, height, ['#357', '#753', '#575'][index]));
  }
  await writeFile(join(directory, 'audio'), wav());
});
afterAll(() => rm(directory, { recursive: true, force: true }));

test('makes a real vertical MP4, identical every time', { timeout: 180_000 }, async () => {
  const render = async (name: string) => {
    const output = join(directory, name);
    const progress: number[] = [];
    await renderVideo(
      { templatesDir: DEFAULT_TEMPLATES_DIR, templateId: template.id, data, images, audio: { file: join(directory, 'audio'), demuxer: 'wav' }, watermark: false, output },
      { timeoutMs: 120_000, onProgress: (percent) => progress.push(percent) },
    );
    expect(progress.at(-1)).toBe(100);
    return output;
  };
  const [first, second] = [await render('1.mp4'), await render('2.mp4')];
  const { stdout } = await run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', first]);
  const { streams, format } = JSON.parse(stdout);
  expect(streams.find((s: { codec_type: string }) => s.codec_type === 'video')).toMatchObject({
    codec_name: 'h264', width: 1080, height: 1920, r_frame_rate: '30/1', pix_fmt: 'yuv420p', nb_frames: '448',
  });
  expect(streams.find((s: { codec_type: string }) => s.codec_type === 'audio')).toMatchObject({ codec_name: 'aac' });
  expect(Number(format.duration)).toBeGreaterThan(14);
  expect(Number(format.duration)).toBeLessThan(16.5);
  expect((await stat(first)).size).toBeGreaterThan(100_000);
  const hash = async (file: string) => (await run('ffmpeg', ['-v', 'error', '-i', file, '-map', '0:v', '-f', 'md5', '-'])).stdout;
  expect(await hash(first)).toBe(await hash(second));
});

test('the watermark covers every scene, and no scene is blank', async () => {
  const [clean, marked] = [await createFramePainter(template, data, images, false), await createFramePainter(template, data, images, true)];
  const digest = (pixels: Buffer) => createHash('md5').update(pixels).digest('hex');
  const seen = new Set<string>();
  for (const { start, duration } of clean.timeline.scenes) {
    const frame = start + Math.floor(duration / 2);
    const plain = digest(clean.paint(frame).data());
    expect(digest(marked.paint(frame).data())).not.toBe(plain);
    seen.add(plain);
  }
  expect(seen.size).toBe(5);
});
