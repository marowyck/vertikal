import { loadConfig } from '../shared/config.ts';
import { createContainer } from './container.ts';
import { startWorker } from './worker-runtime.ts';

const container = await createContainer(loadConfig());
const stop = await startWorker(container);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await stop();
    await container.close();
    process.exit(0);
  });
}
