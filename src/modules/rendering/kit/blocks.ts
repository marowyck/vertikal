import type { Image, SKRSContext2D } from '@napi-rs/canvas';
import { css, type Rgb, WHITE } from './color.ts';
import { containSize, inspectLogo } from './image.ts';
import { drawIcon, type IconName } from './icons.ts';
import { drawRisingText, fitText, type FittedText } from './text.ts';

/** Draws the logo, on a contrasting backdrop when it is transparent. Returns the height it took. */
export function drawLogo(
  ctx: SKRSContext2D, logo: Image | undefined, ink: Rgb, x: number, y: number, max: { width: number; height: number }, alpha: number,
): number {
  if (!logo || alpha <= 0) return 0;
  const { transparent, brightness } = inspectLogo(logo);
  const size = containSize(logo, max.width, max.height);
  const padding = transparent ? 26 : 0;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(x, y, size.width + padding * 2, size.height + padding * 2, 14);
  if (transparent) {
    ctx.fillStyle = css(brightness > 0.45 ? ink : WHITE);
    ctx.fill();
  }
  ctx.clip();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(logo, x + padding, y + padding, size.width, size.height);
  ctx.restore();
  return size.height + padding * 2;
}

/** Darkens towards the bottom so that white text stays readable over any photo. */
export function shade(
  ctx: SKRSContext2D, ink: Rgb, frame: { width: number; height: number }, from: number, strength: number,
): void {
  const gradient = ctx.createLinearGradient(0, from, 0, frame.height);
  gradient.addColorStop(0, css(ink, 0));
  gradient.addColorStop(0.45, css(ink, 0.72 * strength));
  gradient.addColorStop(1, css(ink, 0.94 * strength));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, from, frame.width, frame.height - from);
}

/** Lines of a fitted text rising one after the other. `lastBaseline` is where the last line rests. */
export function drawRisingLines(
  ctx: SKRSContext2D, text: FittedText, x: number, lastBaseline: number, t: (line: number) => number, leading = 1.04,
): void {
  ctx.font = text.font;
  text.lines.forEach((line, index) => {
    const baseline = lastBaseline - (text.lines.length - 1 - index) * text.size * leading;
    drawRisingText(ctx, line, x, baseline, text.size, t(index));
  });
}

export interface ButtonOptions {
  x: number;
  y: number;
  height: number;
  maxWidth: number;
  text: string;
  font: string;
  fill: Rgb;
  color: Rgb;
  icon?: IconName;
  radius?: number;
  /** 0..1, grows from the left. */
  t: number;
}

/** A solid label that looks like something to act on. The text shrinks to fit. */
export function drawButton(ctx: SKRSContext2D, options: ButtonOptions): void {
  const { x, y, height, maxWidth, icon, t } = options;
  if (t <= 0) return;
  const padding = height * 0.3;
  const iconSize = icon ? height * 0.42 : 0;
  const textX = x + padding + (icon ? iconSize + height * 0.2 : 0);
  const text = fitText(ctx, options.text, {
    font: options.font, maxWidth: x + maxWidth - padding - textX, maxLines: 2, maxSize: Math.round(height * 0.46), minSize: 20, maxHeight: height * 0.86, leading: 1.12,
  });
  const width = textX - x + text.width + padding;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, width * t, height, options.radius ?? 0);
  ctx.clip();
  ctx.fillStyle = css(options.fill);
  ctx.fillRect(x, y, width, height);
  if (icon) drawIcon(ctx, icon, x + padding, y + (height - iconSize) / 2, iconSize, css(options.color));
  ctx.font = text.font;
  ctx.fillStyle = css(options.color);
  text.lines.forEach((line, index) => {
    ctx.fillText(line, textX, y + height / 2 + text.size * (0.35 + (index - (text.lines.length - 1) / 2) * 1.12));
  });
  ctx.restore();
}
