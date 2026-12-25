import { randomUUID } from 'node:crypto';
import { unzipSync } from 'fflate';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { startApp } from '../support/app.ts';

let context: Awaited<ReturnType<typeof startApp>>;
beforeAll(async () => { context = await startApp([], {}, 'branded-templates'); });
afterAll(() => context.close());

const videos = (count: number, from = 0) => Array.from({ length: count }, (_, i) => ({ template: 'tiny', data: { label: `Olá ${from + i}`, photo: 'https://example.com/a.jpg' } }));

async function member(live = 1000) {
  const client = await context.client();
  await context.container.access.setClientLimits(client.id, { live, test: 0 });
  return { client, ...(await context.person(client.id, 'member')) };
}
type Person = Awaited<ReturnType<typeof member>>;
const open = (person: Person, id: string, total: number, name = 'Ofertas de maio') => person.as('PUT', `/batches/${id}`, { name, total });
const send = (person: Person, id: string, offset: number, list: object[]) => person.as('POST', `/batches/${id}/videos`, { offset, videos: list });
const used = async (person: Person) => (await person.as('GET', '/v1/usage')).json().used as number;

describe('a batch', () => {
  test('of 500 rows arrives in parts, and a part sent again makes nothing new', async () => {
    const person = await member();
    const id = randomUUID();
    const rows = videos(500);
    expect((await open(person, id, 500)).statusCode).toBe(204);
    const first = await send(person, id, 0, rows.slice(0, 100));
    expect(first.statusCode).toBe(202);
    // The answer was lost on the way: the browser opens and sends the same again.
    expect((await open(person, id, 500)).statusCode).toBe(204);
    const again = await Promise.all([send(person, id, 0, rows.slice(0, 100)), send(person, id, 0, rows.slice(0, 100))]);
    for (const answer of again) expect(answer.json()).toEqual(first.json());
    expect((await person.as('GET', `/batches/${id}`)).json()).toMatchObject({ total: 500, created: 100, active: 100 });
    for (let offset = 100; offset < 500; offset += 100) expect((await send(person, id, offset, rows.slice(offset, offset + 100))).statusCode).toBe(202);
    expect((await person.as('GET', `/batches/${id}`)).json()).toMatchObject({ name: 'Ofertas de maio', total: 500, created: 500, ready: 0, failed: 0, active: 500 });
    expect(await used(person)).toBe(500);
    expect((await person.as('GET', '/batches')).json().batches).toHaveLength(1);
    const { rows: [row] } = await context.container.db.pool.query("SELECT data->>'label' AS label FROM videos WHERE batch_id = $1 AND batch_position = 317", [id]);
    expect(row.label).toBe('Olá 317');
  });

  test('has the size it was opened with, up to 500', async () => {
    const person = await member();
    const id = randomUUID();
    expect((await open(person, id, 501)).statusCode).toBe(422);
    await open(person, id, 2);
    expect((await send(person, id, 1, videos(2))).statusCode).toBe(422);
    expect((await send(person, id, 0, videos(101))).statusCode).toBe(422);
    expect((await open(person, id, 3)).statusCode).toBe(409);
    expect(await used(person)).toBe(0);
  });

  test('is checked without making anything', async () => {
    const person = await member();
    const list = videos(3);
    delete (list[1]!.data as { photo?: string }).photo;
    const { fields } = (await person.as('POST', '/batches/check', { videos: list })).json();
    expect(fields).toEqual([{ path: 'videos.1.data.photo', message: expect.any(String) }]);
    expect((await person.as('POST', '/batches/check', { videos: videos(3) })).json()).toEqual({ fields: [] });
    expect(await used(person)).toBe(0);
  });

  test('stops at the limit of the month, and goes on where it stopped', async () => {
    const person = await member(3);
    const id = randomUUID();
    await open(person, id, 4);
    expect((await send(person, id, 0, videos(2))).statusCode).toBe(202);
    expect((await send(person, id, 2, videos(2, 2))).json().error.code).toBe('monthly_limit_reached');
    expect(await used(person)).toBe(2);
    await context.container.access.setClientLimits(person.client.id, { live: 4, test: 0 });
    expect((await send(person, id, 2, videos(2, 2))).statusCode).toBe(202);
    expect(await used(person)).toBe(4);
  });

  test('belongs to one client', async () => {
    const [ours, theirs] = [await member(), await member()];
    const id = randomUUID();
    await open(ours, id, 2);
    await send(ours, id, 0, videos(1));
    expect((await open(theirs, id, 2)).statusCode).toBe(409);
    expect((await send(theirs, id, 1, videos(1))).statusCode).toBe(404);
    for (const path of [`/batches/${id}`, `/batches/${id}/zip`]) expect((await theirs.as('GET', path)).statusCode, path).toBe(404);
    expect((await theirs.as('GET', `/videos?batch=${id}`)).json().videos).toEqual([]);
    expect((await theirs.as('GET', '/batches')).json().batches).toEqual([]);
    expect((await ours.as('GET', `/videos?batch=${id}`)).json().videos).toHaveLength(1);
    expect((await context.browser('')('GET', '/batches')).statusCode).toBe(401);
  });

  test('leaves in one ZIP file, in the order of the rows and without what failed', async () => {
    const person = await member();
    const id = randomUUID();
    await open(person, id, 3, 'Ofertas: maio/junho');
    const photo = 'https://example.com/a.jpg';
    const titled = [0, 1, 2].map((i) => ({ template: 'branded', data: { label: `Olá ${i}`, photo, logo: photo, agent: { name: 'Ana', city: 'here' } } }));
    const made = (await send(person, id, 0, titled)).json().videos as { id: string }[];
    expect((await person.as('GET', `/batches/${id}/zip`)).statusCode).toBe(404);
    const bytes = [Buffer.alloc(300_000, 1), Buffer.alloc(0), Buffer.from('third')];
    for (const index of [0, 2]) {
      await context.container.storage.put(`zip/${made[index]!.id}`, bytes[index]!, 'video/mp4');
      await context.container.db.pool.query("UPDATE videos SET status = 'ready', output_key = $2, finished_at = now() WHERE id = $1", [made[index]!.id, `zip/${made[index]!.id}`]);
    }
    await context.container.db.pool.query("UPDATE videos SET status = 'failed', error_code = 'render_failed', error_message = 'x', finished_at = now() WHERE id = $1", [made[1]!.id]);
    expect((await person.as('GET', `/batches/${id}`)).json()).toMatchObject({ ready: 2, failed: 1, active: 0 });
    const zip = await person.as('GET', `/batches/${id}/zip`);
    expect(zip.headers['content-type']).toBe('application/zip');
    expect(decodeURIComponent(String(zip.headers['content-disposition']))).toBe("attachment; filename*=UTF-8''Ofertas-maio-junho.zip");
    const files = unzipSync(zip.rawPayload);
    expect(Object.keys(files)).toEqual(['001-Olá-0.mp4', '003-Olá-2.mp4']);
    expect(Buffer.from(files['001-Olá-0.mp4']!).equals(bytes[0]!)).toBe(true);

    // A file that is gone breaks the download, instead of leaving a ZIP that looks whole.
    await context.container.storage.remove([`zip/${made[2]!.id}`]);
    const broken = await person.as('GET', `/batches/${id}/zip`).then((answer) => answer.rawPayload, () => Buffer.alloc(0));
    expect(() => unzipSync(broken)).toThrow();
  });

  test('is forgotten with the last of its videos', async () => {
    const person = await member();
    const id = randomUUID();
    await open(person, id, 1);
    const [video] = (await send(person, id, 0, videos(1))).json().videos as { id: string }[];
    await context.container.db.pool.query("UPDATE batches SET created_at = now() - interval '40 days' WHERE id = $1", [id]);
    await context.container.forgetEmptyBatches();
    expect((await person.as('GET', `/batches/${id}`)).statusCode).toBe(200);
    await person.as('DELETE', `/v1/videos/${video!.id}`);
    await context.container.forgetEmptyBatches();
    expect((await person.as('GET', `/batches/${id}`)).statusCode).toBe(404);
  });
});
