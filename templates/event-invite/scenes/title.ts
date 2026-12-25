import type { SKRSContext2D } from '@napi-rs/canvas';
import {
  css, drawCover, drawIcon, drawLogo, drawRisingLines, easeOutExpo, fitText, lerp, POSTER, progress, shade, TEXT_BOLD, WHITE,
} from '../../../src/modules/rendering/kit/index.ts';
import { capitals, pasteIn, type Stage } from './stage.ts';

/** The poster itself: a two-colour photo with the title as large as it can be. */
export function title(stage: Stage, duration: number) {
  const { data, width, height, safe, scale } = stage;
  const place = [data.venue, data.city].filter(Boolean).join(', ');
  return (ctx: SKRSContext2D, frame: number) => {
    pasteIn(ctx, stage, frame);
    drawCover(ctx, stage.prints[0]!, { x: 0, y: 0, width, height }, { zoom: lerp(1.14, 1.03, frame / duration) });
    shade(ctx, stage.ink, stage, height * 0.3, 0.95);
    drawLogo(ctx, stage.logo, stage.ink, safe.x, safe.y, { width: 300 * scale, height: 110 * scale }, progress(frame, 20, 12));

    const where = fitText(ctx, place, { font: TEXT_BOLD, maxWidth: safe.width - 64 * scale, maxLines: 2, maxSize: 50 * scale, minSize: 32 * scale });
    const whereTop = safe.y + safe.height - where.lines.length * where.size * 1.24;
    ctx.globalAlpha = progress(frame, 34, 14);
    drawIcon(ctx, 'pin', safe.x - 4 * scale, whereTop + 2 * scale, 52 * scale, css(stage.accent));
    ctx.fillStyle = css(WHITE);
    where.lines.forEach((line, index) => ctx.fillText(line, safe.x + 64 * scale, whereTop + where.size * (0.94 + index * 1.24)));
    ctx.globalAlpha = 1;

    const name = fitText(ctx, capitals(data.title), {
      font: POSTER, maxWidth: safe.width, maxLines: 4, maxSize: 250 * scale, minSize: 90 * scale,
      maxHeight: whereTop - safe.y - (stage.logo ? 200 : 40) * scale, leading: 1.16,
    });
    ctx.fillStyle = css(WHITE);
    drawRisingLines(ctx, name, safe.x, whereTop - 48 * scale, (line) => progress(frame, 16 + line * 5, 22, easeOutExpo), 1.16);
  };
}
