import { readdir, readFile } from 'node:fs/promises';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { startWorker } from '../../src/entrypoints/worker-runtime.ts';
import { verify } from '../../src/modules/notifications/index.ts';
import { startApp } from '../support/app.ts';
import { jpeg, wav } from '../support/images.ts';
import { startRemote, until } from '../support/remote.ts';

let context: Awaited<ReturnType<typeof startApp>>;
let remote: Awaited<ReturnType<typeof startRemote>>;
let stop: Awaited<ReturnType<typeof startWorker>>;
let flaky = 0;

beforeAll(async () => {
  remote = await startRemote(({ path }, response) => {
    if (path === '/photo.jpg') response.end(jpeg(300, 200));
    else if (path === '/music.wav') response.end(wav());
    else if (path === '/fake.jpg') response.end('<html>not a photo</html>');
    else if (path === '/huge.jpg') response.end(jpeg(3000, 1000));
    else if (path === '/heavy.jpg') response.end(Buffer.alloc(1024 * 1024 + 1));
    else if (path === '/to-internal') response.writeHead(302, { location: 'http://169.254.169.254/latest/meta-data' }).end();
    else if (path === '/to-localhost') response.writeHead(302, { location: 'http://localhost/photo.jpg' }).end();
    else if (path === '/to-photo') response.writeHead(302, { location: '/photo.jpg' }).end();
    else if (path === '/loop') response.writeHead(302, { location: '/loop' }).end();
    else if (path === '/slow.jpg') response.write('x');
    else if (path === '/hook-fails') response.writeHead(500).end();
    else if (path === '/hook-flaky') response.writeHead(++flaky < 3 ? 503 : 200).end();
    else if (path.startsWith('/hook')) response.end('ok');
    else response.writeHead(404).end();
  });
  context = await startApp([remote.host], {
    MAX_IMAGE_MB: '1', MAX_IMAGE_MEGAPIXELS: '2', DOWNLOAD_TIMEOUT_SECONDS: '1', RENDER_TIMEOUT_SECONDS: '4', RENDER_CONCURRENCY: '3',
  });
  stop = await startWorker(context.container);
});
afterAll(async () => {
  await stop();
  await context.close();
  await remote.close();
});

type Client = Awaited<ReturnType<typeof context.client>>;

async function finish(client: Client, id: string) {
  return until(async () => {
    const video = (await client.get(`/v1/videos/${id}`)).json();
    return ['ready', 'failed'].includes(video.status) && video;
  }, 40_000);
}

async function run(client: Client, data: object, extra: object = {}) {
  const response = await client.post('/v1/videos', { template: 'tiny', data: { label: 'a', photo: remote.url('/photo.jpg'), ...data }, ...extra });
  expect(response.statusCode).toBe(202);
  return finish(client, response.json().id);
}

test('renders, stores and signs a temporary download link', async () => {
  const video = await run(await context.client(), { photo: remote.url('/to-photo'), music: remote.url('/music.wav') });
  expect(video).toMatchObject({ status: 'ready', progress: 100, error: null });
  const file = Buffer.from(await (await fetch(video.url)).arrayBuffer());
  expect(file.toString('latin1', 4, 8)).toBe('ftyp');
  expect(new Date(video.urlExpiresAt).getTime()).toBeGreaterThan(Date.now());
  // Without the signature the file is private.
  expect((await fetch(video.url.split('?')[0])).status).toBe(403);
  expect((await fetch(video.url.replace(/X-Amz-Expires=\d+/, 'X-Amz-Expires=99999'))).status).toBe(403);
});

test.each([
  ['media_blocked', '/to-internal'], ['media_blocked', '/to-localhost'], ['media_invalid', '/fake.jpg'], ['media_invalid', '/huge.jpg'],
  ['media_invalid', '/heavy.jpg'], ['media_unavailable', '/missing.jpg'], ['media_unavailable', '/loop'],
])('fails with %s for %s and gives the month back', async (code, path) => {
  const client = await context.client();
  const video = await run(client, { photo: remote.url(path) });
  expect(video).toMatchObject({ status: 'failed', url: null, error: { code } });
  expect(video.error.message).toMatch(/^photo: /);
  expect(video.error.message).not.toMatch(/169\.254|localhost/);
  expect(await client.used()).toBe(0);
});

test('a name that resolves to an internal address is blocked at connection time', async () => {
  const client = await context.client();
  // Public DNS name that answers 127.0.0.1.
  const video = await run(client, { photo: 'http://localtest.me/photo.jpg' });
  expect(video.error.code).toBe('media_blocked');
});

test('slow downloads are cut, retried and then fail', async () => {
  const client = await context.client();
  const before = remote.received.filter((r) => r.path === '/slow.jpg').length;
  const video = await run(client, { photo: remote.url('/slow.jpg') });
  expect(video.error.code).toBe('media_unavailable');
  expect(remote.received.filter((r) => r.path === '/slow.jpg').length - before).toBe(3);
  expect(await client.used()).toBe(0);
});

test('rendering is killed at the time limit and leaves nothing behind', async () => {
  const client = await context.client();
  const { id } = (await client.post('/v1/videos', { template: 'endless', data: {} })).json();
  expect(await finish(client, id)).toMatchObject({ status: 'failed', error: { code: 'render_timeout' } });
  expect(await client.used()).toBe(0);
  const pids = (await readdir('/proc')).filter((name) => /^\d+$/.test(name));
  const commands = await Promise.all(pids.map((pid) => readFile(`/proc/${pid}/cmdline`, 'utf8').catch(() => '')));
  // Other tests of this file run one after the other, so no render should be alive now.
  expect(commands.filter((command) => /render-process|^ffmpeg/.test(command))).toEqual([]);
  expect(await readdir(context.workDir)).toEqual([]);
});

test('sends a signed webhook when the video is ready and when it fails', async () => {
  const client = await context.client({ mode: 'test' });
  const ready = await run(client, {}, { webhookUrl: remote.url('/hook-ready') });
  const failed = await run(client, { photo: remote.url('/fake.jpg') }, { webhookUrl: remote.url('/hook-failed') });
  const [first, second] = await Promise.all(['/hook-ready', '/hook-failed'].map((path) => until(() => remote.received.find((r) => r.path === path))));
  expect(verify(first!.body, first!.headers['vertikal-signature'] as string, client.webhookSecret, Date.now() / 1000)).toBe(true);
  expect(JSON.parse(first!.body)).toMatchObject({ event: 'video.ready', data: { id: ready.id, status: 'ready', test: true } });
  expect(JSON.parse(second!.body)).toMatchObject({ event: 'video.failed', data: { id: failed.id, error: { code: 'media_invalid' } } });
});

test('retries the webhook with growing waits, then gives up', async () => {
  const { pool } = context.container.db;
  const client = await context.client();
  const row = async (id: string) =>
    (await pool.query('SELECT status, attempts, last_error, extract(epoch FROM next_attempt_at - now())::int AS wait FROM webhook_deliveries WHERE video_id = $1', [id])).rows[0];
  const skipWait = (id: string) => pool.query("UPDATE webhook_deliveries SET next_attempt_at = now() WHERE video_id = $1 AND status = 'pending'", [id]);

  const recovering = await run(client, {}, { webhookUrl: remote.url('/hook-flaky') });
  await until(async () => (await row(recovering.id)).last_error);
  expect((await row(recovering.id)).wait).toBeGreaterThan(20);
  await skipWait(recovering.id);
  await until(async () => (await row(recovering.id)).attempts === 2 && (await row(recovering.id)).wait > 100);
  await skipWait(recovering.id);
  await until(async () => (await row(recovering.id)).status === 'delivered');

  const hopeless = await run(client, {}, { webhookUrl: remote.url('/hook-fails') });
  await until(async () => (await row(hopeless.id)).last_error);
  await pool.query("UPDATE webhook_deliveries SET attempts = 7, next_attempt_at = now() WHERE video_id = $1", [hopeless.id]);
  expect(await until(async () => (await row(hopeless.id)).status === 'failed' && row(hopeless.id))).toMatchObject({ attempts: 8, last_error: 'Receiver answered with status 500' });
});

test('recovers videos whose job was lost, and stops after too many crashes', async () => {
  const client = await context.client();
  const { videos, db } = context.container;
  const data = { label: 'a', photo: remote.url('/photo.jpg') };
  // Stored but never queued, as when Redis is down; and rendering when its worker died.
  const queueAdd = context.container.queue.add;
  context.container.queue.add = async () => { throw new Error('Redis is down'); };
  const ids = [];
  for (let i = 0; i < 3; i++) ids.push((await client.post('/v1/videos', { template: 'tiny', data })).json().id as string);
  context.container.queue.add = queueAdd;
  const [lost, orphan, cursed] = ids as [string, string, string];
  await db.pool.query("UPDATE videos SET created_at = now() - interval '1 hour' WHERE id = ANY($1)", [ids]);
  await db.pool.query("UPDATE videos SET status = 'rendering', attempts = 1, started_at = now() - interval '1 hour' WHERE id = $1", [orphan]);
  await db.pool.query("UPDATE videos SET status = 'rendering', attempts = 3, started_at = now() - interval '1 hour' WHERE id = $1", [cursed]);
  const stranded = await videos.findStranded(30, 60);
  expect(stranded.sort()).toEqual([...ids].sort());
  await context.container.queue.add(stranded);
  expect((await finish(client, lost)).status).toBe('ready');
  expect((await finish(client, orphan)).status).toBe('ready');
  expect((await finish(client, cursed)).error.code).toBe('render_failed');
  expect(await client.used()).toBe(2);
});
