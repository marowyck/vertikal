import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { createContainer } from '../../src/entrypoints/container.ts';
import { createServer } from '../../src/entrypoints/server.ts';
import { loadConfig } from '../../src/shared/config.ts';

const POSTGRES = 'postgres://test:test@postgres:5432';

/** The real application over real services, with its own database, queue and work folder. */
export async function startApp(internalHosts: string[] = [], overrides: Record<string, string> = {}) {
  const name = `t${randomUUID().replaceAll('-', '')}`;
  const admin = new pg.Client(`${POSTGRES}/test`);
  await admin.connect();
  await admin.query(`CREATE DATABASE ${name}`);
  await admin.end();
  const workDir = await mkdtemp(join(tmpdir(), 'work-'));
  const container = await createContainer(
    loadConfig({
      NODE_ENV: 'test', LOG_LEVEL: 'silent', DATABASE_URL: `${POSTGRES}/${name}`, REDIS_URL: 'redis://redis:6379',
      ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'), S3_ENDPOINT: 'http://minio:9000', S3_BUCKET: name,
      S3_ACCESS_KEY_ID: 'testtest', S3_SECRET_ACCESS_KEY: 'testtest', ALLOW_INTERNAL_HOSTS: internalHosts.join(','), ...overrides,
    }),
    { queueName: name, workDir, templatesDir: fileURLToPath(new URL('../fixtures/templates', import.meta.url)) },
  );
  await container.db.migrate();
  await container.storage.ensureBucket();
  const app = await createServer(container);

  return {
    app, container, workDir,
    async client(options: { mode?: 'live' | 'test'; monthlyLimit?: number; requestsPerMinute?: number } = {}) {
      const { mode = 'live', monthlyLimit = 100, requestsPerMinute = 1000 } = options;
      const client = await container.access.createClient('Test client');
      const key = await container.access.createKey(client.id, mode, { monthlyLimit, requestsPerMinute });
      const headers = { authorization: `Bearer ${key.secret}` };
      return {
        ...client, key,
        post: (url: string, payload: object, extra: Record<string, string> = {}) =>
          app.inject({ method: 'POST', url, payload, headers: { ...headers, ...extra } }),
        get: (url: string) => app.inject({ url, headers }),
        delete: (url: string) => app.inject({ method: 'DELETE', url, headers }),
        used: async () => (await container.access.listKeys()).find((row) => row.key_id === key.id)!.used_this_month as number,
      };
    },
    async close() {
      await app.close();
      await container.close();
      await rm(workDir, { recursive: true, force: true });
    },
  };
}
