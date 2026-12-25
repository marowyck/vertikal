// Awkward inputs used to review the template by eye and by the tests.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const source = process.argv[2], out = process.argv[3];
mkdirSync(out, { recursive: true });
const photo = await loadImage(source);
const crop = (name, w, h) => {
  const c = createCanvas(w, h), x = c.getContext('2d');
  const s = Math.max(w / photo.width, h / photo.height);
  x.drawImage(photo, (w - photo.width * s) / 2, (h - photo.height * s) / 2, photo.width * s, photo.height * s);
  x.strokeStyle = '#ffffff'; x.lineWidth = Math.min(w, h) / 60;
  x.beginPath(); x.arc(w / 2, h / 2, Math.min(w, h) * 0.3, 0, 7); x.stroke();
  writeFileSync(`${out}/${name}.jpg`, c.toBuffer('image/jpeg', 88));
};
crop('panorama', 3600, 700); crop('tall', 700, 2400); crop('square', 900, 900); crop('small', 480, 360);

// The same photo stored sideways, with the EXIF flag phones write (orientation 6: rotate 90 degrees clockwise).
{
  const c = createCanvas(1200, 900), x = c.getContext('2d');
  x.fillStyle = '#2b6'; x.fillRect(0, 0, 1200, 900);
  x.fillStyle = '#fff'; x.translate(600, 450); x.rotate(-Math.PI / 2); x.font = '160px sans-serif'; x.textAlign = 'center';
  x.fillText('THIS IS UP', 0, 0);
  const jpeg = c.toBuffer('image/jpeg', 88);
  const exif = Buffer.from('ffe1002245786966000049492a0008000000010012010300010000000600000000000000', 'hex');
  writeFileSync(`${out}/exif.jpg`, Buffer.concat([jpeg.subarray(0, 2), exif, jpeg.subarray(2)]));
}
const logo = (name, w, h, background, color, label) => {
  const c = createCanvas(w, h), x = c.getContext('2d');
  if (background) { x.fillStyle = background; x.fillRect(0, 0, w, h); }
  x.fillStyle = color; x.font = `bold ${Math.min(h * 0.5, w / label.length * 1.4)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(label, w / 2, h / 2);
  writeFileSync(`${out}/${name}.png`, c.toBuffer('image/png'));
};
logo('logo-wide', 1400, 160, null, '#123a6b', 'WIDE DARK LOGO ESTATE'); logo('logo-tall', 300, 700, '#f2c200', '#111', 'TALL');
logo('logo-white', 600, 200, null, '#ffffff', 'Casa Norte');
const base = JSON.parse(readFileSync('templates/property-spotlight/example.json', 'utf8'));
const url = (n) => `https://example.com/${n}`;
const cases = {
  a: { title: 'Excepcionalíssima cobertura duplex reconstitucionalizada à beira-mar, S. João da Serra', neighborhood: 'Condomínio Residencial Jardim das Araucárias Reais', city: 'Vila Bela da Santíssima Trindade do Mato Grosso', price: 999999999999, bedrooms: 12, bathrooms: 15, parkingSpots: 30, area: 1234567.8, photos: ['panorama.jpg', 'tall.jpg', 'exif.jpg'].map(url), logoUrl: url('logo-wide.png'), primaryColor: '#FFE14D', agent: { name: 'Maximiliano Wolfeschlegelsteinhausen de Albuquerque Nóbrega', phone: '+55 (11) 98765-4321/12' } },
  b: { title: 'Studio', neighborhood: 'Sé', city: 'SP', price: 450000, bedrooms: 0, bathrooms: 1, parkingSpots: 0, area: 28.5, photos: ['small.jpg', 'square.jpg', 'tall.jpg', 'panorama.jpg', 'exif.jpg', 'square.jpg'].map(url), logoUrl: url('logo-tall.png'), primaryColor: '#0A0F1E', agent: { name: 'Zé', phone: '190190' } },
  c: { title: 'Sunlit family home', city: 'Austin', neighborhood: 'Hyde Park', price: 785000, locale: 'en', currency: 'USD', logoUrl: undefined, primaryColor: '#F4F4F4', coverPhotoIndex: 1 },
};
for (const [name, change] of Object.entries(cases)) writeFileSync(`${out}/${name}.json`, JSON.stringify({ ...base, ...change }));
