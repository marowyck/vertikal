import { randomUUID } from 'node:crypto';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { Database } from '../../src/shared/database.ts';
import { startApp } from '../support/app.ts';
import { until } from '../support/remote.ts';

let context: Awaited<ReturnType<typeof startApp>>;
beforeAll(async () => { context = await startApp(['photos.test:80']); });
afterAll(() => context.close());

const sql = (text: string, values: unknown[] = []) => context.container.db.pool.query(text, values);
const nobody = (...parameters: Parameters<ReturnType<typeof context.browser>>) => context.browser('')(...parameters);
const code = (response: { json(): { error?: { code: string } } }) => response.json().error?.code;
const video = () => ({ template: 'tiny', data: { label: 'a', photo: 'http://photos.test/a.jpg' } });

async function linkFor(email: string): Promise<string> {
  const before = context.mails.length;
  expect((await nobody('POST', '/login', { email, language: 'pt-BR' })).statusCode).toBe(202);
  const mail = await until(() => context.mails[before]);
  return /http\S+#(\S+)/.exec(mail.text)![1]!;
}

describe('signing in', () => {
  test('a link sent by e-mail opens a session, once', async () => {
    const { id } = await context.client();
    const { email } = await context.person(id);
    const token = await linkFor(email.toUpperCase());
    const mail = context.mails.at(-1)!;
    expect(mail).toMatchObject({ to: email, subject: 'Seu link para entrar no Vertikal' });
    expect(mail.text).toContain('http://localhost:3400/pt-br/enter/#');
    const [first, second] = await Promise.all([nobody('POST', '/enter', { token }), nobody('POST', '/enter', { token })]);
    expect([first.statusCode, second.statusCode].sort()).toEqual([200, 400]);
    const cookie = String([first, second].find(({ statusCode }) => statusCode === 200)!.headers['set-cookie']);
    expect(cookie).toMatch(/^vertikal=[\w-]{43}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=/);
    expect((await context.browser(cookie.split(';')[0]!)('GET', '/me')).json()).toMatchObject({ kind: 'member', email, role: 'owner', client: 'Test client', language: 'pt-BR' });
    const { rows } = await sql('SELECT token_hash FROM sessions');
    expect(JSON.stringify(rows)).not.toContain(cookie.slice(9, 52));
  });

  test('an unknown address gets the same answer and no message', async () => {
    const before = context.mails.length;
    const response = await nobody('POST', '/login', { email: 'nobody@acme.example', language: 'en' });
    expect([response.statusCode, response.json()]).toEqual([202, {}]);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(context.mails).toHaveLength(before);
  });

  test('an expired or made-up link is refused', async () => {
    const { email } = await context.person((await context.client()).id);
    const token = await linkFor(email);
    await sql("UPDATE login_links SET expires_at = now() - interval '1 second'");
    for (const attempt of [token, 'x'.repeat(43), '', "' OR 1=1"]) {
      expect(code(await nobody('POST', '/enter', { token: attempt }))).toBe('link_invalid');
    }
  });

  test('one address only receives a few links per hour, without saying so', async () => {
    const { email } = await context.person((await context.client()).id);
    const before = context.mails.length;
    for (let i = 0; i < 8; i++) expect((await nobody('POST', '/login', { email, language: 'en' })).statusCode).toBe(202);
    await until(() => context.mails.length >= before + 5);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(context.mails).toHaveLength(before + 5);
  });

  test('too many attempts from one place are stopped', async () => {
    const attempt = () => context.app.inject({
      method: 'POST', url: '/app/api/enter', payload: { token: 'x'.repeat(43) }, headers: { origin: 'http://localhost:3400' }, remoteAddress: '203.0.113.9',
    });
    const codes = await Promise.all(Array.from({ length: 65 }, async () => code(await attempt())));
    expect(codes.filter((value) => value === 'rate_limited')).toHaveLength(5);
  });
});

describe('sessions', () => {
  test('another site cannot act with the cookie of this one', async () => {
    const { as } = await context.person((await context.client()).id);
    for (const origin of ['https://evil.example', 'null', 'http://localhost:3400.evil.example', '']) {
      expect(code(await as('POST', '/logout', undefined, { origin }))).toBe('forbidden');
    }
    expect((await as('GET', '/me')).statusCode).toBe(200);
  });

  test('leaving ends the session, and the others can be ended from one', async () => {
    const { container, browser } = context;
    const person = await context.person((await context.client()).id);
    const enter = async () => {
      const response = await nobody('POST', '/enter', { token: (await container.signIn.createLink(person)).split('#')[1] }, { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36' });
      return browser(String(response.headers['set-cookie']).split(';')[0]!);
    };
    const [other, third] = [await enter(), await enter()];
    const { sessions } = (await other('GET', '/sessions')).json();
    expect(sessions).toHaveLength(3);
    expect(sessions.filter((session: { current: boolean }) => session.current)).toHaveLength(1);
    expect(sessions.find((session: { current: boolean }) => session.current).device).toBe('Chrome, Windows');
    expect((await other('DELETE', '/sessions')).statusCode).toBe(204);
    expect([(await person.as('GET', '/me')).statusCode, (await third('GET', '/me')).statusCode, (await other('GET', '/me')).statusCode]).toEqual([401, 401, 200]);
    await other('POST', '/logout');
    expect((await other('GET', '/me')).statusCode).toBe(401);
  });

  test('nobody ends the session of someone else', async () => {
    const [mine, theirs] = [await context.person((await context.client()).id), await context.person((await context.client()).id)];
    const { sessions } = (await theirs.as('GET', '/sessions')).json();
    expect((await mine.as('DELETE', `/sessions/${sessions[0].id}`)).statusCode).toBe(404);
    expect((await theirs.as('GET', '/me')).statusCode).toBe(200);
  });

  test('unused and old sessions stop working and are swept', async () => {
    const { as, id } = await context.person((await context.client()).id);
    await sql("UPDATE sessions SET last_seen_at = now() - interval '15 days' WHERE member_id = $1", [id]);
    expect((await as('GET', '/me')).statusCode).toBe(401);
    await sql("UPDATE sessions SET last_seen_at = now(), created_at = now() - interval '91 days' WHERE member_id = $1", [id]);
    expect((await as('GET', '/me')).statusCode).toBe(401);
    await context.container.accounts.sweep();
    expect((await sql('SELECT 1 FROM sessions WHERE member_id = $1', [id])).rowCount).toBe(0);
  });

  test('a suspended client is out, in the panel and in the API', async () => {
    const client = await context.client();
    const { as } = await context.person(client.id);
    await sql('UPDATE clients SET suspended_at = now() WHERE id = $1', [client.id]);
    expect(code(await as('GET', '/members'))).toBe('account_suspended');
    const refused = await client.get('/v1/videos');
    expect([refused.statusCode, code(refused)]).toEqual([403, 'account_suspended']);
  });

  test('an administrator is not a member of any client', async () => {
    const link = await context.container.signIn.createLink(await context.container.accounts.addAdmin('root@vertikal.example', 'en'));
    const response = await nobody('POST', '/enter', { token: link.split('#')[1] });
    expect(response.json()).toEqual({ kind: 'admin' });
    const as = context.browser(String(response.headers['set-cookie']).split(';')[0]!);
    expect((await as('GET', '/me')).json()).toMatchObject({ kind: 'admin', email: 'root@vertikal.example' });
    expect(code(await as('GET', '/members'))).toBe('forbidden');
  });
});

describe('people', () => {
  test('an owner invites, and the person enters with the link', async () => {
    const { as } = await context.person((await context.client()).id);
    const email = `${randomUUID()}@acme.example`;
    const before = context.mails.length;
    const response = await as('POST', '/members', { email, role: 'member', language: 'de' });
    expect(response.json()).toMatchObject({ email, role: 'member', joinedAt: null });
    const mail = context.mails[before]!;
    expect(mail.text).toContain('Test client');
    expect(code(await as('POST', '/members', { email, role: 'member', language: 'de' }))).toBe('email_taken');
    expect((await nobody('POST', '/enter', { token: /#(\S+)/.exec(mail.text)![1] })).statusCode).toBe(200);
    const { members } = (await as('GET', '/members')).json();
    expect(members.find((member: { email: string }) => member.email === email).joinedAt).toBeTruthy();
  });

  test('the name of the client cannot inject anything into the message', async () => {
    const client = await context.client();
    await sql('UPDATE clients SET name = $2 WHERE id = $1', [client.id, '<img src=x>$&']);
    const { as } = await context.person(client.id);
    await as('POST', '/members', { email: `${randomUUID()}@acme.example`, role: 'member', language: 'en' });
    expect(context.mails.at(-1)!.html).toContain('&lt;img src=x&gt;$&amp; invited you');
  });

  test('a member cannot manage people', async () => {
    const { id } = await context.client();
    const [owner, member] = [await context.person(id), await context.person(id, 'member')];
    for (const [method, path, body] of [
      ['POST', '/members', { email: 'x@acme.example', role: 'owner', language: 'en' }], ['PATCH', `/members/${member.id}`, { role: 'owner' }],
      ['DELETE', `/members/${owner.id}`, undefined], ['POST', `/members/${owner.id}/invitation`, undefined],
    ] as const) expect(code(await member.as(method, path, body)), path).toBe('forbidden');
  });

  test('an owner cannot reach the people of another client', async () => {
    const [mine, theirs] = [await context.person((await context.client()).id), await context.person((await context.client()).id)];
    expect((await mine.as('GET', '/members')).body).not.toContain(theirs.email);
    expect((await mine.as('PATCH', `/members/${theirs.id}`, { role: 'member' })).statusCode).toBe(404);
    expect((await mine.as('DELETE', `/members/${theirs.id}`)).statusCode).toBe(404);
    expect((await mine.as('POST', `/members/${theirs.id}/invitation`)).statusCode).toBe(404);
    expect((await theirs.as('GET', '/me')).json().role).toBe('owner');
  });

  test('one owner always remains, even when two leave at the same time', async () => {
    const { id } = await context.client();
    const [a, b] = [await context.person(id), await context.person(id)];
    await context.container.team.add(id, `${randomUUID()}@acme.example`, 'owner', 'en');
    const results = await Promise.all([a.as('DELETE', `/members/${a.id}`), b.as('PATCH', `/members/${b.id}`, { role: 'member' })]);
    expect(results.map(({ statusCode }) => statusCode).sort()).toEqual([204, 409]);
    expect((await sql("SELECT 1 FROM members WHERE client_id = $1 AND role = 'owner' AND joined_at IS NOT NULL", [id])).rowCount).toBe(1);
  });

  test('someone removed is out at once', async () => {
    const { id } = await context.client();
    const [owner, member] = [await context.person(id), await context.person(id, 'member')];
    await owner.as('DELETE', `/members/${member.id}`);
    expect((await member.as('GET', '/me')).statusCode).toBe(401);
  });
});

describe('the limit of a client', () => {
  test('holds for several keys used at the same time', async () => {
    const client = await context.client({ monthlyLimit: 100 });
    await context.container.access.setClientLimits(client.id, { live: 7 });
    const other = await context.container.access.createKey(client.id, 'live', { monthlyLimit: null, requestsPerMinute: 1000 });
    const create = (secret: string) => context.app.inject({ method: 'POST', url: '/v1/videos', payload: video(), headers: { authorization: `Bearer ${secret}` } });
    const codes = (await Promise.all(Array.from({ length: 20 }, (_, i) => create(i % 2 ? client.key.secret : other.secret)))).map(({ statusCode }) => statusCode);
    expect(codes.filter((value) => value === 202)).toHaveLength(7);
    expect(codes.filter((value) => value === 402)).toHaveLength(13);
    const usage = (await client.get('/v1/usage')).json();
    expect(usage).toMatchObject({ limit: 100, remaining: 0 });
    const shared = (await context.app.inject({ url: '/v1/usage', headers: { authorization: `Bearer ${other.secret}` } })).json();
    expect(shared).toMatchObject({ used: 7, limit: 7, remaining: 0 });
  });

  test('a refusal by the key takes nothing from the client, and a cancelled video goes back to both', async () => {
    const client = await context.client({ monthlyLimit: 2 });
    await context.container.access.setClientLimits(client.id, { live: 10 });
    const used = async () => (await sql('SELECT used FROM client_usage WHERE client_id = $1', [client.id])).rows[0]?.used ?? 0;
    expect((await client.post('/v1/videos/batch', { videos: [video(), video(), video()] })).statusCode).toBe(402);
    expect(await used()).toBe(0);
    const { id } = (await client.post('/v1/videos', video())).json();
    expect([await used(), await client.used()]).toEqual([1, 1]);
    await client.delete(`/v1/videos/${id}`);
    expect([await used(), await client.used()]).toEqual([0, 0]);
  });
});

test('a database of version 1.1 is updated without anyone losing videos', async () => {
  const name = `m${randomUUID().replaceAll('-', '')}`;
  const admin = new pg.Client('postgres://test:test@postgres:5432/test');
  await admin.connect();
  await admin.query(`CREATE DATABASE ${name}`);
  await admin.end();
  const old = await mkdtemp(join(tmpdir(), 'migrations-'));
  for (const file of ['001_initial.sql', '002_formats_posters_and_erasure.sql']) await cp(`migrations/${file}`, join(old, file));
  const db = new Database(`postgres://test:test@postgres:5432/${name}`);
  await db.migrate(pathToFileURL(`${old}/`));
  const [client, idle, ...keys] = Array.from({ length: 6 }, () => randomUUID());
  for (const id of [client, idle]) await db.pool.query("INSERT INTO clients (id, name, webhook_secret_encrypted) VALUES ($1, 'Old', 'x')", [id]);
  for (const [i, [mode, limit, used, revoked]] of ([['live', 100, 30, false], ['live', 50, 50, false], ['live', 999, 400, true], ['test', 10, 1, false]] as const).entries()) {
    await db.pool.query(
      `INSERT INTO api_keys (id, client_id, mode, hint, key_hash, monthly_limit, requests_per_minute, revoked_at) VALUES ($1, $2, $3, 'h', $4, $5, 60, $6)`,
      [keys[i], client, mode, String(i).repeat(64), limit, revoked ? new Date() : null],
    );
    await db.pool.query("INSERT INTO usage_periods VALUES ($1, '2027-03-01', $2)", [keys[i], used]);
  }
  expect((await db.migrate())[0]).toBe('003_accounts_and_client_limits.sql');
  expect((await db.pool.query('SELECT live_limit, test_limit FROM clients ORDER BY live_limit NULLS LAST')).rows).toEqual([
    { live_limit: 150, test_limit: 10 }, { live_limit: null, test_limit: null },
  ]);
  expect((await db.pool.query('SELECT mode, used FROM client_usage ORDER BY mode')).rows).toEqual([{ mode: 'live', used: 80 }, { mode: 'test', used: 1 }]);
  await db.close();
  await rm(old, { recursive: true });
});
