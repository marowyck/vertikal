/**
 * Asks a running API for every video and picture of the site.
 *   node scripts/make-showcase.ts <api url> <file with a live key> [out dir]
 * Then scripts/showcase-media.sh makes the light copies. Videos that are already in the folder are kept.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { type VideoRequest, Vertikal } from '../sdk/src/index.ts';
import { FORMATS, loadTemplates } from '../src/modules/catalog/index.ts';
import { createFramePainter } from '../src/modules/rendering/index.ts';
import { exampleOf } from '../web/docs/template-page.ts';
import { menuRequests, OFFER, SHOWCASE, SHOWCASE_LANGUAGES, type ShowcaseId, TAGS, type Timelines } from '../web/showcase.ts';

const [baseUrl, keyFile, out = 'out/showcase'] = process.argv.slice(2);
const vertikal = new Vertikal({ apiKey: readFileSync(keyFile!, 'utf8').trim(), baseUrl: baseUrl! });
const templates = await loadTemplates();
mkdirSync(out, { recursive: true });
const download = async (url: string, file: string) => writeFileSync(`${out}/${file}`, Buffer.from(await (await fetch(url)).arrayBuffer()));

const jobs: { name: string; request: VideoRequest }[] = [];
const timelines = Object.fromEntries(SHOWCASE.map(({ id }) => [id, {}])) as Timelines;
const covers: string[] = [];
for (const language of SHOWCASE_LANGUAGES) {
  for (const { id, cover } of SHOWCASE) {
    const template = templates.find(id)!;
    const data = template.schema.parse(exampleOf(template, TAGS[language]));
    const images = Object.fromEntries(Object.entries(template.media(data).images).map(([name, url]) =>
      [name, `samples/photos/${/photo-([\w-]+)/.exec(url)?.[1] ?? new URL(url).search.replace(/\W+/g, '-').slice(1)}.jpg`]));
    const { timeline } = await createFramePainter(template, data, images, false, template.format);
    const seconds = (frames: number) => Number((frames / 30).toFixed(2));
    timelines[id as ShowcaseId][language] = { seconds: seconds(timeline.totalFrames), scenes: timeline.scenes.map((scene) => ({ id: scene.id, start: seconds(scene.start) })) };
    const scene = timeline.scenes[cover]!;
    const at = seconds(scene.start + (scene.still ?? Math.floor(scene.duration * 0.7)));
    for (const ratio of Object.keys(FORMATS) as (keyof typeof FORMATS)[]) {
      if (ratio !== '9:16' && id !== OFFER) continue;
      const name = `${language}-${id}${ratio === '9:16' ? '' : `-${ratio.replace(':', '')}`}`;
      covers.push(`${name} ${at}`);
      jobs.push({ name, request: { template: id, format: ratio, data } as VideoRequest });
    }
  }
}
writeFileSync('web/timelines.json', `${JSON.stringify(timelines, null, 1)}\n`);
writeFileSync(`${out}/covers.txt`, `${covers.join('\n')}\n`);

const missing = jobs.filter(({ name }) => !existsSync(`${out}/${name}.mp4`));
if (missing.length) {
  const created = await vertikal.videos.createBatch(missing.map(({ request }) => request));
  for (const [index, { id }] of created.entries()) {
    const video = await vertikal.videos.waitUntilReady(id, { intervalMs: 3000 });
    await download(video.url, `${missing[index]!.name}.mp4`);
    console.log(missing[index]!.name);
  }
}
for (const language of SHOWCASE_LANGUAGES) {
  for (const [index, request] of menuRequests(language).entries()) {
    const file = `${language}-menu-${index + 1}.jpg`;
    if (existsSync(`${out}/${file}`)) continue;
    const { images } = await vertikal.preview(request as VideoRequest);
    await download(images[0]!.image, file);
    // The limit is 20 previews a minute.
    await sleep(2800);
  }
}
console.log('done');
