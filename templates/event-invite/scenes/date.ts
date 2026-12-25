import type { SKRSContext2D } from '@napi-rs/canvas';
import { css, easeOutExpo, fitText, font, lerp, POSTER, progress, TEXT_BOLD } from '../../../src/modules/rendering/kit/index.ts';
import { readDate } from '../../../src/shared/localization.ts';
import { capitals, type Stage } from './stage.ts';

/** Height of Anton capitals and digits, relative to the font size. */
const CAP = 0.86;

/** The date fills the poster, because it is the one thing to remember. */
export function date(stage: Stage) {
  const { data, width, height, safe, scale } = stage;
  const first = readDate(data.date, data.locale);
  const last = data.endDate ? readDate(data.endDate, data.locale) : undefined;
  const sameMonth = !last || last.month === first.month;
  const short = (name: string) => capitals([...name].slice(0, 3).join(''));
  const rows = sameMonth
    ? [last ? `${first.day}–${last.day}` : String(first.day), capitals(first.monthName)]
    : [`${first.day} ${short(first.monthName)}`, `${last.day} ${short(last.monthName)}`];
  const above = [last ? '' : first.weekday, data.time ?? ''].filter(Boolean).join(', ');

  return (ctx: SKRSContext2D, frame: number) => {
    ctx.fillStyle = css(stage.primary);
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = css(stage.onPrimary);

    let top = safe.y;
    if (above) {
      const line = fitText(ctx, above[0]!.toUpperCase() + above.slice(1), { font: TEXT_BOLD, maxWidth: safe.width, maxLines: 1, maxSize: 72 * scale, minSize: 30 });
      ctx.globalAlpha = progress(frame, 16, 12);
      ctx.fillText(line.lines[0]!, safe.x, top + line.size * 0.8);
      ctx.globalAlpha = 1;
      top += line.size + 34 * scale;
    }
    const gap = 40 * scale;
    const room = (safe.y + safe.height - top - gap) * 0.92;
    ctx.font = font(POSTER, 100);
    const shares = sameMonth ? [0.68, 0.32] : [0.5, 0.5];
    const sizes = rows.map((row, index) => Math.min((safe.width / ctx.measureText(row).width) * 100, (room * shares[index]!) / CAP));
    rows.forEach((row, index) => {
      // Accents stand above the capitals.
      if ((index > 0 || above) && row.normalize('NFD').match(/[\u0300-\u0326\u0328-\u036f]/)) top += sizes[index]! * 0.2;
      const size = sizes[index]!;
      const t = progress(frame, 2 + index * 7, 20, easeOutExpo);
      const baseline = top + size * CAP;
      if (t > 0) {
        ctx.font = font(POSTER, size);
        // Each row slams in from its own side.
        ctx.fillText(row, safe.x + lerp(index % 2 ? width : -width, 0, t), baseline);
      }
      top += size * CAP + gap;
    });
  };
}
