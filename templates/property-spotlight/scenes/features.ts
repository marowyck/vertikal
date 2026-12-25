import type { SKRSContext2D } from '@napi-rs/canvas';
import {
  css, drawCover, drawRisingText, easeInOutQuart, easeOutExpo, fitText, lerp, progress, SAFE_AREA, WHITE,
} from '../../../src/modules/rendering/kit/index.ts';
import { formatArea, LABELS } from '../format.ts';
import { drawIcon, type IconName } from './icons.ts';
import { DISPLAY, font, type Stage, TEXT } from './stage.ts';

const ROW = 172;

/** A panel rises over the photo and lists the numbers, one per row. */
export function features(stage: Stage, duration: number) {
  const { data, width, height } = stage;
  const labels = LABELS[data.locale];
  const rows: { icon: IconName; value: string; label: string }[] = [
    ...(['bedrooms', 'bathrooms', 'parkingSpots'] as const)
      .filter((key) => data[key] > 0)
      .map((key) => ({ icon: key, value: String(data[key]), label: labels[key][data[key] === 1 ? 0 : 1] })),
    { icon: 'area', value: formatArea(data.area, data.locale), label: labels.area },
  ];
  const panelTop = SAFE_AREA.y + SAFE_AREA.height - rows.length * ROW - 40;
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
      const y = panelTop + 40 + index * ROW;
      const baseline = y + ROW * 0.66;
      if (index > 0) {
        ctx.fillStyle = css(WHITE, 0.16);
        ctx.fillRect(SAFE_AREA.x, y, SAFE_AREA.width * t, 2);
      }
      ctx.globalAlpha = t;
      drawIcon(ctx, row.icon, SAFE_AREA.x, y + ROW / 2 - 36, 72, css(stage.accent));
      ctx.globalAlpha = 1;
      const x = SAFE_AREA.x + 128;
      ctx.fillStyle = css(WHITE);
      const value = fitText(ctx, row.value, { font: DISPLAY, maxWidth: 470, maxLines: 1, maxSize: 108, minSize: 60 });
      drawRisingText(ctx, row.value, x, baseline, value.size, t);
      ctx.font = font(TEXT, 46);
      ctx.fillStyle = css(WHITE, 0.78 * t);
      ctx.fillText(row.label, x + value.width + 24, baseline);
    });
  };
}
