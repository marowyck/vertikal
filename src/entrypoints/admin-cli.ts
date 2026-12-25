import { parseArgs } from 'node:util';
import { z } from 'zod';
import { loadConfig } from '../shared/config.ts';
import { createContainer } from './container.ts';

const USAGE = `Usage: node src/entrypoints/admin-cli.ts <command>
  setup                                      apply migrations and create the bucket
  client:create --name <name>                prints the webhook secret, only once
  key:create --client <id> [--mode live|test] [--monthly-limit 100] [--rpm 60]
                                             prints the API key, only once
  key:revoke --key <id>
  key:list`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    name: { type: 'string' }, client: { type: 'string' }, key: { type: 'string' }, mode: { type: 'string', default: 'test' },
    'monthly-limit': { type: 'string', default: '100' }, rpm: { type: 'string', default: '60' },
  },
});

const container = await createContainer(loadConfig());
const { access, db, storage } = container;
try {
  switch (positionals[0]) {
    case 'setup': {
      const applied = await db.migrate();
      await storage.ensureBucket();
      console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date', '- bucket is ready');
      break;
    }
    case 'client:create': {
      const client = await access.createClient(z.string().min(1).parse(values.name));
      console.log(`Client id:      ${client.id}\nWebhook secret: ${client.webhookSecret}`);
      break;
    }
    case 'key:create': {
      const key = await access.createKey(z.uuid().parse(values.client), z.enum(['live', 'test']).parse(values.mode), {
        monthlyLimit: z.coerce.number().int().min(0).parse(values['monthly-limit']),
        requestsPerMinute: z.coerce.number().int().min(1).parse(values.rpm),
      });
      console.log(`Key id:  ${key.id}\nAPI key: ${key.secret}`);
      break;
    }
    case 'key:revoke':
      console.log((await access.revokeKey(z.uuid().parse(values.key))) ? 'Revoked' : 'No active key with this id');
      break;
    case 'key:list':
      console.table(await access.listKeys());
      break;
    default:
      console.log(USAGE);
      process.exitCode = 1;
  }
} finally {
  await container.close();
}
