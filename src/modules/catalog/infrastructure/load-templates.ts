import { existsSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { TemplateDefinition } from '../domain/template.ts';
import { TemplateRegistry } from '../domain/template-registry.ts';

export const DEFAULT_TEMPLATES_DIR = fileURLToPath(new URL('../../../../templates', import.meta.url));

/** Every folder with an index.ts is a template. Adding one needs no change anywhere else. */
export async function loadTemplates(directory = DEFAULT_TEMPLATES_DIR): Promise<TemplateRegistry> {
  const entries = await readdir(directory, { withFileTypes: true });
  const templates: TemplateDefinition[] = [];
  for (const entry of entries) {
    const file = join(directory, entry.name, 'index.ts');
    if (!entry.isDirectory() || !existsSync(file)) continue;
    const module = (await import(pathToFileURL(file).href)) as { default?: TemplateDefinition };
    if (!module.default) throw new Error(`Template "${entry.name}" has no default export`);
    templates.push(module.default);
  }
  return new TemplateRegistry(templates);
}
