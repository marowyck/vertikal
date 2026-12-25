import type { SKRSContext2D } from '@napi-rs/canvas';

export interface FitOptions {
  /** CSS font with `{size}` in place of the pixel size, e.g. `{size}px Vertikal Display`. */
  font: string;
  maxWidth: number;
  maxLines: number;
  maxSize: number;
  minSize: number;
  /** Room for all lines together, given the distance between baselines in `leading`. */
  maxHeight?: number;
  leading?: number;
}

export interface FittedText {
  lines: string[];
  size: number;
  font: string;
  width: number;
}

const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });

/** Greedy wrap. A single word wider than the line is broken rather than clipped. */
function wrap(ctx: SKRSContext2D, text: string, maxWidth: number, breakWords: boolean): string[] | null {
  const fits = (value: string) => ctx.measureText(value).width <= maxWidth;
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const candidate = line ? `${line} ${word}` : word;
    if (fits(candidate)) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = word;
    if (fits(word)) continue;
    if (!breakWords) return null;
    line = '';
    for (const { segment } of graphemes.segment(word)) {
      if (line && !fits(line + segment)) {
        lines.push(line);
        line = '';
      }
      line += segment;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Narrows the wrap width while the number of lines stays the same, to avoid a lone last word. */
function balance(ctx: SKRSContext2D, text: string, lines: string[], maxWidth: number): string[] {
  let best = lines;
  let low = maxWidth * 0.5;
  let high = maxWidth;
  for (let step = 0; step < 8 && lines.length > 1; step++) {
    const middle = (low + high) / 2;
    const attempt = wrap(ctx, text, middle, false);
    if (attempt && attempt.length <= lines.length) {
      best = attempt;
      high = middle;
    } else {
      low = middle;
    }
  }
  return best;
}

/** Wraps first and shrinks after, until the text fits the box. */
export function fitText(ctx: SKRSContext2D, text: string, options: FitOptions): FittedText {
  const { maxWidth, maxLines, maxSize, minSize, maxHeight = Infinity, leading = 1.04 } = options;
  const fits = (lines: string[] | null, size: number) => lines && lines.length <= maxLines && lines.length * size * leading <= maxHeight;
  const finish = (lines: string[], size: number): FittedText => ({
    lines, size, font: ctx.font, width: Math.max(...lines.map((line) => ctx.measureText(line).width)),
  });
  for (let size = maxSize; size >= minSize; size -= 2) {
    ctx.font = options.font.replace('{size}', String(size));
    const lines = wrap(ctx, text, maxWidth, false);
    if (fits(lines, size)) return finish(balance(ctx, text, lines!, maxWidth), size);
  }
  for (let size = minSize; size >= 12; size -= 2) {
    ctx.font = options.font.replace('{size}', String(size));
    const lines = wrap(ctx, text, maxWidth, true) ?? [];
    if (fits(lines, size)) return finish(lines, size);
  }
  throw new Error('Text does not fit its box; the template schema must limit its length');
}

/** Draws text rising from behind an invisible edge on its baseline. */
export function drawRisingText(ctx: SKRSContext2D, text: string, x: number, baseline: number, size: number, t: number): void {
  if (t <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - size, baseline - size * 1.15, ctx.measureText(text).width + size * 2, size * 1.45);
  ctx.clip();
  ctx.fillText(text, x, baseline + (1 - t) * size * 1.4);
  ctx.restore();
}
