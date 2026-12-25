import type { SKRSContext2D } from '@napi-rs/canvas';
import {
  css, drawCover, drawIcon, drawRisingLines, easeInOutQuart, easeOutExpo, fitText, lerp, progress, shade, WHITE, WIDE,
} from '../../../src/modules/rendering/kit/index.ts';
import { riseIn, type Stage } from './stage.ts';

/** One reason to want it per beat, each over its own photo. Without benefits, only the other photos pass. */
export function benefits(stage: Stage, beat: number, count: number) {
  const { data, width, height, safe, scale, photos } = stage;
  const others = photos.length > 1 ? photos.slice(1) : photos;

  const paint = (ctx: SKRSContext2D, index: number, local: number) => {
    const t = local / (beat + 20);
    // The same photo twice in a row is framed differently.
    drawCover(ctx, others[index % others.length]!, { x: 0, y: 0, width, height }, {
      zoom: lerp(1.1, 1.2, t) + (Math.floor(index / others.length) % 2) * 0.18, panX: index % 2 ? 0.25 : -0.25, panY: index % 2 ? 0.1 : -0.1,
    });
    const text = data.benefits[index];
    if (!text) return;
    shade(ctx, stage.ink, stage, height * 0.36, 1);
    const fitted = fitText(ctx, text, { font: WIDE, maxWidth: safe.width, maxLines: 4, maxSize: 92 * scale, minSize: 50 * scale });
    const bottom = safe.y + safe.height - fitted.size * 0.24;
    ctx.fillStyle = css(WHITE);
    drawRisingLines(ctx, fitted, safe.x, bottom, (line) => progress(local, 10 + line * 3, 20, easeOutExpo), 1.1);
    const mark = 84 * scale;
    const top = bottom - (fitted.lines.length - 1) * fitted.size * 1.1 - fitted.size - mark - 28 * scale;
    const pop = progress(local, 8, 14);
    if (pop <= 0) return;
    ctx.globalAlpha = pop;
    ctx.fillStyle = css(stage.button);
    ctx.fillRect(safe.x, top, mark, mark);
    drawIcon(ctx, 'check', safe.x + mark * 0.2, top + mark * 0.2, mark * 0.6, css(stage.onButton));
    ctx.globalAlpha = 1;
  };

  return (ctx: SKRSContext2D, frame: number) => {
    const index = Math.min(count - 1, Math.floor(frame / beat));
    const local = frame - index * beat;
    const enter = progress(local, 0, 18, easeInOutQuart);
    if (enter < 1 && index > 0) paint(ctx, index - 1, local + beat);
    riseIn(ctx, stage, enter);
    paint(ctx, index, local);
  };
}
