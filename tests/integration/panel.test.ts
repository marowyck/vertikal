import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startApp } from '../support/app.ts';
import { jpeg } from '../support/images.ts';

let context: Awaited<ReturnType<typeof startApp>>;
beforeAll(async () => { context = await startApp([], {}, 'branded-templates'); });
afterAll(() => context.close());

const body = { template: 'tiny', data: { label: 'Olá', photo: 'https://example.com/a.jpg' } };

/** A client with an owner and a member, both signed in. */
async function team(limits: { live?: number; test?: number } = { live: 10, test: 5 }) {
  const client = await context.client();
  await context.container.access.setClientLimits(client.id, limits);
  return { client, owner: await context.person(client.id, 'owner'), member: await context.person(client.id, 'member') };
}

describe('the routes of the API, from the panel', () => {
  test('make videos, previews, files and brands without a key, within the limit of the client', async () => {
    const { client, member } = await team({ live: 2 });
    const { id } = (await member.as('POST', '/v1/videos', body)).json();
    expect((await client.get(`/v1/videos/${id}`)).json().status).toBe('queued');
    expect((await member.as('GET', '/v1/usage')).json()).toMatchObject({ used: 1, limit: 2, remaining: 1, test: false });
    expect((await client.post('/v1/videos', body)).statusCode).toBe(202);
    expect((await member.as('POST', '/v1/videos', body)).json().error.code).toBe('monthly_limit_reached');
    expect((await member.as('POST', '/v1/brands', { name: 'Brasa' })).statusCode).toBe(201);
    const file = await context.app.inject({
      method: 'POST', url: '/app/api/v1/files?name=a.jpg', payload: jpeg(50, 50), headers: { 'content-type': 'application/octet-stream', origin: 'http://localhost:3400' },
    });
    expect(file.statusCode).toBe(401);
    expect((await member.as('DELETE', `/v1/videos/${id}`)).statusCode).toBe(204);
  });

  test('without any limit there is nothing to use, instead of everything', async () => {
    const client = await context.container.access.createClient('No limits');
    const owner = await context.person(client.id);
    expect((await owner.as('POST', '/v1/videos', body)).statusCode).toBe(402);
    expect((await owner.as('POST', '/keys', { name: 'a', mode: 'live' })).statusCode).toBe(422);
  });

  test('refuse other sites, and are not in the public reference', async () => {
    const { owner } = await team();
    for (const [method, path] of [['POST', '/v1/videos'], ['POST', '/v1/brands'], ['POST', '/keys'], ['POST', '/webhook-secret'], ['DELETE', '/v1/videos/x']] as const) {
      expect((await owner.as(method, path, {}, { origin: 'https://evil.example' })).json().error.code, path).toBe('forbidden');
    }
    expect(Object.keys((await context.app.inject('/docs/json')).json().paths).filter((path) => path.includes('/app/'))).toEqual([]);
  });
});

describe('videos', () => {
  test('come with a name, a copy of the request and a file to save', async () => {
    const { client, member } = await team();
    const request = { template: 'branded', format: '1:1', data: { label: 'Olá, "mundo"/2', photo: 'https://example.com/a.jpg', logo: 'https://example.com/b.jpg', agent: { name: 'Ana', city: 'x' } } };
    const { id } = (await client.post('/v1/videos', request)).json();
    const [video] = (await member.as('GET', '/videos?status=queued&template=branded')).json().videos;
    expect(video).toMatchObject({ id, title: 'Olá, "mundo"/2', format: '1:1' });
    expect(video.data).toBeUndefined();
    expect((await client.get('/v1/videos')).json().videos[0].title).toBeUndefined();
    expect((await member.as('GET', `/videos/${id}/request`)).json()).toEqual(request);
    expect((await member.as('GET', `/videos/${id}/file`)).statusCode).toBe(404);

    await context.container.db.pool.query("UPDATE videos SET status = 'ready', output_key = 'some/key', poster_key = 'some/cover', finished_at = now() WHERE id = $1", [id]);
    const file = await member.as('GET', `/videos/${id}/file`);
    expect(file.statusCode).toBe(302);
    expect(decodeURIComponent(decodeURIComponent(String(file.headers.location)))).toContain(`attachment; filename*=UTF-8''Olá-mundo-2-${id.slice(0, 8)}.mp4`);
    expect((await member.as('GET', `/videos/${id}/cover`)).headers.location).toContain('.jpg');

    await member.as('DELETE', `/v1/videos/${id}`);
    for (const path of ['request', 'file', 'cover']) expect((await member.as('GET', `/videos/${id}/${path}`)).statusCode).toBe(404);
  });

  test('belong to one client', async () => {
    const [ours, theirs] = [await team(), await team()];
    const { id } = (await ours.client.post('/v1/videos', body)).json();
    for (const path of [`/videos/${id}/request`, `/videos/${id}/file`, `/videos/${id}/cover`, `/v1/videos/${id}`]) expect((await theirs.owner.as('GET', path)).statusCode, path).toBe(404);
    expect((await theirs.owner.as('DELETE', `/v1/videos/${id}`)).statusCode).toBe(404);
    expect((await theirs.owner.as('GET', '/videos')).json().videos).toEqual([]);
  });
});

describe('usage, keys and the webhook secret', () => {
  test('usage shows both kinds and the months before', async () => {
    const { client, member } = await team({ live: 7, test: 3 });
    await client.post('/v1/videos', body);
    await context.container.db.pool.query("INSERT INTO client_usage (client_id, mode, period, used) VALUES ($1, 'test', '2025-02-01', 4)", [client.id]);
    const usage = (await member.as('GET', '/usage')).json();
    expect(usage).toMatchObject({ live: { used: 1, limit: 7 }, test: { used: 0, limit: 3 } });
    expect(usage.months).toEqual([{ month: new Date().toISOString().slice(0, 7), live: 1, test: 0 }, { month: '2025-02', live: 0, test: 4 }]);
  });

  test('an owner makes keys that work inside the limit of the client, and revokes them', async () => {
    const { client, owner } = await team({ live: 1 });
    expect((await owner.as('POST', '/keys', { name: ' ', mode: 'live' })).statusCode).toBe(422);
    expect((await owner.as('POST', '/keys', { name: 'x', mode: 'test' })).json().error.fields[0].path).toBe('mode');
    const { id, secret } = (await owner.as('POST', '/keys', { name: 'Shop', mode: 'live' })).json();
    const use = () => context.app.inject({ method: 'POST', url: '/v1/videos', payload: body, headers: { authorization: `Bearer ${secret}` } });
    expect((await use()).statusCode).toBe(202);
    expect((await use()).statusCode).toBe(402);
    const listed = await owner.as('GET', '/keys');
    expect(listed.json().keys.find((key: { id: string }) => key.id === id)).toMatchObject({ name: 'Shop', mode: 'live', used: 1, monthlyLimit: null });
    expect(listed.json().keys.some(({ hint }: { hint: string }) => hint === 'panel')).toBe(false);
    expect(listed.body).not.toContain(secret);

    const stranger = (await team()).owner;
    expect((await stranger.as('DELETE', `/keys/${id}`)).statusCode).toBe(404);
    expect((await use()).statusCode).toBe(402);
    expect((await owner.as('DELETE', `/keys/${id}`)).statusCode).toBe(204);
    expect((await use()).statusCode).toBe(401);
    expect((await owner.as('DELETE', `/keys/${client.key.id}`)).statusCode).toBe(204);
  });

  test('the webhook secret is shown and replaced', async () => {
    const { client, owner } = await team();
    expect((await owner.as('GET', '/webhook-secret')).json().secret).toBe(client.webhookSecret);
    const { secret } = (await owner.as('POST', '/webhook-secret')).json();
    expect(secret).toMatch(/^whsec_/);
    expect(secret).not.toBe(client.webhookSecret);
    expect(await context.container.access.webhookSecret(client.id)).toBe(secret);
  });

  test('a member reaches none of it', async () => {
    const { member } = await team();
    for (const [method, path] of [['GET', '/keys'], ['POST', '/keys'], ['DELETE', '/keys/x'], ['GET', '/webhook-secret'], ['POST', '/webhook-secret']] as const) {
      expect((await member.as(method, path)).statusCode, `${method} ${path}`).toBe(403);
    }
  });
});
