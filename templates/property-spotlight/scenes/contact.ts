import type { SKRSContext2D } from '@napi-rs/canvas';
import {
  css, DISPLAY, drawCover, drawIcon, drawLogo, drawRisingText, easeInOutQuart, easeOutExpo, fitText, font, lerp, progress, shade, TEXT, WHITE,
} from '../../../src/modules/rendering/kit/index.ts';
import { LABELS } from '../format.ts';
import type { Stage } from './stage.ts';

/** Back to the cover photo, now a backdrop for who to call. */
export function contact(stage: Stage, duration: number) {
  const { data, width, height, safe, scale } = stage;
  return (ctx: SKRSContext2D, frame: number) => {
    const enter = progress(frame, 0, 22, easeInOutQuart);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, height * (1 - enter), width, height);
    ctx.clip();
    drawCover(ctx, stage.cover, { x: 0, y: 0, width, height }, { zoom: lerp(1.03, 1.1, frame / duration) });
    ctx.fillStyle = css(stage.ink, 0.3);
    ctx.fillRect(0, 0, width, height);
    shade(ctx, stage.ink, stage, height * 0.15625, 1);

    drawLogo(ctx, stage.logo, stage.ink, safe.x, safe.y, { width: 460 * scale, height: 190 * scale }, progress(frame, 16, 14));

    const bottom = safe.y + safe.height;
    const button = { height: 148 * scale, t: progress(frame, 28, 24, easeOutExpo) };
    const buttonTop = bottom - button.height;
    const phone = fitText(ctx, data.agent.phone, {
      font: DISPLAY, maxWidth: safe.width - 190 * scale, maxLines: 1, maxSize: 78 * scale, minSize: 36 * scale,
    });
    if (button.t > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(safe.x, buttonTop, (phone.width + 190 * scale) * button.t, button.height, 20 * scale);
      ctx.clip();
      ctx.fillStyle = css(stage.button);
      ctx.fillRect(safe.x, buttonTop, safe.width, button.height);
      drawIcon(ctx, 'phone', safe.x + 40 * scale, buttonTop + 44 * scale, 60 * scale, css(stage.onButton));
      ctx.font = phone.font;
      ctx.fillStyle = css(stage.onButton);
      ctx.fillText(data.agent.phone, safe.x + 134 * scale, buttonTop + button.height / 2 + phone.size * 0.35);
      ctx.restore();
    }

    const name = fitText(ctx, data.agent.name, {
      font: DISPLAY, maxWidth: safe.width, maxLines: 3, maxSize: 132 * scale, minSize: 64 * scale,
    });
    const lineHeight = name.size * 1.04;
    ctx.fillStyle = css(WHITE);
    name.lines.forEach((line, index) => {
      const baseline = buttonTop - 62 * scale - (name.lines.length - 1 - index) * lineHeight;
      drawRisingText(ctx, line, safe.x, baseline, name.size, progress(frame, 18 + index * 4, 24, easeOutExpo));
    });
    ctx.font = font(TEXT, 48 * scale);
    ctx.fillStyle = css(WHITE, 0.85 * progress(frame, 16, 16));
    ctx.fillText(LABELS[data.locale].contact, safe.x + 2, buttonTop - 62 * scale - name.lines.length * lineHeight - 16);
    ctx.restore();
  };
}
