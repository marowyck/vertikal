import type { TemplateRegistry } from '../../catalog/index.ts';

/** Null when the template changed so much that it no longer reads this data. */
export function titleOf(templates: TemplateRegistry, templateId: string, data: unknown): string | null {
  try {
    return templates.find(templateId)?.title?.(data) ?? null;
  } catch {
    return null;
  }
}

/** Letters and digits of any language, safe in every system. */
export const fileNameOf = (text: string) => text.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60);
