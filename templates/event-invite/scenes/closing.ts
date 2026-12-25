import type { SKRSContext2D } from '@napi-rs/canvas';
import {
  css, drawButton, drawCover, drawIcon, drawRisingLines, easeOutExpo, fitText, type IconName, lerp, POSTER, progress, TEXT_BOLD,
} from '../../../src/modules/rendering/kit/index.ts';
import { formatDays } from '../../../src/shared/localization.ts';
import { capitals, pasteIn, type Stage } from './stage.ts';

/** Everything needed to show up, on the client's colour. */
export function closing(stage: Stage, duration: number) {
  const { data, width, height, safe, scale } = stage;
  const days = formatDays(data.date, data.endDate, data.locale);
  const facts: { icon: IconName; text: string }[] = [
    { icon: 'calendar', text: [days, data.time].filter(Boolean).join(', ') },
    { icon: 'pin', text: [data.venue, data.city].filter(Boolean).join(', ') },
    ...(data.admission ? [{ icon: 'ticket' as const, text: data.admission }] : []),
  ];

  return (ctx: SKRSContext2D, frame: number) => {
    pasteIn(ctx, stage, frame);
    ctx.fillStyle = css(stage.primary);
    ctx.fillRect(0, 0, width, height);

    const tall = 146 * scale;
    const buttonTop = safe.y + safe.height - tall;
    let bottom = buttonTop - 56 * scale;
    const rows = facts.map((fact) => ({
      ...fact, fitted: fitText(ctx, fact.text, { font: TEXT_BOLD, maxWidth: safe.width - 92 * scale, maxLines: 2, maxSize: 54 * scale, minSize: 34 * scale }),
    })).reverse().map((fact) => {
      bottom -= fact.fitted.lines.length * fact.fitted.size * 1.2 + 26 * scale;
      return { ...fact, top: bottom };
    });
    rows.forEach(({ icon, fitted, top }, index) => {
      const t = progress(frame, 26 + (rows.length - index) * 4, 14);
      ctx.globalAlpha = t;
      drawIcon(ctx, icon, safe.x, top, 58 * scale, css(stage.onPrimary));
      ctx.fillStyle = css(stage.onPrimary);
      ctx.font = fitted.font;
      fitted.lines.forEach((line, n) => ctx.fillText(line, safe.x + 92 * scale, top + fitted.size * (0.92 + n * 1.2)));
      ctx.globalAlpha = 1;
    });

    const lastLine = bottom - 40 * scale;
    const call = fitText(ctx, capitals(data.callToAction), {
      font: POSTER, maxWidth: safe.width, maxLines: 3, maxSize: 230 * scale, minSize: 60 * scale,
      maxHeight: lastLine - Math.max(safe.y, height * 0.24), leading: 1.14,
    });
    ctx.fillStyle = css(stage.onPrimary);
    drawRisingLines(ctx, call, safe.x, lastLine, (line) => progress(frame, 14 + line * 5, 22, easeOutExpo), 1.14);

    // The photo takes what is left on top, if that is enough to be worth it.
    const room = lastLine - (call.lines.length - 1) * call.size * 1.14 - call.size - 40 * scale;
    if (room > height * 0.12) {
      drawCover(ctx, stage.prints.at(-1)!, { x: 0, y: 0, width, height: room }, { zoom: lerp(1.04, 1.12, frame / duration) });
    }
    drawButton(ctx, {
      x: safe.x, y: buttonTop, height: tall, maxWidth: safe.width, text: data.contact, font: TEXT_BOLD,
      fill: stage.solid, color: stage.onSolid, icon: 'arrow', t: progress(frame, 34, 22, easeOutExpo),
    });
  };
}
