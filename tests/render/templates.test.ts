import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { ASPECT_RATIOS, DEFAULT_TEMPLATES_DIR, FORMATS, loadTemplates } from '../../src/modules/catalog/index.ts';
import { createFramePainter, renderVideo } from '../../src/modules/rendering/index.ts';
import { jpeg } from '../support/images.ts';

const templates = (await loadTemplates()).all();
const digest = (pixels: Buffer) => createHash('md5').update(pixels).digest('hex');
let directory: string;
let photo: string;

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), 'templates-test-'));
  photo = join(directory, 'photo');
  await writeFile(photo, jpeg(1600, 1000, '#357'));
});
afterAll(() => rm(directory, { recursive: true, force: true }));

const imagesOf = (template: (typeof templates)[number], data: unknown) =>
  Object.fromEntries(Object.keys(template.media(data).images).map((name) => [name, photo]));

describe.each(templates)('$id', (template) => {
  test('draws every scene in every format and language, the same way twice', { timeout: 120_000 }, async () => {
    const versions = [{}, ...Object.values(template.examples ?? {})];
    for (const changes of versions) {
      const data = template.schema.parse({ ...(template.example as object), ...(changes as object) });
      for (const ratio of ASPECT_RATIOS) {
        const painters = await Promise.all([1, 2].map(() => createFramePainter(template, data, imagesOf(template, data), false, FORMATS[ratio])));
        const { scenes, totalFrames } = painters[0]!.timeline;
        expect(totalFrames / 30).toBeGreaterThan(7);
        expect(totalFrames / 30).toBeLessThanOrEqual(60);
        const seen = new Set<string>();
        for (const { start, duration, still } of scenes) {
          expect(still).toBeLessThan(duration);
          const [first, second] = painters.map((painter) => digest(painter.paint(start + still!).data()));
          expect(first).toBe(second);
          seen.add(first!);
        }
        expect(seen.size).toBe(scenes.length);
      }
    }
  });
});

test('makes a square MP4 when asked', { timeout: 120_000 }, async () => {
  const template = templates.find(({ id }) => id === 'product-offer')!;
  const data = template.schema.parse({ ...(template.example as object), benefits: [] });
  const output = join(directory, 'square.mp4');
  await renderVideo(
    { templatesDir: DEFAULT_TEMPLATES_DIR, templateId: template.id, data, images: imagesOf(template, data), watermark: true, ratio: '1:1', output },
    { timeoutMs: 100_000 },
  );
  const { stdout } = await promisify(execFile)('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', output]);
  expect(JSON.parse(stdout).streams[0]).toMatchObject({ width: 1080, height: 1080, pix_fmt: 'yuv420p' });
});
