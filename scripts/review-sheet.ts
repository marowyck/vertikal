/**
 * Draws the still of every scene, in the three formats, side by side: the quickest way to review a template.
 *   node scripts/review-sheet.ts <template> <out.jpg> [data.json] [--safe]
 * Photos and logos are read from samples/photos when they are there, or downloaded.
 */
import { createCanvas } from '@napi-rs/canvas';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { FORMATS, loadTemplates } from '../src/modules/catalog/index.ts';
import { createFramePainter } from '../src/modules/rendering/index.ts';
import { layoutOf } from '../src/modules/rendering/kit/index.ts';

const [id, out, input] = process.argv.slice(2).filter((argument) => !argument.startsWith('--'));
const showSafe = process.argv.includes('--safe');
const template = (await loadTemplates()).find(id!)!;
const data = template.schema.parse(input ? JSON.parse(readFileSync(input, 'utf8')) : template.example);
const images: Record<string, string> = {};
mkdirSync('samples/photos', { recursive: true });
for (const [name, url] of Object.entries(template.media(data).images)) {
  const file = /photo-([\w-]+)/.exec(url)?.[1] ?? new URL(url).search.replace(/\W+/g, '-').slice(1) ?? name;
  const known = [`samples/edge/${new URL(url).pathname.split('/').pop()}`, `samples/photos/${file}.jpg`].find((path) => existsSync(path));
  images[name] = known ?? `samples/photos/${file}.jpg`;
  if (!known) writeFileSync(images[name], Buffer.from(await (await fetch(url)).arrayBuffer()));
}

const WIDTH = 270;
const rows = await Promise.all(Object.values(FORMATS).map((format) => createFramePainter(template, data, images, false, format)));
const heights = Object.values(FORMATS).map(({ width, height }) => (height / width) * WIDTH);
const sheet = createCanvas(rows[0]!.timeline.scenes.length * (WIDTH + 10), heights.reduce((sum, height) => sum + height + 10, 0));
const ctx = sheet.getContext('2d');
let y = 0;
rows.forEach((painter, row) => {
  painter.timeline.scenes.forEach((scene, column) => {
    const canvas = painter.paint(scene.start + (scene.still ?? Math.floor(scene.duration * 0.7)));
    if (showSafe) {
      const { safe } = layoutOf({ width: canvas.width, height: canvas.height, fps: 30 });
      const over = canvas.getContext('2d');
      over.strokeStyle = '#0ff';
      over.lineWidth = 4;
      over.strokeRect(safe.x, safe.y, safe.width, safe.height);
    }
    ctx.drawImage(canvas, column * (WIDTH + 10), y, WIDTH, heights[row]!);
  });
  y += heights[row]! + 10;
});
writeFileSync(out!, sheet.toBuffer('image/jpeg', 88));
const { scenes, totalFrames } = rows[0]!.timeline;
console.log(id, scenes.map((scene) => `${scene.id} ${scene.start}+${scene.duration}`).join(' | '), `${(totalFrames / 30).toFixed(1)}s`);
