import { afterAll, beforeAll, expect, test } from 'vitest';
import { Vertikal, verifyWebhook, type VideoRequest } from '../../sdk/src/index.ts';
import { startWorker } from '../../src/entrypoints/worker-runtime.ts';
import { startApp } from '../support/app.ts';
import { jpeg } from '../support/images.ts';
import { startRemote, until } from '../support/remote.ts';

let context: Awaited<ReturnType<typeof startApp>>;
let remote: Awaited<ReturnType<typeof startRemote>>;
let stop: Awaited<ReturnType<typeof startWorker>>;
let baseUrl: string;

beforeAll(async () => {
  remote = await startRemote(({ path }, response) => {
    if (path === '/photo.jpg') response.end(jpeg(300, 200));
    else if (path === '/hook') response.end();
    else response.writeHead(404).end();
  });
  context = await startApp([remote.host], {}, 'branded-templates');
  stop = await startWorker(context.container);
  baseUrl = await context.app.listen({ host: '127.0.0.1', port: 0 });
});
afterAll(async () => {
  await stop();
  await context.close();
  await remote.close();
});

// The tests use a small template that the library does not know by name.
const tiny = (photo = '/photo.jpg', extra: object = {}) =>
  ({ template: 'tiny', data: { label: 'a', photo: remote.url(photo) }, ...extra }) as unknown as VideoRequest;

test('creates, waits, downloads, lists, deletes and reads the usage through the real API', async () => {
  const account = await context.client();
  const vertikal = new Vertikal({ apiKey: account.key.secret, baseUrl });

  const [first, again] = await Promise.all([1, 2].map(() => vertikal.videos.create(tiny(), { idempotencyKey: 'order-7' })));
  expect(again!.id).toBe(first!.id);
  const seen: string[] = [];
  const ready = await vertikal.videos.waitUntilReady(first!.id, { intervalMs: 100, onProgress: ({ status }) => seen.push(status) });
  expect(seen.at(-1)).toBe('ready');
  expect((await fetch(ready.url)).status).toBe(200);

  const batch = await vertikal.videos.createBatch([tiny(), tiny('/missing.jpg')]);
  await vertikal.videos.waitUntilReady(batch[0]!.id, { intervalMs: 100 });
  await expect(vertikal.videos.waitUntilReady(batch[1]!.id, { intervalMs: 100 })).rejects.toMatchObject({ name: 'VideoFailedError', code: 'media_unavailable' });

  const ids = [];
  for await (const video of vertikal.videos.listAll({ limit: 2 })) ids.push(video.id);
  expect(ids).toHaveLength(3);
  await vertikal.videos.delete(ready.id);
  await expect(vertikal.videos.get(ready.id)).rejects.toMatchObject({ status: 404, code: 'not_found' });
  expect(await vertikal.usage()).toMatchObject({ used: 2, limit: 100 });
  expect((await vertikal.preview(tiny())).images[0]!.image).toMatch(/^data:image\/jpeg/);
});

test('verifies a webhook that the API really sent', async () => {
  const account = await context.client();
  const vertikal = new Vertikal({ apiKey: account.key.secret, baseUrl });
  const { id } = await vertikal.videos.create(tiny('/photo.jpg', { webhookUrl: remote.url('/hook'), format: '1:1' }));
  const received = await until(() => remote.received.find(({ path }) => path === '/hook'));
  const event = await verifyWebhook(received.body, received.headers['vertikal-signature'] as string, account.webhookSecret);
  expect(event).toMatchObject({ event: 'video.ready', data: { id, format: '1:1' } });
});

test('uploads a file, keeps a brand and uses both', async () => {
  const account = await context.client();
  const vertikal = new Vertikal({ apiKey: account.key.secret, baseUrl });
  const file = await vertikal.files.upload(jpeg(300, 200), { name: 'photo.jpg' });
  const brand = await vertikal.brands.create({ name: 'Brasa', logoUrl: file.reference });
  const data = { photo: file.reference } as never;
  const { id } = await vertikal.videos.create({ template: 'branded' as 'story', data, brand: brand.id });
  await vertikal.videos.waitUntilReady(id, { intervalMs: 100 });
  expect((await vertikal.brands.replace(brand.id, { name: 'Other' })).name).toBe('Other');
  await vertikal.brands.delete(brand.id);
  expect(await vertikal.brands.list()).toEqual([]);
  await vertikal.files.delete(file.id);
  expect((await vertikal.files.list({ kind: 'image' })).files).toEqual([]);
});
