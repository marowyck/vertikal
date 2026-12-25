/** Builds the static site into web/dist: landing pages, playground, guide and their assets. */
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { loadTemplates } from '../src/modules/catalog/index.ts';
import { assertComplete, locales } from './i18n/index.ts';
import { buildGuides } from './docs/guide.ts';
import { docsPage, searchIndex } from './pages/docs.ts';
import { LEGAL_LOCALES, legalPage, legalPages } from './pages/legal.ts';
import { landing } from './pages/landing.ts';
import { appPage, enterPage } from './pages/panel.ts';
import { playground } from './pages/playground.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const dist = join(root, 'dist');
const publicUrl = (process.env.PUBLIC_URL ?? 'http://localhost:3400').replace(/\/$/, '');

assertComplete();
await rm(dist, { recursive: true, force: true });
await cp(join(root, 'assets'), join(dist, 'assets'), { recursive: true });
await build({
  entryPoints: ['client/landing.ts', 'client/playground.ts', 'client/docs.ts', 'client/legal.ts', 'client/enter.ts', 'client/app.ts', 'styles/base.css', 'styles/landing.css', 'styles/playground.css', 'styles/panel.css', 'styles/docs.css'].map((f) => join(root, f)),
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
  await write(locale.path, landing(locale, version, publicUrl, templates));
  await write(join(locale.path, 'playground'), playground(locale, version, publicUrl, templates));
  await write(join(locale.path, 'enter'), enterPage(locale, version, templates));
  await write(join(locale.path, 'app'), appPage(locale, version, templates));
}
const guides = buildGuides(templates);
for (const guide of guides) {
  for (const page of guide.pages) await write(page.href, docsPage(guide, page, version, publicUrl));
  await writeFile(join(dist, guide.locale.path, 'search.json'), searchIndex(guide));
}
for (const locale of LEGAL_LOCALES) {
  const pages = legalPages(locale);
  for (const page of pages) await write(page.href, legalPage(locale, pages, page, version, publicUrl));
}
console.log(`Site built: ${locales.length} languages, ${guides[0]!.pages.length} pages of guide in ${guides.length}, version ${version}`);
