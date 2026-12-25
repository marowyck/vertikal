import type { SKRSContext2D } from '@napi-rs/canvas';
import {
  css, drawRisingText, easeOutExpo, fitText, POSTER, progress, TEXT, WHITE,
} from '../../../src/modules/rendering/kit/index.ts';
import { capitals, pasteIn, type Stage } from './stage.ts';

/** Names stacked like on a festival bill, all the same height, sharing the room there is. */
export function lineup(stage: Stage) {
  const { data, width, height, safe, scale } = stage;
  const { lineup: names } = data;
  return (ctx: SKRSContext2D, frame: number) => {
    pasteIn(ctx, stage, frame);
    ctx.fillStyle = css(stage.ink);
    ctx.fillRect(0, 0, width, height);
    const row = Math.min(safe.height / names.length, 300 * scale);
    const top = safe.y + (safe.height - row * names.length) / 2;
    names.forEach(({ name, role }, index) => {
      const t = progress(frame, 14 + index * 6, 22, easeOutExpo);
      if (t <= 0) return;
      const y = top + index * row;
      ctx.fillStyle = css(WHITE, 0.22);
      if (index > 0) ctx.fillRect(safe.x, y, safe.width * t, 3);
      const roleSize = role ? Math.min(46 * scale, row * 0.2) : 0;
      const fitted = fitText(ctx, capitals(name), {
        font: POSTER, maxWidth: safe.width, maxLines: 1, maxSize: Math.min(row * (role ? 0.56 : 0.72), 180 * scale), minSize: 40 * scale,
      });
      const block = fitted.size * 0.86 + (role ? roleSize * 1.5 : 0);
      const baseline = y + (row - block) / 2 + fitted.size * 0.86;
      ctx.fillStyle = css(index % 2 ? WHITE : stage.accent);
      ctx.font = fitted.font;
      drawRisingText(ctx, fitted.lines[0]!, safe.x, baseline, fitted.size, t);
      if (!role) return;
      const detail = fitText(ctx, role, { font: TEXT, maxWidth: safe.width, maxLines: 1, maxSize: roleSize, minSize: 20 });
      ctx.fillStyle = css(WHITE, 0.82 * t);
      ctx.fillText(detail.lines[0]!, safe.x + 2, baseline + roleSize * 1.4);
    });
  };
}
