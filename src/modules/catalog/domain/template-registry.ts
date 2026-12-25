import type { TemplateDefinition } from './template.ts';

const TEMPLATE_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export class TemplateRegistry {
  readonly #templates = new Map<string, TemplateDefinition>();

  constructor(templates: Iterable<TemplateDefinition>) {
    for (const template of templates) {
      if (!TEMPLATE_ID.test(template.id)) throw new Error(`Invalid template id: "${template.id}"`);
      if (this.#templates.has(template.id)) throw new Error(`Duplicate template id: "${template.id}"`);
      for (const [language, changes] of [['default', {}], ...Object.entries(template.examples ?? {})] as const) {
        const example = template.schema.safeParse({ ...(template.example as object), ...(changes as object) });
        if (!example.success) {
          throw new Error(`The ${language} example of template "${template.id}" does not match its schema: ${example.error.message}`);
        }
      }
      this.#templates.set(template.id, template);
    }
  }

  find(id: string): TemplateDefinition | undefined {
    return this.#templates.get(id);
  }

  all(): TemplateDefinition[] {
    return [...this.#templates.values()].sort((a, b) => a.id.localeCompare(b.id));
  }
}
