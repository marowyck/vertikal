import { z } from 'zod';
import { defineTemplate, FORMATS } from '../../../src/modules/catalog/index.ts';
import { hexColor, text } from '../../../src/shared/schema-fields.ts';
import example from './example.json' with { type: 'json' };

const schema = z.strictObject({
  quote: text(160).describe('The sentence to show.'),
  author: text(40).describe('Who said it.'),
  primaryColor: hexColor(),
});
export type QuoteData = z.output<typeof schema>;

export default defineTemplate<QuoteData>({
  id: 'quote',
  name: 'Quote',
  description: 'One sentence and who said it, in five seconds.',
  format: FORMATS['9:16'],
  schema,
  example,
  media: () => ({ images: {} }),
  scenes: () => import('./scenes.ts'),
});
