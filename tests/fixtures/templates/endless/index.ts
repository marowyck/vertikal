import { z } from 'zod';
import { defineTemplate } from '../../../../src/modules/catalog/index.ts';

/** Never finishes a frame, to test the time limit. */
export default defineTemplate<Record<string, never>>({
  id: 'endless',
  name: 'Endless',
  description: 'Test template',
  format: { width: 90, height: 160, fps: 10 },
  schema: z.strictObject({}),
  example: {},
  media: () => ({ images: {} }),
  scenes: async () => ({
    buildScenes: () => [
      { id: 'stuck', start: 0, duration: 10, draw: (_ctx, frame) => { while (frame > 2); } },
    ],
  }),
});
