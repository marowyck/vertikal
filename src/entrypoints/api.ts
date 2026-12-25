import { loadConfig } from '../shared/config.ts';
import { createContainer } from './container.ts';
import { createServer } from './server.ts';

const config = loadConfig();
const container = await createContainer(config);
const app = await createServer(container);
await app.listen({ host: config.HOST, port: config.PORT });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await app.close();
    await container.close();
    process.exit(0);
  });
}
