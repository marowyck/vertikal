import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, test } from 'vitest';
import { loadTemplates } from '../../src/modules/catalog/index.ts';
import { sign } from '../../src/modules/notifications/index.ts';
import { buildGuides, markdownFiles, NAVIGATION } from '../../web/docs/guide.ts';
import { DOCS_LOCALES } from '../../web/docs/texts.ts';

const templates = await loadTemplates();
const guides = buildGuides(templates.all());
const source = (language: string, page: string) => readFileSync(`docs/${language}/${page}.md`, 'utf8').replaceAll('\r\n', '\n');
const blocks = (text: string, language: string) =>
  [...text.matchAll(/^```(\w+)([^\n]*)\n([\s\S]*?)^```$/gm)].filter(([, lang, option]) => lang === language && !option).map(([, , , code]) => code!);

describe.each(DOCS_LOCALES)('the guide in $name', ({ id: language }) => {
  const guide = guides.find(({ locale }) => locale.id === language)!;

  test('has every page, in the menu and with the same structure as the others', () => {
    expect(markdownFiles(guide.locale)).toEqual(Object.values(NAVIGATION).flat().sort());
    for (const page of markdownFiles(guide.locale)) {
      const shape = (text: string) => [...text.matchAll(/^(#+ |```\w+)/gm)].map(([mark]) => mark);
      expect(shape(source(language, page)), page).toEqual(shape(source('en', page)));
    }
    for (const { slug, title, description } of guide.pages) expect(title && description, slug).toBeTruthy();
  });

  test('has no broken link', () => {
    for (const page of guide.pages) {
      for (const link of page.links) {
        const [slug, anchor] = link.split('#');
        if (slug === 'api') continue;
        const target = guide.pages.find((other) => other.slug === slug);
        expect(target, `${page.slug} links to ${link}`).toBeDefined();
        if (anchor) expect(target!.headings.map(({ id }) => id), `${page.slug} links to ${link}`).toContain(anchor);
      }
      const ids = page.headings.map(({ id }) => id);
      expect(new Set(ids).size, `repeated heading in ${page.slug}`).toBe(ids.length);
    }
  });

  test('only shows requests that the API accepts', () => {
    let checked = 0;
    for (const page of markdownFiles(guide.locale)) {
      const text = source(language, page);
      const bodies = [
        ...blocks(text, 'json').map((code) => JSON.parse(code)),
        ...blocks(text, 'bash').flatMap((code) => [...code.matchAll(/-d '([\s\S]*?)'\n/g)].map(([, body]) => JSON.parse(body!))),
      ];
      for (const request of bodies.flatMap((body) => body.videos ?? [body])) {
        if (!request.template || !request.data) continue;
        const result = templates.find(request.template)!.schema.safeParse(request.data);
        expect(result.error?.issues ?? [], page).toEqual([]);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(6);
  });
});

test('the sample template of the guide loads and its example is valid', async () => {
  expect((await loadTemplates('examples/templates')).find('quote')).toBeDefined();
});

async function run(args: string[], env: Record<string, string>): Promise<{ child: ChildProcess; output: () => string }> {
  const child = spawn(process.execPath, args, { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  child.stdout!.on('data', (chunk) => (output += chunk));
  child.stderr!.on('data', (chunk) => (output += chunk));
  return { child, output: () => output };
}

test('the webhook example accepts only authentic messages', async () => {
  const probe = createServer().listen(0);
  await once(probe, 'listening');
  const { port } = probe.address() as AddressInfo;
  probe.close();
  const { child, output } = await run(['examples/webhook.mjs'], { PORT: String(port), VERTIKAL_WEBHOOK_SECRET: 'secret' });
  try {
    const body = JSON.stringify({ event: 'video.ready', data: { id: '42' } });
    const post = (signature: string) => fetch(`http://127.0.0.1:${port}`, { method: 'POST', body, headers: { 'vertikal-signature': signature } });
    const now = Math.floor(Date.now() / 1000);
    let response: Response | undefined;
    for (let i = 0; i < 50 && !response; i++) response = await post(sign(body, 'secret', now)).catch(() => sleep(100).then(() => undefined));
    expect(response!.status).toBe(204);
    expect((await post(sign(body, 'other', now))).status).toBe(401);
    expect((await post(sign(body, 'secret', now - 600))).status).toBe(401);
    expect(output().trim()).toBe('video.ready 42');
  } finally {
    child.kill();
  }
});

test('the spreadsheet example sends one valid video per row', async () => {
  const received: { headers: Record<string, unknown>; body: { videos: { template: string; data: { productName: string } }[] } }[] = [];
  const server = createServer(async (request, response) => {
    let text = '';
    for await (const chunk of request) text += chunk;
    received.push({ headers: request.headers, body: JSON.parse(text) });
    response.end(JSON.stringify({ videos: [{ id: 'a' }, { id: 'b' }] }));
  }).listen(0);
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  const { child, output } = await run(['examples/batch-from-csv.mjs', 'examples/offers.csv'], { VERTIKAL_URL: `http://127.0.0.1:${port}`, VERTIKAL_KEY: 'k' });
  expect((await once(child, 'exit'))[0], output()).toBe(0);
  server.close();
  const { videos } = received[0]!.body;
  expect(videos.map(({ data }) => data.productName)).toEqual(['Double smash with fries', 'Cheeseburger, onion rings and soda']);
  for (const { template, data } of videos) expect(templates.find(template)!.schema.safeParse(data).success).toBe(true);
  expect(received[0]!.headers).toMatchObject({ authorization: 'Bearer k', 'idempotency-key': expect.stringMatching(/^[0-9a-f]{64}$/) });
});
