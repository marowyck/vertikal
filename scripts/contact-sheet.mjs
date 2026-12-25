// Joins extracted frames into one image: node scripts/contact-sheet.mjs <prefix> <out.jpg> [columns]
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

const [prefix, out, columnsArgument = '7'] = process.argv.slice(2);
const columns = Number(columnsArgument);
const files = readdirSync(dirname(prefix)).filter((f) => f.startsWith(`${basename(prefix)}-`) && f.endsWith('.jpg')).sort();
const [w, h] = [270, 480];
const sheet = createCanvas(columns * (w + 8), Math.ceil(files.length / columns) * (h + 8));
const ctx = sheet.getContext('2d');
ctx.font = '20px sans-serif';
for (const [i, file] of files.entries()) {
  const [x, y] = [(i % columns) * (w + 8), Math.floor(i / columns) * (h + 8)];
  ctx.drawImage(await loadImage(join(dirname(prefix), file)), x, y, w, h);
  ctx.fillStyle = '#ff0';
  ctx.fillText(file.replace(/.*-(\d+)\.jpg/, '$1'), x + 6, y + 22);
}
writeFileSync(out, sheet.toBuffer('image/jpeg', 85));
