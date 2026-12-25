import type { SKRSContext2D } from '@napi-rs/canvas';
import {
  css, DISPLAY, drawCover, drawIcon, type IconName, drawRisingText, easeInOutQuart, easeOutExpo, fitText, font, lerp, progress, TEXT, WHITE,
} from '../../../src/modules/rendering/kit/index.ts';
import { formatArea, LABELS } from '../format.ts';
import type { Stage } from './stage.ts';

/** A panel rises over the photo and lists the numbers, one per row. */
export function features(stage: Stage, duration: number) {
  const { data, width, height, safe, scale } = stage;
  const rowHeight = 172 * scale;
  const labels = LABELS[data.locale];
  const rows: { icon: IconName; value: string; label: string }[] = [
    ...(['bedrooms', 'bathrooms', 'parkingSpots'] as const)
      .filter((key) => data[key] > 0)
      .map((key) => ({ icon: key, value: String(data[key]), label: labels[key][data[key] === 1 ? 0 : 1] })),
    { icon: 'area', value: formatArea(data.area, data.locale), label: labels.area },
  ];
  const panelTop = safe.y + safe.height - rows.length * rowHeight - 40 * scale;
  const photo = stage.tour[0]!;

  return (ctx: SKRSContext2D, frame: number) => {
    const enter = progress(frame, 0, 24, easeInOutQuart);
    // Photo and panel come up as one block.
    ctx.translate(0, height * (1 - enter));
    drawCover(ctx, photo, { x: 0, y: 0, width, height: panelTop }, { zoom: lerp(1.12, 1.02, frame / duration) });
    ctx.fillStyle = css(stage.ink);
    ctx.fillRect(0, panelTop, width, height - panelTop);
    ctx.fillStyle = css(stage.primary);
    ctx.fillRect(0, panelTop - 12, width, 12);

    rows.forEach((row, index) => {
      const t = progress(frame, 16 + index * 5, 24, easeOutExpo);
      if (t <= 0) return;
      const y = panelTop + 40 * scale + index * rowHeight;
      const baseline = y + rowHeight * 0.66;
      if (index > 0) {
        ctx.fillStyle = css(WHITE, 0.16);
        ctx.fillRect(safe.x, y, safe.width * t, 2);
      }
      ctx.globalAlpha = t;
      drawIcon(ctx, row.icon, safe.x, y + rowHeight / 2 - 36 * scale, 72 * scale, css(stage.accent));
      ctx.globalAlpha = 1;
      const x = safe.x + 128 * scale;
      ctx.fillStyle = css(WHITE);
      const value = fitText(ctx, row.value, { font: DISPLAY, maxWidth: 470, maxLines: 1, maxSize: 108 * scale, minSize: 60 * scale });
      drawRisingText(ctx, row.value, x, baseline, value.size, t);
      ctx.font = font(TEXT, 46 * scale);
      ctx.fillStyle = css(WHITE, 0.78 * t);
      ctx.fillText(row.label, x + value.width + 24, baseline);
    });
  };
}
