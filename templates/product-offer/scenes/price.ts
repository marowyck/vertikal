import type { SKRSContext2D } from '@napi-rs/canvas';
import {
  css, drawCover, drawRisingText, easeInOutQuart, easeOutExpo, fitText, font, lerp, progress, TEXT_BOLD, WIDE,
} from '../../../src/modules/rendering/kit/index.ts';
import { decimalSeparator, formatPrice, priceParts } from '../../../src/shared/localization.ts';
import { LABELS } from '../labels.ts';
import { clipBelow, drawSticker, riseIn, type Stage } from './stage.ts';

/** Nothing but the price, set like a shelf label: big whole part, small raised cents. */
export function price(stage: Stage, duration: number) {
  const { data, width, height, safe, scale } = stage;
  const { before, whole, cents, after } = priceParts(data.price, data.currency, data.locale);
  const raised = `${cents ? decimalSeparator(data.locale) + cents : ''}${after ? ` ${after}` : ''}`;
  const SMALL = 0.4;

  return (ctx: SKRSContext2D, frame: number) => {
    riseIn(ctx, stage, progress(frame, 0, 20, easeInOutQuart));
    ctx.fillStyle = css(stage.primary);
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = css(stage.onPrimary);

    const measure = (size: number) => {
      ctx.font = font(WIDE, size);
      const big = ctx.measureText(whole).width;
      ctx.font = font(WIDE, size * SMALL);
      return { big, before: before ? ctx.measureText(`${before} `).width : 0, raised: raised ? ctx.measureText(raised).width : 0 };
    };
    const unit = measure(100);
    const size = Math.min(safe.width / ((unit.big + unit.before + unit.raised) / 100), 380 * scale);
    const parts = measure(size);

    const middle = height > width * 1.5 ? safe.y + safe.height * 0.52 : safe.y + safe.height * 0.6;
    const baseline = middle + size * 0.36;
    const small = baseline - size * (0.7 - SMALL * 0.7);
    ctx.font = font(WIDE, size * SMALL);
    ctx.globalAlpha = progress(frame, 12, 12);
    if (before) ctx.fillText(before, safe.x, small);
    ctx.globalAlpha = progress(frame, 24, 12);
    if (raised) ctx.fillText(raised.trimStart(), safe.x + parts.before + parts.big + (cents ? 0 : size * 0.1), small);
    ctx.globalAlpha = 1;
    ctx.font = font(WIDE, size);
    for (let i = 0; i < whole.length; i++) {
      const x = safe.x + parts.before + ctx.measureText(whole.slice(0, i + 1)).width - ctx.measureText(whole[i]!).width;
      drawRisingText(ctx, whole[i]!, x, baseline, size, progress(frame, 12 + i * 3, 22, easeOutExpo));
    }

    if (data.originalPrice) {
      const label = `${LABELS[data.locale].from} ${formatPrice(data.originalPrice, data.currency, data.locale)}`;
      const old = fitText(ctx, label, { font: TEXT_BOLD, maxWidth: safe.width, maxLines: 1, maxSize: 72 * scale, minSize: 30 });
      const y = baseline - size * 0.82 - 34 * scale;
      ctx.globalAlpha = 0.85 * progress(frame, 8, 12);
      ctx.fillText(label, safe.x, y);
      ctx.globalAlpha = 1;
      const from = safe.x + ctx.measureText(`${LABELS[data.locale].from} `).width;
      ctx.fillRect(from, y - old.size * 0.36, (safe.x + old.width - from) * progress(frame, 18, 16, easeInOutQuart), Math.max(5, 8 * scale));
    }
    if (data.priceNote) {
      const note = fitText(ctx, data.priceNote, { font: TEXT_BOLD, maxWidth: safe.width, maxLines: 2, maxSize: 62 * scale, minSize: 34 * scale });
      ctx.globalAlpha = progress(frame, 28, 14);
      note.lines.forEach((line, index) => ctx.fillText(line, safe.x, baseline + (92 * scale) + index * note.size * 1.2));
      ctx.globalAlpha = 1;
    }
    // The product stays in sight under the price when there is room for it.
    const cut = baseline + (data.priceNote ? 230 : 130) * scale;
    if (height - cut > height * 0.16) {
      ctx.save();
      clipBelow(ctx, stage, lerp(height * 1.1, cut, progress(frame, 10, 24, easeInOutQuart)));
      drawCover(ctx, stage.photos[0]!, { x: 0, y: cut - stage.slant, width, height: height - cut + stage.slant }, { zoom: lerp(1.14, 1.04, frame / duration) });
      ctx.restore();
    }
    const radius = 176 * scale;
    drawSticker(ctx, stage, safe.x + safe.width - radius, safe.y + radius, radius, progress(frame, 26, 16));
  };
}
