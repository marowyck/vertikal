import type { Scene, SceneInput } from '../../../src/modules/catalog/index.ts';
import { createTheme, css, DISPLAY, drawRisingLines, fitText, layoutOf, sequence, TEXT, font } from '../../../src/modules/rendering/kit/index.ts';
import type { QuoteData } from './index.ts';

const FRAMES = 150; // 5 seconds, at 30 frames per second
const TRANSITION = 12;

export function buildScenes({ data, format }: SceneInput<QuoteData>): Scene[] {
  const { width, height, safe, scale } = layoutOf(format);
  const { primary, onPrimary } = createTheme(data.primaryColor);

  return sequence([{
    id: 'quote',
    duration: FRAMES,
    draw(ctx, frame) {
      ctx.fillStyle = css(primary);
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = css(onPrimary);

      const quote = fitText(ctx, data.quote, { font: DISPLAY, maxWidth: safe.width, maxLines: 7, maxSize: 120 * scale, minSize: 48 });
      const bottom = safe.y + safe.height - 120 * scale;
      // Each line starts six frames after the one above it.
      drawRisingLines(ctx, quote, safe.x, bottom, (line) => Math.min(1, Math.max(0, (frame - line * 6) / 18)));

      ctx.globalAlpha = Math.min(1, frame / 45);
      ctx.font = font(TEXT, 44 * scale);
      ctx.fillText(data.author, safe.x, safe.y + safe.height);
      ctx.globalAlpha = 1;
    },
  }], TRANSITION);
}
