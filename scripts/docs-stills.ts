/**
 * Draws the pictures of the template pages: every scene, in every format, in each language of the guide.
 *   node scripts/docs-stills.ts [template]
 * Run it after changing the scenes or the example of a template.
 */
import { createCanvas, type Image } from '@napi-rs/canvas';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { FORMATS, loadTemplates } from '../src/modules/catalog/index.ts';
import { createFramePainter } from '../src/modules/rendering/index.ts';
import { exampleOf } from '../web/docs/template-page.ts';
import { DOCS_LOCALES } from '../web/docs/texts.ts';

const WIDTH = 300;
const only = process.argv[2];
mkdirSync('samples/photos', { recursive: true });

async function localCopy(url: string): Promise<string> {
  const file = `samples/photos/${/photo-([\w-]+)/.exec(url)?.[1] ?? new URL(url).search.replace(/\W+/g, '-').slice(1)}.jpg`;
  if (!existsSync(file)) writeFileSync(file, Buffer.from(await (await fetch(url)).arrayBuffer()));
  return file;
}

for (const template of (await loadTemplates()).all()) {
  if (only && template.id !== only) continue;
  for (const { id: language, tag } of DOCS_LOCALES) {
    const folder = `web/assets/docs/${language}`;
    mkdirSync(folder, { recursive: true });
    for (const old of readdirSync(folder).filter((name) => name.startsWith(`${template.id}-`))) rmSync(`${folder}/${old}`);
    const data = template.schema.parse(exampleOf(template, tag));
    const images: Record<string, string> = {};
    for (const [name, url] of Object.entries(template.media(data).images)) images[name] = await localCopy(url);
    for (const [ratio, format] of Object.entries(FORMATS)) {
      const painter = await createFramePainter(template, data, images, false, format);
      painter.timeline.scenes.forEach((scene, index) => {
        const canvas = createCanvas(WIDTH, Math.round((format.height / format.width) * WIDTH));
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(painter.paint(scene.start + (scene.still ?? Math.floor(scene.duration * 0.7))) as unknown as Image, 0, 0, canvas.width, canvas.height);
        writeFileSync(`${folder}/${template.id}-${ratio.replace(':', '')}-${index + 1}.webp`, canvas.toBuffer('image/webp', 74));
      });
    }
    console.log(template.id, language);
  }
}
