/**
 * Renders without API, database or queue. Media may be local paths, relative to the input file.
 *   node src/entrypoints/render-cli.ts --input data.json --out video.mp4 [--template story] [--format 4:5] [--frames 0,90,200] [--watermark]
 */
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { type AspectRatio, ASPECT_RATIOS, DEFAULT_RATIO, DEFAULT_TEMPLATES_DIR, formatFor, loadTemplates } from '../modules/catalog/index.ts';
import { createFramePainter, renderVideo } from '../modules/rendering/index.ts';

const { values } = parseArgs({
  options: {
    template: { type: 'string', default: 'property-spotlight' },
    format: { type: 'string', default: DEFAULT_RATIO },
    input: { type: 'string' },
    out: { type: 'string', default: 'out/video.mp4' },
    'local-media': { type: 'string' },
    frames: { type: 'string' },
    watermark: { type: 'boolean', default: false },
  },
});

const template = (await loadTemplates()).find(values.template);
if (!template) throw new Error(`Unknown template ${values.template}`);
const ratio = values.format as AspectRatio;
if (!ASPECT_RATIOS.includes(ratio)) throw new Error(`Format must be one of ${ASPECT_RATIOS.join(', ')}`);
const input = values.input ? JSON.parse(await readFile(values.input, 'utf8')) : template.example;
const data = template.schema.parse(input);
const media = template.media(data);
const work = await mkdtemp(join(tmpdir(), 'vertikal-'));
try {
  const images: Record<string, string> = {};
  await Promise.all(
    Object.entries(media.images).map(async ([name, url]) => {
      // Operator tool: file names inside --local-media replace the URL when they exist.
      const id = /photo-([\w-]+)/.exec(url)?.[1];
      const local = values['local-media'] && join(values['local-media'], id ? `${id}.jpg` : new URL(url).pathname.split('/').pop()!);
      const bytes = (local && (await readFile(local).catch(() => null))) || Buffer.from(await (await fetch(url)).arrayBuffer());
      images[name] = join(work, name);
      await writeFile(images[name], bytes);
    }),
  );
  const out = resolve(values.out);
  await mkdir(dirname(out), { recursive: true });
  if (values.frames) {
    const painter = await createFramePainter(template, data, images, values.watermark, formatFor(template, ratio));
    console.log(painter.timeline.scenes.map((s) => `${s.id} ${s.start}+${s.duration}`).join(' | '), 'total', painter.timeline.totalFrames);
    for (const frame of values.frames.split(',').map(Number)) {
      await writeFile(`${out}-${String(frame).padStart(3, '0')}.jpg`, painter.paint(frame).toBuffer('image/jpeg', 88));
    }
  } else {
    const started = performance.now();
    await renderVideo(
      { templatesDir: DEFAULT_TEMPLATES_DIR, templateId: template.id, data, images, watermark: values.watermark, ratio, output: out },
      { timeoutMs: 300_000 },
    );
    console.log(`${out} in ${((performance.now() - started) / 1000).toFixed(1)}s`);
  }
} finally {
  await rm(work, { recursive: true, force: true });
}
