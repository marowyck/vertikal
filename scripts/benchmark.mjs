// Renders videos one after another through a running API and reports the time of each:
//   node scripts/benchmark.mjs <api url> <key file> [videos]
import { readFileSync } from 'node:fs';

const [api, keyFile, count = '10'] = process.argv.slice(2);
const headers = { authorization: `Bearer ${readFileSync(keyFile, 'utf8').trim()}`, 'content-type': 'application/json' };
const body = JSON.stringify({ template: 'property-spotlight', data: JSON.parse(readFileSync('templates/property-spotlight/example.json', 'utf8')) });
const seconds = [];
for (let i = 0; i < Number(count); i++) {
  const { id } = await (await fetch(`${api}/v1/videos`, { method: 'POST', headers, body })).json();
  let video;
  do {
    // Slow enough for the default limit of 60 requests per minute. The times come from the server.
    await new Promise((resolve) => setTimeout(resolve, 1200));
    video = await (await fetch(`${api}/v1/videos/${id}`, { headers })).json();
    if (video.error?.code === 'rate_limited') throw new Error('Use a key with a higher limit of requests per minute');
  } while (!video.finishedAt);
  if (video.status !== 'ready') throw new Error(JSON.stringify(video.error));
  seconds.push((Date.parse(video.finishedAt) - Date.parse(video.createdAt)) / 1000);
}
const mean = seconds.reduce((a, b) => a + b) / seconds.length;
console.log(`${count} videos: average ${mean.toFixed(1)}s, fastest ${Math.min(...seconds).toFixed(1)}s, slowest ${Math.max(...seconds).toFixed(1)}s (from request to file stored)`);
