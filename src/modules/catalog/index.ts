export { ASPECT_RATIOS, type AspectRatio, DEFAULT_RATIO, formatFor, FORMATS } from './domain/formats.ts';
export { defineTemplate } from './domain/template.ts';
export type {
  BrandDetails, MediaManifest, Scene, SceneInput, TemplateDefinition, TemplateScenes, TemplateTexts, VideoFormat,
} from './domain/template.ts';
export { TemplateRegistry } from './domain/template-registry.ts';
export { DEFAULT_TEMPLATES_DIR, loadTemplates } from './infrastructure/load-templates.ts';
