import type { SKRSContext2D } from '@napi-rs/canvas';
import {
  css, drawButton, drawCover, drawLogo, drawRisingLines, easeInOutQuart, easeOutExpo, fitText, lerp, progress, TEXT_BOLD, WHITE, WIDE,
} from '../../../src/modules/rendering/kit/index.ts';
import { clipBelow, drawSticker, type Stage } from './stage.ts';

/** The product on a stage of the client's colour. The diagonal cut settles as the photo arrives. */
export function product(stage: Stage, duration: number) {
  const { data, width, height, safe, scale } = stage;
  const logo = { width: 340 * scale, height: 96 * scale };

  return (ctx: SKRSContext2D, frame: number) => {
    ctx.fillStyle = css(stage.primary);
    ctx.fillRect(0, 0, width, height);
    const logoHeight = drawLogo(ctx, stage.logo, stage.ink, safe.x, safe.y, logo, progress(frame, 2, 12));

    const name = fitText(ctx, data.productName, {
      font: WIDE, maxWidth: safe.width, maxLines: 3, maxSize: 122 * scale, minSize: 60 * scale,
    });
    const nameTop = safe.y + (stage.logo ? Math.max(logoHeight, 1) + 44 * scale : 0);
    const last = nameTop + name.size * (0.8 + (name.lines.length - 1) * 1.04);
    ctx.fillStyle = css(stage.onPrimary);
    drawRisingLines(ctx, name, safe.x, last, (line) => progress(frame, 4 + line * 4, 22, easeOutExpo));

    const cut = Math.max(last + 110 * scale, height * 0.4);
    const enter = progress(frame, 0, 26, easeInOutQuart);
    ctx.save();
    clipBelow(ctx, stage, lerp(height * 1.2, cut, enter), lerp(stage.slant * 4, stage.slant, enter));
    drawCover(ctx, stage.photos[0]!, { x: 0, y: cut - stage.slant, width, height: height - cut + stage.slant }, {
      zoom: lerp(1.16, 1.02, frame / duration),
    });
    ctx.restore();

    const radius = 138 * scale;
    drawSticker(ctx, stage, safe.x + safe.width - radius, cut + 30 * scale, radius, progress(frame, 26, 16));
    if (data.headline) {
      const tall = 100 * scale;
      drawButton(ctx, {
        x: safe.x, y: safe.y + safe.height - tall, height: tall, maxWidth: safe.width, text: data.headline, font: TEXT_BOLD,
        fill: stage.ink, color: WHITE, t: progress(frame, 30, 20, easeOutExpo),
      });
    }
  };
}
