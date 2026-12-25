import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startApp } from '../support/app.ts';
import { jpeg } from '../support/images.ts';

let context: Awaited<ReturnType<typeof startApp>>;
let admin: ReturnType<typeof context.browser>;
beforeAll(async () => {
  context = await startApp([], {}, 'branded-templates');
  const { accounts, signIn } = context.container;
  const token = (await signIn.createLink(await accounts.addAdmin('root@vertikal.example', 'en'))).split('#')[1]!;
  const response = await context.browser('')('POST', '/enter', { token });
  admin = context.browser(String(response.headers['set-cookie']).split(';')[0]!);
});
afterAll(() => context.close());

const tiny = { template: 'tiny', data: { label: 'Segredo do cliente', photo: 'https://example.com/a.jpg' } };
const invitation = (over: object = {}) => ({ name: 'Padaria', email: `${randomUUID()}@padaria.example`, language: 'pt-BR', live: 10, test: 5, ...over });
const events = async (client: string) => (await admin('GET', `/admin/history?client=${client}`)).json().events as { action: string; actor: string | null; actorKind: string; details: Record<string, unknown> }[];
const count = async (table: string, client: string) => Number((await context.container.db.pool.query(`SELECT count(*) FROM ${table} WHERE client_id = $1`, [client])).rows[0].count);

describe('administrators', () => {
  test('are the only ones who get in, on every route', async () => {
    const client = await context.client();
    const owner = await context.person(client.id, 'owner');
    const routes = [
      ['GET', '/admin/clients'], ['POST', '/admin/clients'], ['GET', `/admin/clients/${client.id}`], ['PATCH', `/admin/clients/${client.id}`], ['POST', `/admin/clients/${client.id}/owners`],
      ['POST', `/admin/clients/${client.id}/owners/${owner.id}/invitation`], ['POST', `/admin/clients/${client.id}/close`], ['GET', '/admin/history'],
    ] as const;
    for (const [method, path] of routes) {
      const body = method === 'GET' ? undefined : { name: 'Test client', suspended: true };
      expect((await owner.as(method, path, body)).statusCode, path).toBe(403);
      expect((await context.browser('')(method, path, body)).statusCode, path).toBe(401);
      if (method !== 'GET') expect((await admin(method, path, body, { origin: 'https://evil.example' })).statusCode, path).toBe(403);
    }
    expect((await admin('GET', `/admin/clients/${client.id}`)).json().status).toBe('active');
  });

  test('do not reach the videos, files or brands of clients', async () => {
    for (const path of ['/v1/videos', '/videos', '/v1/files', '/v1/brands', '/keys', '/webhook-secret', '/members', '/batches']) expect((await admin('GET', path)).statusCode, path).toBe(403);
    const client = await context.client();
    await client.post('/v1/videos', tiny);
    const seen = (await admin('GET', '/admin/clients')).body + (await admin('GET', `/admin/clients/${client.id}`)).body + (await admin('GET', '/admin/history')).body;
    expect(seen).not.toContain('Segredo do cliente');
    expect(seen).not.toContain(client.key.secret);
    expect(seen).not.toContain('whsec_');
  });
});

describe('a client', () => {
  test('is invited with its owner and limits, who get in and make videos', async () => {
    const body = invitation();
    const answer = await admin('POST', '/admin/clients', body);
    expect(answer.statusCode).toBe(201);
    const { id, link } = answer.json();
    expect(link).toBeNull();
    const mail = context.mails.find(({ to }) => to === body.email)!;
    expect(mail.text).toContain('Padaria');
    const entered = await context.browser('')('POST', '/enter', { token: mail.text.match(/#(\S+)/)![1]! });
    const owner = context.browser(String(entered.headers['set-cookie']).split(';')[0]!);
    expect((await owner('POST', '/v1/videos', tiny)).statusCode).toBe(202);
    expect((await admin('GET', `/admin/clients/${id}`)).json()).toMatchObject({
      name: 'Padaria', status: 'active', live: { used: 1, limit: 10 }, test: { used: 0, limit: 5 }, people: 1, failures: 0, owners: [{ email: body.email, joinedAt: expect.any(String) }], months: [{ live: 1, test: 0 }],
    });
    expect(await events(id)).toMatchObject([{ action: 'client_invited', actor: 'root@vertikal.example', details: { email: body.email, live: 10, test: 5 } }]);

    const before = (await admin('GET', '/admin/clients')).json().clients.length;
    expect((await admin('POST', '/admin/clients', body)).json().error.code).toBe('email_taken');
    expect((await admin('POST', '/admin/clients', invitation({ email: 'x' }))).statusCode).toBe(422);
    expect((await admin('GET', '/admin/clients')).json().clients).toHaveLength(before);
  });

  test('gets a link to copy when the installation sends no e-mail', async () => {
    const { signIn } = context.container;
    Object.defineProperty(signIn, 'canSend', { value: false, configurable: true });
    try {
      const { link } = (await admin('POST', '/admin/clients', invitation())).json();
      expect(link).toMatch(/\/pt-br\/enter\/#/);
      expect((await context.browser('')('POST', '/enter', { token: link.split('#')[1] })).statusCode).toBe(200);
    } finally {
      Reflect.deleteProperty(signIn, 'canSend');
    }
  });

  test('has its limits changed, and is suspended and resumed', async () => {
    const client = await context.client();
    const owner = await context.person(client.id);
    expect((await admin('PATCH', `/admin/clients/${client.id}`, { live: 1 })).statusCode).toBe(204);
    expect((await owner.as('POST', '/v1/videos', tiny)).statusCode).toBe(202);
    expect((await client.post('/v1/videos', tiny)).statusCode).toBe(402);
    await admin('PATCH', `/admin/clients/${client.id}`, { suspended: true });
    expect((await client.get('/v1/videos')).json().error.code).toBe('account_suspended');
    expect((await owner.as('GET', '/videos')).json().error.code).toBe('account_suspended');
    expect((await admin('GET', `/admin/clients/${client.id}`)).json().status).toBe('suspended');
    await admin('PATCH', `/admin/clients/${client.id}`, { suspended: true });
    await admin('PATCH', `/admin/clients/${client.id}`, { suspended: false });
    expect((await client.get('/v1/videos')).statusCode).toBe(200);
    expect((await events(client.id)).map(({ action }) => action)).toEqual(['client_resumed', 'client_suspended', 'limits_changed']);
    expect((await admin('PATCH', `/admin/clients/${client.id}`, { live: -1 })).statusCode).toBe(422);
    expect((await admin('PATCH', `/admin/clients/${randomUUID()}`, { suspended: true })).statusCode).toBe(404);
  });

  test('leaves in the history what its own people do', async () => {
    const client = await context.client();
    await context.container.access.setClientLimits(client.id, { live: 5, test: 5 });
    const owner = await context.person(client.id);
    const { id: key, secret } = (await owner.as('POST', '/keys', { name: 'Loja', mode: 'live' })).json();
    await owner.as('DELETE', `/keys/${key}`);
    await owner.as('POST', '/webhook-secret');
    const { id } = (await owner.as('POST', '/members', { email: `${randomUUID()}@x.example`, role: 'member', language: 'en' })).json();
    await owner.as('PATCH', `/members/${id}`, { role: 'owner' });
    await owner.as('DELETE', `/members/${id}`);
    const list = await events(client.id);
    expect(list.map(({ action }) => action)).toEqual(['member_removed', 'member_role', 'member_invited', 'webhook_rotated', 'key_revoked', 'key_created']);
    expect(list.every(({ actor, actorKind }) => actor === owner.email && actorKind === 'member')).toBe(true);
    expect(JSON.stringify(list)).not.toContain(secret);
  });

  test('is counted when videos fail, by reason', async () => {
    const client = await context.client();
    for (const code of ['media_unavailable', 'media_unavailable', 'render_failed']) {
      const { id } = (await client.post('/v1/videos', tiny)).json();
      await context.container.db.pool.query("UPDATE videos SET status = 'failed', error_code = $2, error_message = 'x', finished_at = now() WHERE id = $1", [id, code]);
    }
    expect((await admin('GET', `/admin/clients/${client.id}`)).json()).toMatchObject({ failures: 3, failuresByCode: [{ code: 'media_unavailable', count: 2 }, { code: 'render_failed', count: 1 }] });
  });

  test('is closed and erased, with nothing left behind and nobody else touched', async () => {
    const { container } = context;
    const [client, other] = [await context.client(), await context.client()];
    await container.access.setClientLimits(client.id, { live: 50, test: 0 });
    const owner = await context.person(client.id);
    await other.post('/v1/videos', tiny);
    const file = (await client.upload('logo.jpg', jpeg(60, 60))).json();
    await owner.as('POST', '/v1/brands', { name: 'Marca', logoUrl: file.reference });
    const batch = randomUUID();
    await owner.as('PUT', `/batches/${batch}`, { name: 'Lote', total: 2 });
    const [ready, rendering] = (await owner.as('POST', `/batches/${batch}/videos`, { offset: 0, videos: [tiny, tiny] })).json().videos as { id: string }[];
    await client.post('/v1/videos', tiny, { 'idempotency-key': 'k' });
    await container.storage.put(`videos/${ready!.id}`, Buffer.from('mp4'), 'video/mp4');
    await container.db.pool.query("UPDATE videos SET status = 'ready', output_key = $2, finished_at = now() WHERE id = $1", [ready!.id, `videos/${ready!.id}`]);
    await container.db.pool.query("UPDATE videos SET status = 'rendering', attempts = 1, started_at = now() WHERE id = $1", [rendering!.id]);

    expect((await admin('POST', `/admin/clients/${client.id}/close`, { name: 'Another' })).statusCode).toBe(422);
    expect((await owner.as('GET', '/videos')).statusCode).toBe(200);
    expect((await admin('POST', `/admin/clients/${client.id}/close`, { name: 'Test client' })).statusCode).toBe(202);
    expect((await owner.as('GET', '/videos')).statusCode).toBe(401);
    expect((await client.get('/v1/videos')).statusCode).toBe(401);
    expect((await admin('GET', `/admin/clients/${client.id}`)).json().status).toBe('closing');

    // One is still being rendered, so the rest waits for it.
    await container.clientDesk.eraseClosed();
    expect((await admin('GET', `/admin/clients/${client.id}`)).json().status).toBe('closing');
    await expect(container.storage.get(`videos/${ready!.id}`)).rejects.toThrow();
    await container.db.pool.query("UPDATE videos SET status = 'ready', finished_at = now() WHERE id = $1", [rendering!.id]);
    await container.clientDesk.eraseClosed();
    expect((await admin('GET', `/admin/clients/${client.id}`)).json()).toMatchObject({ status: 'closed', people: 0, fileBytes: 0, live: { used: 2 } });
    for (const table of ['members', 'files', 'brands', 'batches', 'webhook_deliveries']) expect(await count(table, client.id), table).toBe(0);
    const { rows } = await container.db.pool.query('SELECT DISTINCT data::text FROM videos WHERE client_id = $1', [client.id]);
    expect(rows).toEqual([{ data: '{}' }]);
    await expect(container.storage.get(`files/${client.id}/${file.id}`)).rejects.toThrow();
    const history = await events(client.id);
    expect(history[0]).toMatchObject({ action: 'client_closed', actor: 'root@vertikal.example' });
    expect(JSON.stringify(history)).not.toContain(owner.email);

    expect((await admin('PATCH', `/admin/clients/${client.id}`, { suspended: false })).statusCode).toBe(404);
    expect((await admin('POST', `/admin/clients/${client.id}/close`, { name: 'Test client' })).statusCode).toBe(404);
    expect((await admin('POST', `/admin/clients/${client.id}/owners`, { email: 'a@b.example', language: 'en' })).statusCode).toBe(403);
    expect((await other.get('/v1/videos')).json().videos).toHaveLength(1);
  });

  test('shows its history in pages', async () => {
    const id = randomUUID();
    for (let i = 0; i < 60; i++) await context.container.history.record({ actor: { kind: 'command' }, action: 'limits_changed', clientId: id, details: { live: i } });
    const first = (await admin('GET', `/admin/history?client=${id}`)).json();
    expect(first.events).toHaveLength(50);
    const second = (await admin('GET', `/admin/history?client=${id}&before=${first.nextCursor}`)).json();
    expect(second.events.map((event: { details: { live: number } }) => event.details.live)).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
    expect(second.nextCursor).toBeNull();
  });
});
