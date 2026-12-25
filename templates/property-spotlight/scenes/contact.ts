import type { SKRSContext2D } from '@napi-rs/canvas';
import {
  css, drawCover, drawRisingText, easeInOutQuart, easeOutExpo, fitText, lerp, progress, SAFE_AREA, WHITE,
} from '../../../src/modules/rendering/kit/index.ts';
import { LABELS } from '../format.ts';
import { drawIcon } from './icons.ts';
import { DISPLAY, drawLogo, font, shade, type Stage, TEXT } from './stage.ts';

/** Back to the cover photo, now a backdrop for who to call. */
export function contact(stage: Stage, duration: number) {
  const { data, width, height } = stage;
  return (ctx: SKRSContext2D, frame: number) => {
    const enter = progress(frame, 0, 22, easeInOutQuart);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, height * (1 - enter), width, height);
    ctx.clip();
    drawCover(ctx, stage.cover, { x: 0, y: 0, width, height }, { zoom: lerp(1.03, 1.1, frame / duration) });
    ctx.fillStyle = css(stage.ink, 0.3);
    ctx.fillRect(0, 0, width, height);
    shade(ctx, stage, 300, 1);

    drawLogo(ctx, stage, SAFE_AREA.x, SAFE_AREA.y, { width: 460, height: 190 }, progress(frame, 16, 14));

    const bottom = SAFE_AREA.y + SAFE_AREA.height;
    const button = { height: 148, t: progress(frame, 28, 24, easeOutExpo) };
    const buttonTop = bottom - button.height;
    const phone = fitText(ctx, data.agent.phone, {
      font: DISPLAY, maxWidth: SAFE_AREA.width - 190, maxLines: 1, maxSize: 78, minSize: 36,
    });
    if (button.t > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(SAFE_AREA.x, buttonTop, (phone.width + 190) * button.t, button.height, 20);
      ctx.clip();
      ctx.fillStyle = css(stage.button);
      ctx.fillRect(SAFE_AREA.x, buttonTop, SAFE_AREA.width, button.height);
      drawIcon(ctx, 'phone', SAFE_AREA.x + 40, buttonTop + 44, 60, css(stage.onButton));
      ctx.font = phone.font;
      ctx.fillStyle = css(stage.onButton);
      ctx.fillText(data.agent.phone, SAFE_AREA.x + 134, buttonTop + button.height / 2 + phone.size * 0.35);
      ctx.restore();
    }

    const name = fitText(ctx, data.agent.name, {
      font: DISPLAY, maxWidth: SAFE_AREA.width, maxLines: 3, maxSize: 132, minSize: 64,
    });
    const lineHeight = name.size * 1.04;
    ctx.fillStyle = css(WHITE);
    name.lines.forEach((line, index) => {
      const baseline = buttonTop - 62 - (name.lines.length - 1 - index) * lineHeight;
      drawRisingText(ctx, line, SAFE_AREA.x, baseline, name.size, progress(frame, 18 + index * 4, 24, easeOutExpo));
    });
    ctx.font = font(TEXT, 48);
    ctx.fillStyle = css(WHITE, 0.85 * progress(frame, 16, 16));
    ctx.fillText(LABELS[data.locale].contact, SAFE_AREA.x + 2, buttonTop - 62 - name.lines.length * lineHeight - 16);
    ctx.restore();
  };
}
