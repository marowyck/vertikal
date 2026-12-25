/** Writes TypeScript types from the JSON Schemas of the templates, so that the library always matches the API. */
import { loadTemplates } from '../src/modules/catalog/index.ts';
import { templateFields } from '../src/modules/videos/index.ts';

interface Schema {
  type?: string;
  enum?: string[];
  items?: Schema;
  properties?: Record<string, Schema>;
  required?: string[];
  description?: string;
  default?: unknown;
}

function typeOf(schema: Schema, indent: string): string {
  if (schema.enum) return schema.enum.map((value) => `'${value}'`).join(' | ');
  if (schema.type === 'array') {
    const item = typeOf(schema.items!, indent);
    return /^\w+$/.test(item) ? `${item}[]` : `${item.startsWith('{') ? item : `(${item})`}[]`;
  }
  if (schema.type === 'object') {
    const fields = Object.entries(schema.properties!).map(([name, child]) => {
      const notes = [child.description, child.default === undefined ? '' : `Default: \`${JSON.stringify(child.default)}\`.`].filter(Boolean).join(' ');
      return `${notes ? `${indent}  /** ${notes} */\n` : ''}${indent}  ${name}${schema.required?.includes(name) ? '' : '?'}: ${typeOf(child, `${indent}  `)};\n`;
    });
    return `{\n${fields.join('')}${indent}}`;
  }
  return schema.type === 'integer' ? 'number' : schema.type!;
}

export async function sdkTypes(): Promise<string> {
  const templates = (await loadTemplates()).all().map((template) => ({
    ...template, type: `${template.id.split('-').map((word) => word[0]!.toUpperCase() + word.slice(1)).join('')}Data`,
  }));
  return [
    '// Generated from the templates by scripts/build-sdk.ts. Do not edit.\n',
    ...templates.map((template) => `/** ${template.description} */\nexport interface ${template.type} ${typeOf(templateFields(template) as Schema, '')}\n`),
    `/** Fields of \`data\` for each template. */\nexport interface TemplateData {\n${templates.map(({ id, type }) => `  '${id}': ${type};\n`).join('')}}\n`,
    'export type TemplateId = keyof TemplateData;\n',
  ].join('\n');
}
