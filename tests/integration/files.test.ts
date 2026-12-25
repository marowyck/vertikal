import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startWorker } from '../../src/entrypoints/worker-runtime.ts';
import { startApp } from '../support/app.ts';
import { jpeg, wav } from '../support/images.ts';
import { startRemote, until } from '../support/remote.ts';

let context: Awaited<ReturnType<typeof startApp>>;
let remote: Awaited<ReturnType<typeof startRemote>>;
beforeAll(async () => {
  remote = await startRemote((_request, response) => void response.end(jpeg(300, 200)));
  context = await startApp([remote.host], { MAX_IMAGE_MB: '2', MAX_AUDIO_MB: '2', MAX_IMAGE_MEGAPIXELS: '2', FILES_MB_PER_CLIENT: '1' }, 'branded-templates');
});
afterAll(async () => {
  await context.close();
  await remote.close();
});

const missing = 'vertikal:file/00000000-0000-4000-8000-000000000000';
const request = (photo: string, extra: object = {}) => ({ template: 'tiny', data: { label: 'a', photo, ...extra } });
const problems = (response: { json(): { error: { fields: { path: string; message: string }[] } } }) =>
  response.json().error.fields.map(({ path, message }) => `${path}: ${message}`);
/** Valid at the start, heavy at the end. */
const heavy = (bytes: number) => Buffer.concat([jpeg(100, 100), Buffer.alloc(bytes)]);

describe('uploading', () => {
  test('keeps a photo and a sound, and lists them in pages with the space used', async () => {
    const client = await context.client();
    const photo = await client.upload('Hambúrguer.jpg', jpeg(300, 200));
    expect(photo.statusCode).toBe(201);
    expect(photo.json()).toMatchObject({
      name: 'Hambúrguer.jpg', kind: 'image', contentType: 'image/jpeg', width: 300, height: 200, thumbnailUrl: null, reference: `vertikal:file/${photo.json().id}`,
    });
    const download = await fetch(photo.json().url);
    expect(Buffer.from(await download.arrayBuffer())).toEqual(jpeg(300, 200));
    expect(download.headers.get('content-disposition')).toContain('Hamb%C3%BArguer.jpg');
    const sound = (await client.upload('jingle.mp3', wav())).json();
    expect(sound).toMatchObject({ kind: 'audio', contentType: 'audio/wav', width: null });

    const first = (await client.get('/v1/files?limit=1')).json();
    expect(first).toMatchObject({ files: [{ id: sound.id }], usedBytes: jpeg(300, 200).length + wav().length, maxBytes: 1024 * 1024 });
    const second = (await client.get(`/v1/files?limit=1&cursor=${first.nextCursor}`)).json();
    expect(second).toMatchObject({ files: [{ id: photo.json().id }], nextCursor: null });
    expect((await client.get('/v1/files?kind=audio')).json().files).toHaveLength(1);
  });

  test.each([
    ['a page', Buffer.from('<html><script>alert(1)</script></html>'), 'not a JPEG'],
    ['an SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'), 'not a JPEG'],
    ['a giant picture', jpeg(3000, 1000), 'resolution is too high'],
    ['a speck', jpeg(4, 4), 'too small'],
  ])('refuses %s, whatever its name', async (_name, bytes, message) => {
    const client = await context.client();
    const response = await client.upload('photo.jpg', bytes);
    expect(response.statusCode).toBe(422);
    expect(response.json().error).toMatchObject({ code: 'media_invalid' });
    expect(response.json().error.message).toContain(message);
    expect((await client.get('/v1/files')).json()).toMatchObject({ files: [], usedBytes: 0 });
  });

  test('refuses too many bytes, JSON, bad names and strangers', async () => {
    const client = await context.client();
    expect((await client.upload('a.jpg', heavy(2 * 1024 * 1024))).statusCode).toBe(413);
    expect((await client.post('/v1/files?name=a.jpg', { a: 1 })).json().error.code).toBe('media_invalid');
    for (const name of ['', '../a.jpg', 'a"b.jpg', 'a\nb.jpg', 'a'.repeat(121)]) expect((await client.upload(name, jpeg(100, 100))).statusCode).toBe(422);
    const stranger = await context.app.inject({ method: 'POST', url: '/v1/files?name=a.jpg', payload: jpeg(100, 100), headers: { 'content-type': 'image/jpeg' } });
    expect(stranger.statusCode).toBe(401);
  });

  test('simultaneous uploads never go over the space', async () => {
    const client = await context.client();
    const answers = await Promise.all(Array.from({ length: 5 }, () => client.upload('a.jpg', heavy(400_000))));
    expect(answers.map(({ statusCode }) => statusCode).sort()).toEqual([201, 201, 507, 507, 507]);
    const { files } = (await client.get('/v1/files')).json();
    expect(files).toHaveLength(2);
    expect((await client.delete(`/v1/files/${files[0].id}`)).statusCode).toBe(204);
    expect((await client.upload('a.jpg', heavy(400_000))).statusCode).toBe(201);
    expect((await fetch(files[0].url)).status).toBe(404);
  });
});

describe('using files', () => {
  test('names a file that is missing, of the wrong kind, or of someone else', async () => {
    const [owner, stranger] = [await context.client(), await context.client()];
    const photo = (await owner.upload('a.jpg', jpeg(300, 200))).json();
    const sound = (await owner.upload('a.wav', wav())).json();
    expect(problems(await owner.post('/v1/videos', request(missing)))).toEqual(['data.photo: There is no such file']);
    expect(problems(await owner.post('/v1/videos', request('vertikal:nonsense')))).toEqual(['data.photo: There is no such file']);
    expect(problems(await owner.post('/v1/videos', request(sound.reference, { music: photo.reference }))))
      .toEqual(['data.photo: This file is not an image', 'data.music: This file is not audio']);

    for (const send of [
      () => stranger.post('/v1/videos', request(photo.reference)), () => stranger.post('/v1/previews', request(photo.reference)),
    ]) expect(problems(await send())).toEqual(['data.photo: There is no such file']);
    expect(problems(await stranger.post('/v1/videos/batch', { videos: [request('https://example.com/a.jpg'), request(photo.reference)] })))
      .toEqual(['videos.1.data.photo: There is no such file']);
    expect(problems(await stranger.post('/v1/brands', { name: 'a', logoUrl: photo.reference }))).toEqual(['logoUrl: There is no such file']);
    expect((await stranger.delete(`/v1/files/${photo.id}`)).json()).toEqual((await stranger.delete('/v1/files/nope')).json());
    expect((await stranger.get('/v1/files')).json().files).toEqual([]);
    await expect(context.container.fileLibrary.read(stranger.id, photo.id)).rejects.toMatchObject({ code: 'media_unavailable' });
    expect(await stranger.used()).toBe(0);
  });

  test('a queued video protects its file, and one that lost it fails without counting', async () => {
    const client = await context.client();
    const photo = (await client.upload('a.jpg', jpeg(300, 200))).json();
    const sound = (await client.upload('a.wav', wav())).json();
    const made = (await client.post('/v1/videos', request(photo.reference, { music: sound.reference }))).json();
    const lost = (await client.upload('b.jpg', jpeg(300, 200))).json();
    const failing = (await client.post('/v1/videos', request(lost.reference))).json();
    const refused = await client.delete(`/v1/files/${photo.id}`);
    expect(refused.statusCode).toBe(409);
    expect(refused.json().error.code).toBe('file_in_use');
    await context.container.db.pool.query('DELETE FROM files WHERE id = $1', [lost.id]);

    const stop = await startWorker(context.container);
    try {
      const finished = (id: string) => until(async () => {
        const video = (await client.get(`/v1/videos/${id}`)).json();
        return ['ready', 'failed'].includes(video.status) && video;
      }, 40_000);
      expect(await finished(made.id)).toMatchObject({ status: 'ready' });
      expect(await finished(failing.id)).toMatchObject({ status: 'failed', error: { code: 'media_unavailable', message: expect.stringContaining('deleted') } });
      expect(await client.used()).toBe(1);
      expect((await client.post('/v1/previews', request(photo.reference))).statusCode).toBe(200);

      // The worker also draws the small pictures, and does not insist on damaged ones.
      const damaged = Buffer.concat([jpeg(300, 200).subarray(0, jpeg(300, 200).length - 400), Buffer.alloc(50)]);
      expect((await client.upload('damaged.jpg', damaged)).statusCode).toBe(201);
      const page: { files: { id: string; thumbnailUrl: string }[] } = await until(async () => {
        const { rows } = await context.container.db.pool.query("SELECT 1 FROM files WHERE client_id = $1 AND kind = 'image' AND thumbnail_tried_at IS NULL", [client.id]);
        return rows.length === 0 && (await client.get('/v1/files')).json();
      }, 40_000);
      const { thumbnailUrl } = page.files.find(({ id }) => id === photo.id)!;
      expect((await fetch(thumbnailUrl)).headers.get('content-type')).toBe('image/jpeg');
      expect((await client.delete(`/v1/files/${photo.id}`)).statusCode).toBe(204);
      expect((await fetch(thumbnailUrl)).status).toBe(404);
    } finally {
      await stop();
    }
  });
});

describe('brands', () => {
  const brand = { name: 'Brasa', primaryColor: '#F2A413', contact: 'brasa.example', locale: 'en' };
  const dataOf = async (id: string) => (await context.container.db.pool.query('SELECT data FROM videos WHERE id = $1', [id])).rows[0].data;

  test('the first is the default, and another takes its place when it goes', async () => {
    const client = await context.client();
    const first = (await client.post('/v1/brands', brand)).json();
    expect(first).toMatchObject({ ...brand, isDefault: true });
    const second = (await client.post('/v1/brands', { name: 'Two' })).json();
    expect(second).toEqual({ id: second.id, name: 'Two', isDefault: false });
    expect((await client.put(`/v1/brands/${second.id}`, { name: 'Second', isDefault: true })).json()).toMatchObject({ name: 'Second', isDefault: true });
    const list = async () => (await client.get('/v1/brands')).json().brands.map((b: { name: string; isDefault: boolean }) => [b.name, b.isDefault]);
    expect(await list()).toEqual([['Brasa', false], ['Second', true]]);
    expect((await client.delete(`/v1/brands/${second.id}`)).statusCode).toBe(204);
    expect(await list()).toEqual([['Brasa', true]]);
  });

  test('checks the fields and the number of brands, even when sent together', async () => {
    const client = await context.client();
    expect(problems(await client.post('/v1/brands', { name: '', primaryColor: 'red', logoUrl: 'http://127.0.0.1/a.png', other: 1 })).map((p) => p.split(':')[0]))
      .toEqual(['name', 'primaryColor', '']);
    expect(problems(await client.post('/v1/brands', { name: 'a', logoUrl: 'http://127.0.0.1/a.png' }))).toEqual(['logoUrl: Address is not allowed']);
    const answers = await Promise.all(Array.from({ length: 24 }, (_, index) => client.post('/v1/brands', { name: `Brand ${index}`, isDefault: true })));
    expect(answers.filter(({ statusCode }) => statusCode === 201)).toHaveLength(20);
    expect((await client.get('/v1/brands')).json().brands.filter((b: { isDefault: boolean }) => b.isDefault)).toHaveLength(1);
  });

  test('belong to one client', async () => {
    const [owner, stranger] = [await context.client(), await context.client()];
    const { id } = (await owner.post('/v1/brands', brand)).json();
    expect((await stranger.put(`/v1/brands/${id}`, brand)).statusCode).toBe(404);
    expect((await stranger.delete(`/v1/brands/${id}`)).statusCode).toBe(404);
    expect((await stranger.get('/v1/brands')).json().brands).toEqual([]);
    for (const name of [id, 'default', 'nonsense']) {
      expect(problems(await stranger.post('/v1/videos', { ...request('https://example.com/a.jpg'), brand: name }))).toEqual(['brand: There is no such brand']);
    }
  });

  test('fill in only what is missing, are kept with the video, and protect their logo', async () => {
    const client = await context.client();
    const logo = (await client.upload('logo.png', jpeg(100, 100))).json();
    const saved = (await client.post('/v1/brands', { ...brand, logoUrl: logo.reference })).json();
    const branded = { template: 'branded', data: { photo: 'https://example.com/a.jpg', label: 'mine' }, brand: 'default' };
    const { id } = (await client.post('/v1/videos', branded)).json();
    const expected = { label: 'mine', photo: 'https://example.com/a.jpg', logo: logo.reference, agent: { name: 'Brasa', city: 'here' } };
    expect(await dataOf(id)).toEqual(expected);
    const partial = (await client.post('/v1/videos', { ...branded, brand: saved.id, data: { ...branded.data, agent: { name: 'Ana' } } })).json();
    expect((await dataOf(partial.id)).agent).toEqual({ name: 'Ana', city: 'here' });
    expect(problems(await client.post('/v1/videos', { ...branded, brand: undefined }))).not.toEqual([]);

    const first = await client.post('/v1/videos', branded, { 'idempotency-key': 'one' });
    await client.put(`/v1/brands/${saved.id}`, { name: 'Renamed' });
    expect(await dataOf(id)).toEqual(expected);
    expect((await client.delete(`/v1/files/${logo.id}`)).statusCode).toBe(409);
    // Repeating a request gives the first answer, even if the brand is gone.
    await client.delete(`/v1/brands/${saved.id}`);
    expect((await client.post('/v1/videos', branded, { 'idempotency-key': 'one' })).json()).toEqual(first.json());
    expect((await client.post('/v1/videos', branded)).statusCode).toBe(422);
  });

  test('protect their files', async () => {
    const client = await context.client();
    const logo = (await client.upload('logo.jpg', jpeg(100, 100))).json();
    const { id } = (await client.post('/v1/brands', { name: 'a', logoUrl: logo.reference })).json();
    expect((await client.delete(`/v1/files/${logo.id}`)).json().error.message).toContain('brand');
    await client.delete(`/v1/brands/${id}`);
    expect((await client.delete(`/v1/files/${logo.id}`)).statusCode).toBe(204);
  });
});
