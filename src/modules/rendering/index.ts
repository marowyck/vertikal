export { RenderError } from './domain/errors.ts';
export { Timeline } from './domain/timeline.ts';
export type { AudioTrack } from './infrastructure/ffmpeg.ts';
export { createFramePainter } from './infrastructure/frame-painter.ts';
export type { RenderInstructions, StillInstructions, StillsResult } from './infrastructure/render-process.ts';
export { renderStills, renderVideo } from './infrastructure/render-video.ts';
