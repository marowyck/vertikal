import { readFile } from 'node:fs/promises';
import { describe, expect, test } from 'vitest';
import { sdkTypes } from '../../scripts/sdk-types.ts';
import { Vertikal, type VertikalError, type VideoRequest, verifyWebhook } from '../../sdk/src/index.ts';
import { sign } from '../../src/modules/notifications/index.ts';

const json = (status: number, body: unknown, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers });
const request: VideoRequest = { template: 'story', data: { slides: [{ title: 'a' }, { title: 'b' }, { title: 'c' }], primaryColor: '#112233' } };

/** Answers with each reply in turn and remembers what was sent. */
function scripted(...replies: (Response | Error)[]) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fake = (async (url: URL, init: RequestInit) => {
    calls.push({ url: String(url), init });
    const reply = replies.shift()!;
    if (reply instanceof Error) throw reply;
    return reply;
  }) as unknown as typeof fetch;
  return { calls, client: new Vertikal({ apiKey: 'k', baseUrl: 'https://api.test/', fetch: fake }) };
}

test('the generated types match the templates', async () => {
  // Run `npm run build:sdk` after changing a schema.
  expect(await readFile('sdk/src/templates.ts', 'utf8').then((text) => text.replaceAll('\r\n', '\n'))).toBe(await sdkTypes());
});

describe('retries', () => {
  test('repeats a creation with the same Idempotency-Key', async () => {
    const { client, calls } = scripted(new TypeError('socket closed'), json(429, {}, { 'retry-after': '0' }), json(202, { id: '1' }));
    expect(await client.videos.create(request)).toEqual({ id: '1' });
    expect(calls).toHaveLength(3);
    const keys = calls.map(({ init }) => (init.headers as Record<string, string>)['idempotency-key']);
    expect(new Set(keys).size).toBe(1);
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(calls[0]!.url).toBe('https://api.test/v1/videos');
  });
  test('does not repeat a refusal, and explains the fields', async () => {
    const { client, calls } = scripted(json(422, { error: { code: 'validation_failed', message: 'Some fields are invalid', fields: [{ path: 'data.price', message: 'Too small' }] } }));
    const error = await client.videos.create(request).catch((reason: VertikalError) => reason) as VertikalError;
    expect(error).toMatchObject({ code: 'validation_failed', status: 422, fields: [{ path: 'data.price', message: 'Too small' }] });
    expect(error.message).toContain('data.price: Too small');
    expect(calls).toHaveLength(1);
  });
  test('gives up in the end, and survives answers that are not JSON', async () => {
    const page = () => new Response('<html>Bad gateway</html>', { status: 502, headers: { 'retry-after': '0' } });
    const { client, calls } = scripted(page(), page(), page(), page());
    await expect(client.usage()).rejects.toMatchObject({ status: 502, code: 'unexpected_response' });
    expect(calls).toHaveLength(4);
  });
  test('stops when told to', async () => {
    const { client } = scripted(json(200, { status: 'queued' }));
    await expect(client.videos.waitUntilReady('1', { signal: AbortSignal.timeout(30) })).rejects.toMatchObject({ name: 'TimeoutError' });
  });
});

test('verifies webhooks signed by the API', async () => {
  const body = '{"event":"video.ready"}';
  const now = new Date(1_000_000);
  const signature = sign(body, 'secret', 1000);
  expect(await verifyWebhook(body, signature, 'secret', { now })).toEqual({ event: 'video.ready' });
  await expect(verifyWebhook(`${body} `, signature, 'secret', { now })).rejects.toThrow('does not match');
  await expect(verifyWebhook(body, signature, 'other', { now })).rejects.toThrow('does not match');
  await expect(verifyWebhook(body, signature, 'secret', { now: new Date(1_301_000) })).rejects.toThrow('too old');
  await expect(verifyWebhook(body, null, 'secret', { now })).rejects.toThrow('Missing');
});

test('uploads bytes, and does not repeat an upload that may have arrived', async () => {
  const { client, calls } = scripted(json(429, {}, { 'retry-after': '0' }), json(201, { id: '1' }), new TypeError('socket closed'));
  expect(await client.files.upload(new Uint8Array([1, 2]), { name: 'café.jpg' })).toEqual({ id: '1' });
  expect(calls[0]!.url).toBe('https://api.test/v1/files?name=caf%C3%A9.jpg');
  expect(calls[0]!.init).toMatchObject({ body: new Uint8Array([1, 2]), headers: { 'content-type': 'application/octet-stream' } });
  await expect(client.files.upload(new Blob(['a']), { name: 'a' })).rejects.toMatchObject({ code: 'network_error' });
  expect(calls).toHaveLength(3);
});

test('with a brand, the fields it fills in may be left out', () => {
  const request: VideoRequest = { template: 'story', data: { slides: [{ title: 'a' }, { title: 'b' }, { title: 'c' }] }, brand: 'default' };
  // @ts-expect-error Without one, the colour is required.
  const incomplete: VideoRequest = { template: 'story', data: { slides: [] } };
  expect([request, incomplete]).toHaveLength(2);
});
