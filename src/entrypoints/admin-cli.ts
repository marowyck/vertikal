import { parseArgs } from 'node:util';
import { z } from 'zod';
import { INVITATION_MS, LANGUAGES, ROLES } from '../modules/accounts/index.ts';
import type { Action } from '../modules/operations/index.ts';
import { loadConfig } from '../shared/config.ts';
import { createContainer } from './container.ts';

const USAGE = `Usage: node src/entrypoints/admin-cli.ts <command>
  setup                                      apply migrations and create the bucket
  client:create --name <name> [--live-limit 100] [--test-limit 100]
                                             prints the webhook secret, only once
  client:limits --client <id> [--live-limit 100] [--test-limit 100]
                                             videos per month, shared by all keys and people
  key:create --client <id> [--mode live|test] [--monthly-limit 100] [--rpm 60]
                                             prints the API key, only once
  key:revoke --key <id>
  key:list
  member:invite --client <id> --email <address> [--role owner|member] [--language en]
                                             sends the invitation, or prints it when there is no SMTP_URL
  admin:create --email <address> [--language en]
                                             prints a link to sign in
  link --email <address>                     prints a link to sign in, valid for 15 minutes`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    name: { type: 'string' }, client: { type: 'string' }, key: { type: 'string' }, mode: { type: 'string', default: 'test' },
    'monthly-limit': { type: 'string', default: '100' }, rpm: { type: 'string', default: '60' }, 'live-limit': { type: 'string' }, 'test-limit': { type: 'string' },
    email: { type: 'string' }, role: { type: 'string', default: 'owner' }, language: { type: 'string', default: 'en' },
  },
});

const limit = (value: string | undefined) => (value === undefined ? null : z.coerce.number().int().min(0).max(2_147_483_647).parse(value));
const limits = () => ({ live: limit(values['live-limit']), test: limit(values['test-limit']) });
const email = () => z.email().parse(values.email).toLowerCase();
const language = () => z.enum(LANGUAGES).parse(values.language);

const container = await createContainer(loadConfig());
const { access, accounts, signIn, team, db, storage, history } = container;
const record = (action: Action, clientId?: string, details: Record<string, string | number | null> = {}) =>
  history.record({ actor: { kind: 'command' }, action, details, ...(clientId ? { clientId } : {}) });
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
      await access.setClientLimits(client.id, limits());
      await record('client_invited', client.id, limits());
      console.log(`Client id:      ${client.id}\nWebhook secret: ${client.webhookSecret}`);
      break;
    }
    case 'client:limits': {
      const id = z.uuid().parse(values.client);
      if (!(await access.setClientLimits(id, limits()))) throw new Error('No client with this id');
      await record('limits_changed', id, { ...(await access.clientLimits(id)) });
      console.log(await access.clientLimits(id));
      break;
    }
    case 'key:create': {
      const mode = z.enum(['live', 'test']).parse(values.mode);
      const ofClient = (await access.clientLimits(z.uuid().parse(values.client)))?.[mode];
      if (typeof ofClient === 'number' && ofClient < Number(values['monthly-limit'])) {
        console.warn(`Note: all ${mode} keys of this client share ${ofClient} videos per month. To raise it: client:limits --client ${values.client} --${mode}-limit <n>`);
      }
      const key = await access.createKey(z.uuid().parse(values.client), mode, {
        monthlyLimit: z.coerce.number().int().min(0).parse(values['monthly-limit']),
        requestsPerMinute: z.coerce.number().int().min(1).parse(values.rpm),
      });
      await record('key_created', values.client, { mode });
      console.log(`Key id:  ${key.id}\nAPI key: ${key.secret}`);
      break;
    }
    case 'key:revoke': {
      const id = z.uuid().parse(values.key);
      const clientId = (await access.listKeys()).find(({ key_id }) => key_id === id)?.client_id as string | undefined;
      const revoked = await access.revokeKey(id);
      if (revoked) await record('key_revoked', clientId);
      console.log(revoked ? 'Revoked' : 'No active key with this id');
      break;
    }
    case 'key:list':
      console.table(await access.listKeys());
      break;
    case 'member:invite': {
      const clientId = z.uuid().parse(values.client);
      const { live = null, test = null } = (await access.clientLimits(clientId)) ?? {};
      if (live === null && test === null) throw new Error('Set the monthly limits of this client first, with client:limits');
      const member = await team.add(clientId, email(), z.enum(ROLES).parse(values.role), language());
      await record('member_invited', clientId, { email: member.email, role: member.role });
      if (signIn.canSend) await team.invite(member);
      console.log(signIn.canSend ? `Invitation sent to ${member.email}` : `Send this link to ${member.email}. It works once, for 7 days:\n${await signIn.createLink(member, INVITATION_MS)}`);
      break;
    }
    case 'admin:create': {
      const admin = await accounts.addAdmin(email(), language());
      await record('admin_created', undefined, { email: admin.email });
      console.log(`Sign in with this link, once and within 15 minutes:\n${await signIn.createLink(admin)}`);
      break;
    }
    case 'link': {
      const account = await accounts.findByEmail(email());
      if (!account) throw new Error('Nobody has this address');
      console.log(await signIn.createLink(account));
      break;
    }
    default:
      console.log(USAGE);
      process.exitCode = 1;
  }
} finally {
  await container.close();
}
