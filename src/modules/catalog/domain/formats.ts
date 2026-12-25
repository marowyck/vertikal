import type { TemplateDefinition, VideoFormat } from './template.ts';

/** Shapes a video can have. The first one is the default. */
export const ASPECT_RATIOS = ['9:16', '4:5', '1:1'] as const;
export type AspectRatio = (typeof ASPECT_RATIOS)[number];
export const DEFAULT_RATIO: AspectRatio = '9:16';

export const FORMATS: Record<AspectRatio, VideoFormat> = {
  '9:16': { width: 1080, height: 1920, fps: 30 },
  '4:5': { width: 1080, height: 1350, fps: 30 },
  '1:1': { width: 1080, height: 1080, fps: 30 },
};

/** Size of a video. The default ratio is the template's own format. */
export const formatFor = (template: TemplateDefinition, ratio: AspectRatio = DEFAULT_RATIO): VideoFormat =>
  ratio === DEFAULT_RATIO ? template.format : FORMATS[ratio];
