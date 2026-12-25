import { type Canvas, createCanvas, loadImage } from '@napi-rs/canvas';
import type { TemplateDefinition, VideoFormat } from '../../catalog/index.ts';
import { Timeline } from '../domain/timeline.ts';
import { registerFonts } from './fonts.ts';
import { createWatermark } from './watermark.ts';

export interface FramePainter {
  timeline: Timeline;
  /** Paints a frame and returns the surface, which is reused by the next call. */
  paint(frame: number): Canvas;
}

export async function createFramePainter(
  template: TemplateDefinition, data: unknown, imageFiles: Record<string, string>, watermark: boolean,
  format: VideoFormat = template.format,
): Promise<FramePainter> {
  registerFonts();
  const images = Object.fromEntries(
    await Promise.all(Object.entries(imageFiles).map(async ([name, file]) => [name, await loadImage(file)] as const)),
  );
  const { buildScenes } = await template.scenes();
  const timeline = new Timeline(buildScenes({ data, images, format }));
  const overlay = watermark ? createWatermark(format) : undefined;
  const canvas = createCanvas(format.width, format.height);
  const ctx = canvas.getContext('2d');

  return {
    timeline,
    paint(frame) {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, format.width, format.height);
      for (const { scene, localFrame } of timeline.at(frame)) {
        ctx.save();
        scene.draw(ctx, localFrame);
        ctx.restore();
      }
      if (overlay) ctx.drawImage(overlay, 0, 0);
      return canvas;
    },
  };
}
