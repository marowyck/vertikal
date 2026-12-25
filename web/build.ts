/** Builds the static site into web/dist: one landing page per language, the playground and their assets. */
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { loadTemplates } from '../src/modules/catalog/index.ts';
import { assertComplete, locales } from './i18n/index.ts';
import { landing } from './pages/landing.ts';
import { playground } from './pages/playground.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const dist = join(root, 'dist');
const publicUrl = (process.env.PUBLIC_URL ?? 'http://localhost:3400').replace(/\/$/, '');

assertComplete();
await rm(dist, { recursive: true, force: true });
await cp(join(root, 'assets'), join(dist, 'assets'), { recursive: true });
await build({
  entryPoints: ['client/landing.ts', 'client/playground.ts', 'styles/base.css', 'styles/landing.css', 'styles/playground.css'].map((f) => join(root, f)),
  outdir: join(dist, 'assets'), entryNames: '[name]', bundle: true, format: 'esm', minify: true, target: 'es2022', external: ['/assets/*'], logLevel: 'warning',
});

const built = (await readdir(join(dist, 'assets'))).filter((name) => /\.(js|css)$/.test(name)).sort();
const hash = createHash('sha256');
for (const name of built) hash.update(await readFile(join(dist, 'assets', name)));
const version = hash.digest('hex').slice(0, 10);

async function write(path: string, html: string) {
  await mkdir(join(dist, path), { recursive: true });
  await writeFile(join(dist, path, 'index.html'), html);
}
const templates = (await loadTemplates()).all();
for (const locale of locales) {
  await write(locale.path, landing(locale, version, publicUrl));
  await write(join(locale.path, 'playground'), playground(locale, version, publicUrl, templates));
}
console.log(`Site built: ${locales.length} languages, version ${version}`);
