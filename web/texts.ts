import type { TemplateTexts } from '../src/modules/catalog/index.ts';
import type { Messages } from './i18n/en.ts';

/** Texts the playground page carries for its script. */
export interface PlaygroundTexts {
  ui: Messages['playground'];
  /** By template id. Missing when the template has no translation. */
  templates: Record<string, TemplateTexts>;
  /** By template id: fields that replace those of the template's example. */
  examples: Record<string, Record<string, unknown>>;
}
