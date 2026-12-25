import type { SKRSContext2D } from '@napi-rs/canvas';
import {
  css, drawCover, drawRisingText, easeInOutQuart, easeOutExpo, fitText, lerp, progress, SAFE_AREA, WHITE,
} from '../../../src/modules/rendering/kit/index.ts';
import { drawIcon } from './icons.ts';
import { DISPLAY, drawLogo, shade, type Stage, TEXT_BOLD } from './stage.ts';

/** A tall doorway in the client's colour opens onto the best photo, then the title rises. */
export function opening(stage: Stage, duration: number) {
  const { data, width, height } = stage;
  return (ctx: SKRSContext2D, frame: number) => {
    ctx.fillStyle = css(stage.primary);
    ctx.fillRect(0, 0, width, height);

    const open = progress(frame, 0, 26, easeInOutQuart);
    const door = {
      width: lerp(380, width, open),
      height: lerp(1180, height, open),
    };
    ctx.save();
    ctx.beginPath();
    ctx.rect((width - door.width) / 2, (height - door.height) / 2, door.width, door.height);
    ctx.clip();
    drawCover(ctx, stage.cover, { x: 0, y: 0, width, height }, { zoom: lerp(1.16, 1.03, frame / duration) });
    shade(ctx, stage, 640, progress(frame, 12, 20));
    ctx.restore();

    drawLogo(ctx, stage, SAFE_AREA.x, SAFE_AREA.y, { width: 300, height: 110 }, progress(frame, 24, 14));

    const bottom = SAFE_AREA.y + SAFE_AREA.height;
    const title = fitText(ctx, data.title, {
      font: DISPLAY, maxWidth: SAFE_AREA.width, maxLines: 5, maxSize: 124, minSize: 72,
    });
    const lineHeight = title.size * 1.04;
    ctx.fillStyle = css(WHITE);
    title.lines.forEach((line, index) => {
      const baseline = bottom - title.size * 0.24 - (title.lines.length - 1 - index) * lineHeight;
      drawRisingText(ctx, line, SAFE_AREA.x, baseline, title.size, progress(frame, 20 + index * 4, 24, easeOutExpo));
    });

    const place = fitText(ctx, `${data.neighborhood}, ${data.city}`, {
      font: TEXT_BOLD, maxWidth: SAFE_AREA.width - 62, maxLines: 2, maxSize: 42, minSize: 34,
    });
    const appear = progress(frame, 34, 18);
    const top = bottom - title.lines.length * lineHeight - 34 - place.lines.length * place.size * 1.25;
    ctx.globalAlpha = appear;
    drawIcon(ctx, 'pin', SAFE_AREA.x - 4, top - 2, 48, css(stage.accent));
    ctx.fillStyle = css(WHITE);
    place.lines.forEach((line, index) => {
      ctx.fillText(line, SAFE_AREA.x + 60, top + place.size * 0.9 + index * place.size * 1.25);
    });
    ctx.globalAlpha = 1;
  };
}
