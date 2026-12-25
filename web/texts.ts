import type { TemplateTexts } from '../src/modules/catalog/index.ts';
import type { Messages } from './i18n/en.ts';
import type { PanelMessages } from './i18n/panel/en.ts';

/** The part of JSON Schema that templates use. */
export interface Schema {
  type?: string;
  format?: string;
  enum?: string[];
  default?: unknown;
  description?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  minItems?: number;
  maxItems?: number;
  maxLength?: number;
  pattern?: string;
  exclusiveMinimum?: boolean;
  minimum?: number;
  maximum?: number;
}

export interface CatalogEntry {
  id: string;
  name: string;
  description: string;
  fields: Schema;
  example: Record<string, unknown>;
  /** Fields a brand fills in, and with what: `agent.phone` with `phone`. */
  brand: Record<string, string>;
}

/** Texts the playground page carries for its script. */
export interface PlaygroundTexts {
  ui: Messages['playground'];
  /** By template id. Missing when the template has no translation. */
  templates: Record<string, TemplateTexts>;
  /** By template id: fields that replace those of the template's example. */
  examples: Record<string, Record<string, unknown>>;
}

/** The playground also has a sample video to open with, by template and format. Some formats have none. */
export interface PlaygroundPageTexts extends PlaygroundTexts {
  samples: Record<string, Record<string, string>>;
}

/** Texts and data the pages of the panel carry for their scripts. */
export interface PanelTexts extends PlaygroundTexts {
  panel: PanelMessages;
  /** Addresses in the language of the page. */
  enter: string;
  app: string;
  admin: string;
  languages: { tag: string; name: string }[];
  /** By template id: a picture of its sample video. */
  stills: Record<string, string>;
  catalog: CatalogEntry[];
  brandSchema: CatalogEntry['fields'];
}
