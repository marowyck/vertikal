import { z } from 'zod';
import { defineTemplate } from '../../../../src/modules/catalog/index.ts';
import { mediaUrl, text } from '../../../../src/shared/schema-fields.ts';

/** A second template, added without touching API or worker. Small, so that tests are quick. */
export default defineTemplate<{ label: string; photo: string; music?: string | undefined }>({
  id: 'tiny',
  name: 'Tiny',
  description: 'Test template',
  format: { width: 90, height: 160, fps: 10 },
  schema: z.strictObject({ label: text(20), photo: mediaUrl(), music: mediaUrl().optional() }),
  example: { label: 'Hi', photo: 'https://example.com/a.jpg' },
  media: ({ photo, music }) => ({ images: { photo }, ...(music ? { audio: music } : {}) }),
  scenes: async () => ({
    buildScenes: ({ images }) => [
      { id: 'only', start: 0, duration: 30, draw: (ctx, frame) => ctx.drawImage(images.photo!, frame, 0, 90, 160) },
    ],
  }),
});
