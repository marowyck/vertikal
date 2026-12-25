import type { SKRSContext2D } from '@napi-rs/canvas';
import {
  css, drawButton, drawCover, drawRisingLines, easeOutExpo, fitText, type FittedText, progress, SERIF, shade, TEXT, TEXT_BOLD, WHITE,
} from '../../../src/modules/rendering/kit/index.ts';
import { drawHeader, drift, type Stage, TURN, turnPage } from './stage.ts';

/** Words light up one by one at reading pace, so the eye knows where to be. */
function drawPacedText(ctx: SKRSContext2D, text: FittedText, x: number, top: number, color: string, frame: number, start: number, frames: number): void {
  ctx.font = text.font;
  ctx.fillStyle = color;
  const total = text.lines.reduce((sum, line) => sum + line.length, 0);
  const alpha = ctx.globalAlpha;
  let read = 0;
  text.lines.forEach((line, index) => {
    const y = top + text.size * (0.9 + index * 1.32);
    let written = '';
    for (const word of line.split(' ')) {
      const t = progress(frame, start + (read / total) * frames, 10);
      ctx.globalAlpha = alpha * (0.28 + 0.72 * t) * progress(frame, start - 6, 10);
      ctx.fillText(word, x + ctx.measureText(written).width, y);
      written += `${word} `;
      read += word.length + 1;
    }
  });
  ctx.globalAlpha = alpha;
}

export function slide(stage: Stage, index: number, duration: number) {
  const { data, width, height, safe, scale } = stage;
  const { title, text } = data.slides[index]!;
  const photo = stage.photos[index];
  // Slides without a photo alternate two solid backgrounds.
  const onColor = !photo && data.slides.slice(0, index).filter((s) => !s.photoUrl).length % 2 === 0;
  /** Room for the header. */
  const top = (stage.logo ? 210 : 150) * scale;
  const color = onColor ? stage.onPrimary : WHITE;

  return (ctx: SKRSContext2D, frame: number) => {
    turnPage(ctx, stage, frame, duration, index === 0);
    ctx.fillStyle = css(onColor ? stage.primary : stage.ink);
    ctx.fillRect(0, 0, width, height);
    if (photo) {
      drawCover(ctx, photo, { x: 0, y: 0, width, height }, drift(frame, duration + TURN, index % 2 === 0));
      const veil = ctx.createLinearGradient(0, 0, 0, safe.y + 200 * scale);
      veil.addColorStop(0, css(stage.ink, 0.6));
      veil.addColorStop(1, css(stage.ink, 0));
      ctx.fillStyle = veil;
      ctx.fillRect(0, 0, width, safe.y + 200 * scale);
      shade(ctx, stage.ink, stage, height * (text ? 0.24 : 0.4), 1);
    }
    drawHeader(ctx, stage, index, frame / duration, color);

    const bottom = safe.y + safe.height;
    const body = text ? fitText(ctx, text, { font: TEXT, maxWidth: safe.width, maxLines: 7, maxSize: (photo ? 54 : 62) * scale, minSize: 34 * scale }) : undefined;
    const bodyTop = body ? bottom - body.lines.length * body.size * 1.32 : bottom;
    if (body) drawPacedText(ctx, body, safe.x, bodyTop, css(color), frame, 26, Math.max(20, duration - 60));
    const heading = fitText(ctx, title, {
      font: SERIF, maxWidth: safe.width, maxLines: 5, maxSize: (index === 0 || !photo ? 156 : 116) * scale, minSize: 58 * scale,
      maxHeight: bodyTop - safe.y - top - 40 * scale, leading: 1.12,
    });
    // Over a photo the title sits on the text. On a solid page it takes the top, and the text the bottom.
    const last = !photo
      ? safe.y + top + heading.size * (0.8 + (heading.lines.length - 1) * 1.12)
      : body ? bodyTop - 44 * scale : bottom - heading.size * 0.26;
    ctx.fillStyle = css(color);
    drawRisingLines(ctx, heading, safe.x, last, (line) => progress(frame, (index ? 12 : 4) + line * 4, 24, easeOutExpo), 1.12);
  };
}

export function closing(stage: Stage, duration: number, callToAction: string) {
  const { data, width, height, safe, scale } = stage;
  const tall = 138 * scale;
  return (ctx: SKRSContext2D, frame: number) => {
    turnPage(ctx, stage, frame, duration);
    ctx.fillStyle = css(stage.primary);
    ctx.fillRect(0, 0, width, height);
    drawHeader(ctx, stage, stage.pages - 1, frame / duration, stage.onPrimary);
    const bottom = safe.y + safe.height;
    const call = fitText(ctx, callToAction, { font: SERIF, maxWidth: safe.width, maxLines: 5, maxSize: 160 * scale, minSize: 64 * scale, maxHeight: safe.height - 420 * scale, leading: 1.12 });
    ctx.fillStyle = css(stage.onPrimary);
    const last = data.contact ? bottom - tall - 76 * scale : bottom - call.size * 0.26;
    drawRisingLines(ctx, call, safe.x, last, (line) => progress(frame, 12 + line * 4, 24, easeOutExpo), 1.12);
    if (!data.contact) return;
    drawButton(ctx, {
      x: safe.x, y: bottom - tall, height: tall, maxWidth: safe.width, text: data.contact, font: TEXT_BOLD,
      fill: stage.solid, color: stage.onSolid, radius: tall / 2, t: progress(frame, 26, 22, easeOutExpo),
    });
  };
}
