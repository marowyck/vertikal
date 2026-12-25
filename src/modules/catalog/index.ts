export { defineTemplate } from './domain/template.ts';
export type {
  MediaManifest, Scene, SceneInput, TemplateDefinition, TemplateScenes, TemplateTexts, VideoFormat,
} from './domain/template.ts';
export { TemplateRegistry } from './domain/template-registry.ts';
export { DEFAULT_TEMPLATES_DIR, loadTemplates } from './infrastructure/load-templates.ts';
