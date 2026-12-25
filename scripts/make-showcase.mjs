// Asks a running API for the videos shown on the site: node scripts/make-showcase.mjs <api url> <key file> <out dir>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const [api, keyFile, out] = process.argv.slice(2);
const headers = { authorization: `Bearer ${readFileSync(keyFile, 'utf8').trim()}`, 'content-type': 'application/json' };
const example = JSON.parse(readFileSync('templates/property-spotlight/example.json', 'utf8'));
export const COLORS = { vermilion: '#D9482B', amber: '#F2B632', pine: '#1F8A70' };
const languages = {
  'pt-BR': {},
  en: { title: 'Contemporary home with garden and open deck', neighborhood: 'Hyde Park', city: 'Austin', price: 1285000, currency: 'USD', agent: { name: 'Helena Duarte', phone: '+1 512 555 0142' } },
  es: { title: 'Casa contemporánea con jardín y terraza', neighborhood: 'Pedralbes', city: 'Barcelona', price: 1450000, currency: 'EUR', agent: { name: 'Helena Duarte', phone: '+34 600 555 142' } },
};
const names = [], videos = [];
for (const [locale, texts] of Object.entries(languages)) for (const [color, primaryColor] of Object.entries(COLORS)) {
  names.push(`${locale.toLowerCase()}-${color}`);
  videos.push({ template: 'property-spotlight', data: { ...example, ...texts, locale, primaryColor } });
}
const response = await fetch(`${api}/v1/videos/batch`, { method: 'POST', headers, body: JSON.stringify({ videos }) });
const body = await response.json();
if (response.status !== 202) throw new Error(JSON.stringify(body));
mkdirSync(out, { recursive: true });
await Promise.all(body.videos.map(async ({ id }, index) => {
  for (;;) {
    const video = await (await fetch(`${api}/v1/videos/${id}`, { headers })).json();
    if (video.status === 'failed') throw new Error(`${names[index]}: ${JSON.stringify(video.error)}`);
    if (video.status === 'ready') {
      writeFileSync(`${out}/${names[index]}.mp4`, Buffer.from(await (await fetch(video.url)).arrayBuffer()));
      console.log(names[index], 'ready');
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
}));
