import type { SKRSContext2D } from '@napi-rs/canvas';
import {
  css, DISPLAY, drawCover, drawRisingText, easeInOutQuart, easeOutExpo, fitText, font, lerp, progress, TEXT_BOLD,
} from '../../../src/modules/rendering/kit/index.ts';
import { formatPrice } from '../../../src/shared/localization.ts';
import { LABELS } from '../format.ts';
import type { Stage } from './stage.ts';

/** Full colour. The doorway from the opening returns, and the price is the only thing to read. */
export function price(stage: Stage, duration: number) {
  const { data, width, height, safe, scale } = stage;
  const value = formatPrice(data.price, data.currency, data.locale);
  const photo = stage.tour[1]!;

  return (ctx: SKRSContext2D, frame: number) => {
    const enter = progress(frame, 0, 20, easeInOutQuart);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width * enter, height);
    ctx.clip();
    ctx.fillStyle = css(stage.primary);
    ctx.fillRect(0, 0, width, height);

    const open = progress(frame, 8, 30, easeInOutQuart);
    const door = { x: lerp(width, 400, open), y: 0, width: width - 400, height: (1010 / 1920) * height };
    drawCover(ctx, photo, door, { zoom: lerp(1.14, 1.03, frame / duration) });

    ctx.fillStyle = css(stage.onPrimary);
    const baseline = (1330 / 1920) * height;
    ctx.font = font(TEXT_BOLD, 48 * scale);
    ctx.globalAlpha = progress(frame, 16, 14);
    const fitted = fitText(ctx, value, { font: DISPLAY, maxWidth: safe.width, maxLines: 1, maxSize: 176 * scale, minSize: 40 * scale });
    ctx.font = font(TEXT_BOLD, 48 * scale);
    ctx.fillText(LABELS[data.locale].price, safe.x + 4, baseline - fitted.size * 0.98);
    ctx.globalAlpha = 1;

    ctx.font = fitted.font;
    // Positions come from the whole string, so kerning matches the final word.
    for (let i = 0; i < value.length; i++) {
      const x = safe.x + ctx.measureText(value.slice(0, i + 1)).width - ctx.measureText(value[i]!).width;
      drawRisingText(ctx, value[i]!, x, baseline, fitted.size, progress(frame, 14 + i * 1.6, 22, easeOutExpo));
    }
    ctx.restore();
  };
}
