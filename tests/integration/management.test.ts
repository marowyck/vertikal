import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startWorker } from '../../src/entrypoints/worker-runtime.ts';
import { startApp } from '../support/app.ts';
import { jpeg } from '../support/images.ts';
import { startRemote, until } from '../support/remote.ts';

let context: Awaited<ReturnType<typeof startApp>>;
let remote: Awaited<ReturnType<typeof startRemote>>;
let stop: Awaited<ReturnType<typeof startWorker>>;
type Client = Awaited<ReturnType<typeof context.client>>;

beforeAll(async () => {
  remote = await startRemote(({ path }, response) => {
    if (path === '/photo.jpg') response.end(jpeg(300, 200));
    else if (path === '/to-internal') response.writeHead(302, { location: 'http://169.254.169.254/' }).end();
    else response.writeHead(404).end();
  });
  context = await startApp([remote.host], { PREVIEWS_PER_MINUTE: '3', PREVIEW_TIMEOUT_SECONDS: '8', DOWNLOAD_TIMEOUT_SECONDS: '2' });
  stop = await startWorker(context.container);
});
afterAll(async () => {
  await stop();
  await context.close();
  await remote.close();
});

const request = (change: object = {}) => ({ template: 'tiny', data: { label: 'a', photo: remote.url('/photo.jpg') }, ...change });
const sql = (text: string, values: unknown[] = []) => context.container.db.pool.query(text, values);

/** Stored but never queued, so that no worker touches it. */
async function createIdle(client: Client, count = 1): Promise<string[]> {
  const { queue } = context.container;
  const add = queue.add;
  queue.add = async () => {};
  const response = await client.post('/v1/videos/batch', { videos: Array(count).fill(request()) });
  queue.add = add;
  return response.json().videos.map((video: { id: string }) => video.id);
}

async function createReady(client: Client, change: object = {}) {
  const { id } = (await client.post('/v1/videos', request(change))).json();
  return until(async () => {
    const video = (await client.get(`/v1/videos/${id}`)).json();
    return video.status === 'ready' && video;
  }, 40_000);
}

describe('formats and covers', () => {
  test('9:16 is the default, and the format asked for is kept', async () => {
    const client = await context.client();
    expect((await client.post('/v1/videos', request())).json().format).toBe('9:16');
    const square = await createReady(client, { format: '1:1' });
    expect(square.format).toBe('1:1');
    const poster = await fetch(square.posterUrl);
    expect(poster.headers.get('content-type')).toBe('image/jpeg');
    const bytes = Buffer.from(await poster.arrayBuffer());
    expect(bytes.readUInt16BE(0)).toBe(0xffd8);
    expect((await fetch(square.posterUrl.split('?')[0])).status).toBe(403);
    const refused = await client.post('/v1/videos', request({ format: '16:9' }));
    expect(refused.json().error.fields[0].path).toBe('format');
  });
});

describe('listing', () => {
  test('walks every video once, newest first, even with equal dates and new arrivals', async () => {
    const client = await context.client();
    const ids = await createIdle(client, 7);
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page: { videos: { id: string }[]; nextCursor: string | null } = (await client.get(`/v1/videos?limit=3${cursor ? `&cursor=${cursor}` : ''}`)).json();
      seen.push(...page.videos.map((video) => video.id));
      if (cursor === null) await createIdle(client);
      cursor = page.nextCursor;
    } while (cursor);
    expect(seen).toHaveLength(7);
    expect([...seen].sort()).toEqual([...ids].sort());
  });
  test('filters, and never shows the videos of another client or the data sent', async () => {
    const [owner, stranger] = [await context.client(), await context.client()];
    const ids = await createIdle(owner, 2);
    await sql("UPDATE videos SET status = 'failed', error_code = 'x', error_message = 'y' WHERE id = $1", [ids[0]]);
    const list = async (query: string) => (await owner.get(`/v1/videos?${query}`)).json().videos.map((video: { id: string }) => video.id);
    expect(await list('status=failed')).toEqual([ids[0]]);
    expect(await list('template=endless')).toEqual([]);
    expect(await list('template=tiny')).toHaveLength(2);
    expect((await stranger.get('/v1/videos')).json()).toEqual({ videos: [], nextCursor: null });
    expect((await owner.get('/v1/videos')).body).not.toContain('photo.jpg');
  });
  test.each(['limit=0', 'limit=101', 'status=done', 'cursor=abc', 'surprise=1'])('refuses ?%s', async (query) => {
    expect((await (await context.client()).get(`/v1/videos?${query}`)).statusCode).toBe(422);
  });
});

describe('deleting', () => {
  test('removes files and data, and the video is gone', async () => {
    const client = await context.client();
    const video = await createReady(client);
    expect((await client.delete(`/v1/videos/${video.id}`)).statusCode).toBe(204);
    expect((await client.get(`/v1/videos/${video.id}`)).statusCode).toBe(404);
    expect((await client.delete(`/v1/videos/${video.id}`)).statusCode).toBe(404);
    expect((await fetch(video.url)).status).toBe(404);
    expect((await fetch(video.posterUrl)).status).toBe(404);
    const { rows } = await sql('SELECT data, output_key, poster_key FROM videos WHERE id = $1', [video.id]);
    expect(rows[0]).toEqual({ data: {}, output_key: null, poster_key: null });
    expect(await client.used()).toBe(1);
  });
  test('cancels a queued video and gives the month back only once', async () => {
    const client = await context.client();
    const [id] = await createIdle(client, 2);
    const codes = (await Promise.all(Array.from({ length: 5 }, () => client.delete(`/v1/videos/${id}`)))).map((r) => r.statusCode);
    expect(codes.sort()).toEqual([204, 404, 404, 404, 404]);
    expect(await client.used()).toBe(1);
    await context.container.queue.add([id!]);
    await sql("UPDATE videos SET created_at = now() - interval '1 hour' WHERE id = $1", [id]);
    expect(await context.container.videos.findStranded(30, 60)).not.toContain(id);
    await context.container.processVideo.execute(id!);
    expect((await sql('SELECT status, attempts FROM videos WHERE id = $1', [id])).rows[0]).toEqual({ status: 'queued', attempts: 0 });
  });
  test('refuses a video being rendered, and one of another client', async () => {
    const [owner, stranger] = [await context.client(), await context.client()];
    const [id] = await createIdle(owner);
    expect((await stranger.delete(`/v1/videos/${id}`)).statusCode).toBe(404);
    await sql("UPDATE videos SET status = 'rendering', attempts = 1, started_at = now() WHERE id = $1", [id]);
    const response = await owner.delete(`/v1/videos/${id}`);
    expect(response.statusCode).toBe(409);
    expect(response.json().error.code).toBe('video_rendering');
  });
});

test('retention erases only what is past its time, and tries again when the storage fails', async () => {
  const client = await context.client();
  const [old, recent] = [await createReady(client), await createReady(client)];
  await sql("UPDATE videos SET finished_at = now() - interval '31 days' WHERE id = $1", [old.id]);
  const { eraseVideos, storage } = context.container;
  const remove = storage.remove;
  storage.remove = async () => { throw new Error('Storage is down'); };
  await eraseVideos.sweep();
  storage.remove = remove;
  expect((await sql('SELECT data, output_key FROM videos WHERE id = $1', [old.id])).rows[0]).toEqual({ data: {}, output_key: expect.any(String) });
  expect((await client.get(`/v1/videos/${old.id}`)).json()).toMatchObject({ status: 'ready', url: null, posterUrl: null, erasedAt: expect.any(String) });
  await eraseVideos.sweep();
  expect((await fetch(old.url)).status).toBe(404);
  expect((await sql('SELECT output_key FROM videos WHERE id = $1', [old.id])).rows[0].output_key).toBeNull();
  expect((await client.get(`/v1/videos/${recent.id}`)).json()).toMatchObject({ erasedAt: null });
  expect((await fetch(recent.url)).status).toBe(200);
  expect(await client.used()).toBe(2);
});

describe('previews', () => {
  test('answers with a picture per scene, uses nothing and leaves nothing', async () => {
    const client = await context.client({ mode: 'test', monthlyLimit: 0 });
    const response = await client.post('/v1/previews', request({ format: '4:5' }));
    expect(response.statusCode).toBe(200);
    const preview = response.json();
    expect(preview).toMatchObject({ template: 'tiny', format: '4:5', test: true, durationSeconds: 1, images: [{ scene: 'only', second: 0.7 }] });
    expect(Buffer.from(preview.images[0].image.split(',')[1], 'base64').readUInt16BE(0)).toBe(0xffd8);
    expect(await client.used()).toBe(0);
    expect((await sql('SELECT count(*)::int AS n FROM videos WHERE client_id = $1', [client.id])).rows[0].n).toBe(0);
    const keys = await context.container.redis.keys(`*${context.container.previewQueueName}*`);
    expect(keys.filter((key) => key.includes(':result:'))).toEqual([]);
  });
  test('checks the request and the files like a real video', async () => {
    const client = await context.client();
    expect((await client.post('/v1/previews', request({ data: { label: '', photo: 'http://127.0.0.1/x' } }))).statusCode).toBe(422);
    expect((await client.post('/v1/previews', request({ webhookUrl: 'https://example.com' }))).statusCode).toBe(422);
    const blocked = await client.post('/v1/previews', request({ data: { label: 'a', photo: remote.url('/to-internal') } }));
    expect(blocked.statusCode).toBe(422);
    expect(blocked.json().error.code).toBe('media_blocked');
  });
  test('has its own limit per minute', async () => {
    const client = await context.client();
    const codes: number[] = [];
    // Seven requests straddle two minutes at most, so one of them has to be refused.
    for (let i = 0; i < 7; i++) codes.push((await client.post('/v1/previews', request({ data: { label: 'a', photo: remote.url('/none.jpg') } }))).statusCode);
    expect(codes).toContain(429);
    expect((await client.get('/v1/videos')).statusCode).toBe(200);
  });
  test('says so when it takes too long', async () => {
    const response = await (await context.client()).post('/v1/previews', { template: 'endless', data: {} });
    expect([500, 503]).toContain(response.statusCode);
    expect(['render_failed', 'preview_unavailable']).toContain(response.json().error.code);
  });
});

test('usage counts the month of the key that asks', async () => {
  const client = await context.client({ mode: 'test', monthlyLimit: 5, requestsPerMinute: 70 });
  await createIdle(client, 2);
  const usage = (await client.get('/v1/usage')).json();
  expect(usage).toMatchObject({ used: 2, limit: 5, remaining: 3, requestsPerMinute: 70, test: true });
  expect(usage.month).toBe(new Date().toISOString().slice(0, 7));
  expect(new Date(usage.resetsAt).getUTCDate()).toBe(1);
  expect((await context.app.inject('/v1/usage')).statusCode).toBe(401);
  expect((await client.delete(`/v1/videos/${randomUUID()}`)).statusCode).toBe(404);
});
