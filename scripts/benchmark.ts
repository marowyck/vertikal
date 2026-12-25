/**
 * Measures a running API, one request at a time, with the example of each template:
 *   node scripts/benchmark.ts <api url> <key file> [videos of each kind]
 * Video times go from request to file stored, by the clock of the server. Previews go from request to answer.
 */
import { readFileSync } from 'node:fs';
import { type VideoRequest, Vertikal } from '../sdk/src/index.ts';
import { ASPECT_RATIOS, loadTemplates } from '../src/modules/catalog/index.ts';

const [baseUrl, keyFile, runs = '2'] = process.argv.slice(2);
const vertikal = new Vertikal({ apiKey: readFileSync(keyFile!, 'utf8').trim(), baseUrl: baseUrl! });
const templates = (await loadTemplates()).all();
const summary = (seconds: number[]) =>
  `average ${(seconds.reduce((a, b) => a + b) / seconds.length).toFixed(1)}s, from ${Math.min(...seconds).toFixed(1)}s to ${Math.max(...seconds).toFixed(1)}s (${seconds.length})`;

const previews: number[] = [];
for (const { id, example } of templates) {
  const started = performance.now();
  await vertikal.preview({ template: id, data: example } as VideoRequest);
  previews.push((performance.now() - started) / 1000);
}
console.log('previews', summary(previews));

for (const { id, example } of templates) {
  // The other formats have fewer pixels; one template is enough to compare them.
  for (const format of id === 'product-offer' ? ASPECT_RATIOS : (['9:16'] as const)) {
    const seconds: number[] = [];
    for (let run = 0; run < Number(runs); run++) {
      const created = await vertikal.videos.create({ template: id, format, data: example } as VideoRequest);
      const video = await vertikal.videos.waitUntilReady(created.id, { intervalMs: 1500 });
      seconds.push((Date.parse(video.finishedAt!) - Date.parse(video.createdAt)) / 1000);
    }
    console.log(id, format, summary(seconds));
  }
}
