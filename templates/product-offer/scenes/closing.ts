import type { SKRSContext2D } from '@napi-rs/canvas';
import {
  css, drawButton, drawCover, drawLogo, drawRisingLines, easeInOutQuart, easeOutExpo, fitText, lerp, progress, TEXT, WHITE, WIDE,
} from '../../../src/modules/rendering/kit/index.ts';
import { formatDay } from '../../../src/shared/localization.ts';
import { LABELS } from '../labels.ts';
import { clipBelow, riseIn, type Stage } from './stage.ts';

/** What to do and where, under the product seen one last time. */
export function closing(stage: Stage, duration: number) {
  const { data, width, height, safe, scale } = stage;
  return (ctx: SKRSContext2D, frame: number) => {
    riseIn(ctx, stage, progress(frame, 0, 20, easeInOutQuart));

    const note = data.validUntil ? LABELS[data.locale].until(formatDay(data.validUntil, data.locale)) : '';
    const tall = 140 * scale;
    const bottom = safe.y + safe.height - (note ? 84 * scale : 0);
    const title = fitText(ctx, data.callToAction, { font: WIDE, maxWidth: safe.width, maxLines: 3, maxSize: 128 * scale, minSize: 60 * scale });
    const lastLine = bottom - tall - 64 * scale;
    const cut = lastLine - (title.lines.length - 1) * title.size * 1.04 - title.size - 90 * scale;

    drawCover(ctx, stage.photos[0]!, { x: 0, y: 0, width, height: cut + stage.slant }, { zoom: lerp(1.04, 1.14, frame / duration) });
    ctx.save();
    clipBelow(ctx, stage, cut);
    ctx.fillStyle = css(stage.ink);
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    drawLogo(ctx, stage.logo, stage.ink, safe.x, safe.y, { width: 420 * scale, height: 130 * scale }, progress(frame, 14, 12));
    ctx.fillStyle = css(WHITE);
    drawRisingLines(ctx, title, safe.x, lastLine, (line) => progress(frame, 14 + line * 4, 22, easeOutExpo));
    drawButton(ctx, {
      x: safe.x, y: bottom - tall, height: tall, maxWidth: safe.width, text: data.contact, font: WIDE,
      fill: stage.button, color: stage.onButton, icon: 'arrow', t: progress(frame, 24, 22, easeOutExpo),
    });
    if (note) {
      const fitted = fitText(ctx, note, { font: TEXT, maxWidth: safe.width, maxLines: 1, maxSize: 44 * scale, minSize: 24 });
      ctx.fillStyle = css(WHITE, 0.8 * progress(frame, 34, 14));
      ctx.fillText(note, safe.x, safe.y + safe.height - fitted.size * 0.24);
    }
  };
}
