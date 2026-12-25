import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startApp } from '../support/app.ts';

let context: Awaited<ReturnType<typeof startApp>>;
beforeAll(async () => { context = await startApp(); });
afterAll(() => context.close());

const body = { template: 'tiny', data: { label: 'Olá', photo: 'https://example.com/a.jpg' } };

describe('authentication', () => {
  test.each([undefined, 'Bearer', 'Bearer vk_live_wrong', `Bearer vk_live_${'a'.repeat(43)}`, `Basic vk_live_${'a'.repeat(43)}`])('refuses %s', async (authorization) => {
    const response = await context.app.inject({ method: 'POST', url: '/v1/videos', payload: body, headers: authorization ? { authorization } : {} });
    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe('unauthorized');
  });
  test('a revoked key stops working', async () => {
    const client = await context.client();
    await context.container.access.revokeKey(client.key.id);
    expect((await client.post('/v1/videos', body)).statusCode).toBe(401);
  });
  test('the database never sees the key', async () => {
    const { key } = await context.client();
    const { rows } = await context.container.db.pool.query('SELECT row_to_json(k)::text AS row FROM api_keys k WHERE id = $1', [key.id]);
    expect(rows[0].row).not.toContain(key.secret);
  });
  test('guessing keys from one address is slowed down', async () => {
    const guess = () => context.app.inject({ url: '/v1/videos/x', remoteAddress: '203.0.113.9', headers: { authorization: 'Bearer nope' } });
    const codes = [];
    for (let i = 0; i < 32; i++) codes.push((await guess()).statusCode);
    expect(codes[0]).toBe(401);
    expect(codes.at(-1)).toBe(429);
  });
});

describe('creating videos', () => {
  test('answers 202 with the id, and the video can be read', async () => {
    const client = await context.client();
    const response = await client.post('/v1/videos', body);
    expect(response.statusCode).toBe(202);
    expect(response.json()).toMatchObject({ status: 'queued', template: 'tiny', test: false });
    expect(response.headers.location).toBe(`/v1/videos/${response.json().id}`);
    expect((await client.get(`/v1/videos/${response.json().id}`)).json()).toMatchObject({ status: 'queued', progress: 0, url: null, error: null });
  });
  test('a client never sees the videos of another', async () => {
    const [owner, stranger] = [await context.client(), await context.client()];
    const { id } = (await owner.post('/v1/videos', body)).json();
    const response = await stranger.get(`/v1/videos/${id}`);
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual((await stranger.get('/v1/videos/not-an-id')).json());
  });
  test('names each invalid field', async () => {
    const client = await context.client();
    const response = await client.post('/v1/videos', { template: 'tiny', data: { label: '', photo: 'http://127.0.0.1/x', extra: 1 }, webhookUrl: 'http://example.com' });
    expect(response.statusCode).toBe(422);
    expect(response.json().error.fields.map((f: { path: string }) => f.path)).toEqual(['webhookUrl', 'data.label', 'data']);
    expect((await client.post('/v1/videos', { template: 'nope', data: {} })).json().error.fields[0].path).toBe('template');
    expect(await client.used()).toBe(0);
  });
  test.each(['http://localhost/a.jpg', 'http://169.254.169.254/a.jpg', 'http://[::1]/a.jpg', 'http://redis/a.jpg', 'http://example.com:6379/'])('refuses the internal URL %s', async (photo) => {
    const response = await (await context.client()).post('/v1/videos', { template: 'tiny', data: { label: 'a', photo } });
    expect(response.statusCode).toBe(422);
    expect(response.json().error.fields[0].path).toBe('data.photo');
  });
  test('broken JSON and large bodies are client errors', async () => {
    const client = await context.client();
    const send = (payload: string) => context.app.inject({ method: 'POST', url: '/v1/videos', payload, headers: { authorization: `Bearer ${client.key.secret}`, 'content-type': 'application/json' } });
    expect((await send('{')).statusCode).toBe(400);
    expect((await send(`"${'a'.repeat(70_000)}"`)).statusCode).toBe(413);
  });
});

describe('limits', () => {
  test('requests per minute', async () => {
    const client = await context.client({ requestsPerMinute: 2 });
    // Three requests may straddle a minute; five cannot all pass.
    const responses = [];
    for (let i = 0; i < 5; i++) responses.push(await client.get('/v1/videos/x'));
    const limited = responses.find((r) => r.statusCode === 429)!;
    expect(limited.json().error.code).toBe('rate_limited');
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
  });
  test('the monthly limit holds under simultaneous requests', async () => {
    const client = await context.client({ monthlyLimit: 5 });
    const codes = (await Promise.all(Array.from({ length: 20 }, () => client.post('/v1/videos', body)))).map((r) => r.statusCode);
    expect(codes.filter((code) => code === 202)).toHaveLength(5);
    expect(codes.filter((code) => code === 402)).toHaveLength(15);
    expect(await client.used()).toBe(5);
  });
});

describe('batch', () => {
  const batch = (n: number) => ({ videos: Array(n).fill(body) });
  test('creates up to 100 videos, in order', async () => {
    const client = await context.client();
    const response = await client.post('/v1/videos/batch', batch(100));
    expect(response.statusCode).toBe(202);
    expect(new Set(response.json().videos.map((v: { id: string }) => v.id)).size).toBe(100);
    expect(await client.used()).toBe(100);
  });
  test('is all or nothing', async () => {
    const client = await context.client({ monthlyLimit: 3 });
    expect((await client.post('/v1/videos/batch', batch(101))).statusCode).toBe(422);
    expect((await client.post('/v1/videos/batch', batch(0))).statusCode).toBe(422);
    expect((await client.post('/v1/videos/batch', batch(4))).statusCode).toBe(402);
    const mixed = await client.post('/v1/videos/batch', { videos: [body, { ...body, data: { ...body.data, label: '' } }] });
    expect(mixed.json().error.fields[0].path).toBe('videos.1.data.label');
    expect(await client.used()).toBe(0);
  });
});

describe('Idempotency-Key', () => {
  test('repeats the first answer, even for simultaneous requests', async () => {
    const client = await context.client();
    const responses = await Promise.all(Array.from({ length: 6 }, () => client.post('/v1/videos', body, { 'idempotency-key': 'order-1' })));
    expect(new Set(responses.map((r) => r.json().id)).size).toBe(1);
    expect(responses.filter((r) => r.headers['idempotency-replayed'] === 'true')).toHaveLength(5);
    expect(await client.used()).toBe(1);
  });
  test('refuses the same key with another request, and is private to each client', async () => {
    const [client, other] = [await context.client(), await context.client()];
    const first = await client.post('/v1/videos', body, { 'idempotency-key': 'k' });
    expect((await client.post('/v1/videos', { ...body, data: { ...body.data, label: 'b' } }, { 'idempotency-key': 'k' })).statusCode).toBe(409);
    expect((await other.post('/v1/videos', body, { 'idempotency-key': 'k' })).json().id).not.toBe(first.json().id);
  });
  test('a refused request does not use up the key', async () => {
    const client = await context.client({ monthlyLimit: 0 });
    expect((await client.post('/v1/videos', body, { 'idempotency-key': 'k' })).statusCode).toBe(402);
    await context.container.db.pool.query('UPDATE api_keys SET monthly_limit = 1 WHERE id = $1', [client.key.id]);
    expect((await client.post('/v1/videos', body, { 'idempotency-key': 'k' })).statusCode).toBe(202);
  });
});

test('templates and documentation come from the template folders', async () => {
  const { templates } = (await context.app.inject('/v1/templates')).json();
  expect(templates.map((t: { id: string }) => t.id)).toEqual(['endless', 'tiny']);
  expect(templates[1].fields.properties.label).toMatchObject({ type: 'string', maxLength: 20 });
  const docs = (await context.app.inject('/docs/json')).json();
  expect(Object.keys(docs.paths)).toEqual(expect.arrayContaining(['/v1/templates', '/v1/videos', '/v1/videos/batch', '/v1/videos/{id}']));
  expect(docs.paths['/v1/videos'].post.requestBody.content['application/json'].schema.oneOf).toHaveLength(2);
});
