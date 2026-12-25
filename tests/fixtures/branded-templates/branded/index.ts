import { z } from 'zod';
import { defineTemplate } from '../../../../src/modules/catalog/index.ts';
import { mediaUrl, text } from '../../../../src/shared/schema-fields.ts';

/** Uses a brand, also inside a group. */
export default defineTemplate<{ label: string; photo: string; logo: string; agent: { name: string; city: string } }>({
  id: 'branded',
  name: 'Branded',
  description: 'Test template',
  format: { width: 90, height: 160, fps: 10 },
  schema: z.strictObject({ label: text(20), photo: mediaUrl(), logo: mediaUrl(), agent: z.strictObject({ name: text(50), city: text(20) }) }),
  example: { label: 'Hi', photo: 'https://example.com/a.jpg', logo: 'https://example.com/b.jpg', agent: { name: 'Ana', city: 'here' } },
  media: ({ photo, logo }) => ({ images: { photo, logo } }),
  brand: ({ name, logoUrl }) => ({ label: name, logo: logoUrl, agent: { name, city: 'here' } }),
  title: ({ label }) => label,
  scenes: async () => ({ buildScenes: () => [{ id: 'only', start: 0, duration: 10, draw: () => {} }] }),
});
