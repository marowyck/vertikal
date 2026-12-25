// node batch-from-csv.mjs offers.csv
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const API = process.env.VERTIKAL_URL ?? 'http://localhost:3400';
const file = await readFile(process.argv[2], 'utf8');

/** Commas, quotes and line breaks inside quotes. */
function parseCsv(text) {
  const rows = [[]];
  let cell = '', quoted = false;
  const endCell = () => { rows.at(-1).push(cell); cell = ''; };
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted && char === '"' && text[i + 1] === '"') { cell += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) endCell();
    else if (char === '\n' && !quoted) { endCell(); rows.push([]); }
    else if (char !== '\r') cell += char;
  }
  endCell();
  const [header, ...lines] = rows.filter((row) => row.some(Boolean));
  return lines.map((line) => Object.fromEntries(header.map((name, i) => [name, line[i] ?? ''])));
}

// One row of the spreadsheet becomes one video.
const videos = parseCsv(file).map((row) => ({
  template: 'product-offer',
  format: '4:5',
  data: {
    productName: row.name,
    price: Number(row.price),
    ...(row.original_price ? { originalPrice: Number(row.original_price) } : {}),
    photos: [row.photo],
    callToAction: 'Order now',
    contact: 'brasa.example',
    primaryColor: '#F2A413',
    locale: 'en',
    currency: 'USD',
  },
}));

for (let start = 0; start < videos.length; start += 100) {
  const body = JSON.stringify({ videos: videos.slice(start, start + 100) });
  const response = await fetch(`${API}/v1/videos/batch`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${process.env.VERTIKAL_KEY}`,
      'content-type': 'application/json',
      // Running the script twice with the same file makes no second set of videos.
      'idempotency-key': createHash('sha256').update(body).digest('hex'),
    },
    body,
  });
  const answer = await response.json();
  if (!response.ok) {
    console.error(JSON.stringify(answer.error, null, 2));
    process.exit(1);
  }
  for (const { id } of answer.videos) console.log(id);
}
