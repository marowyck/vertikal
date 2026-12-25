import type { SKRSContext2D } from '@napi-rs/canvas';
import {
  css, drawButton, drawCover, drawIcon, drawLogo, drawRisingLines, easeInOutQuart, easeOutExpo, fitText, GROTESK, type IconName, lerp,
  progress, TEXT, TEXT_BOLD,
} from '../../../src/modules/rendering/kit/index.ts';
import { formatDay, formatPrice } from '../../../src/shared/localization.ts';
import { LABELS } from '../labels.ts';
import type { Section, Stage } from './stage.ts';

/** "We're hiring" inside the block, the role under it as large as it fits. */
export function role(stage: Stage): Section {
  const { data, width, height, safe, scale } = stage;
  const block = { x: 0, y: 0, width, height: height > width * 1.5 ? height * 0.4 : height * 0.36 };
  return {
    id: 'role', duration: 84, still: 64, block,
    draw(ctx, frame) {
      const hiring = fitText(ctx, LABELS[data.locale].hiring, {
        font: GROTESK, maxWidth: safe.width, maxLines: 2, maxSize: 150 * scale, minSize: 60 * scale,
      });
      ctx.fillStyle = css(stage.onPrimary);
      drawRisingLines(ctx, hiring, safe.x, block.height - 60 * scale, (line) => progress(frame, 12 + line * 4, 22, easeOutExpo), 1);
      drawLogo(ctx, stage.logo, stage.ink, safe.x, safe.y, { width: 320 * scale, height: 100 * scale }, progress(frame, 16, 12));

      ctx.fillStyle = css(stage.ink);
      const company = fitText(ctx, data.company, { font: TEXT_BOLD, maxWidth: safe.width, maxLines: 1, maxSize: 54 * scale, minSize: 28 });
      const top = block.height + 76 * scale;
      const alpha = ctx.globalAlpha;
      ctx.globalAlpha = alpha * progress(frame, 20, 12);
      ctx.fillText(data.company, safe.x, top + company.size * 0.8);
      ctx.globalAlpha = alpha;
      const name = fitText(ctx, data.role, { font: GROTESK, maxWidth: safe.width, maxLines: 4, maxSize: 168 * scale, minSize: 72 * scale, maxHeight: safe.y + safe.height - top - company.size - 40 * scale, leading: 1 });
      const last = top + company.size + 40 * scale + name.size * (0.8 + (name.lines.length - 1));
      drawRisingLines(ctx, name, safe.x, last, (line) => progress(frame, 18 + line * 4, 24, easeOutExpo), 1);
    },
  };
}

/** Where, how and under which contract. The photo opens inside the block; without one, the company signs it. */
export function terms(stage: Stage): Section {
  const { data, width, safe, scale, photo } = stage;
  const labels = LABELS[data.locale];
  const rows: { icon: IconName; text: string }[] = [
    { icon: 'briefcase', text: labels.workModel[data.workModel] },
    { icon: 'pin', text: data.location },
    ...(data.contract ? [{ icon: 'document' as const, text: data.contract }] : []),
  ];
  const row = 170 * scale;
  const listTop = safe.y + safe.height - rows.length * row;
  const block = { x: 0, y: 0, width, height: listTop - 40 * scale };
  return {
    id: 'terms', duration: 80, still: 66, block,
    draw(ctx, frame) {
      if (photo) {
        const open = progress(frame, 10, 24, easeInOutQuart);
        // A band of the client's colour stays under the photo.
        drawCover(ctx, photo, { x: 0, y: 0, width, height: (block.height - 24 * scale) * open }, { zoom: lerp(1.12, 1.02, frame / 80) });
      }
      else {
        const name = fitText(ctx, data.company, {
          font: GROTESK, maxWidth: safe.width, maxLines: 3, maxSize: 210 * scale, minSize: 60 * scale, maxHeight: block.height - safe.y - 60 * scale, leading: 1,
        });
        ctx.fillStyle = css(stage.onPrimary);
        drawRisingLines(ctx, name, safe.x, block.height - 60 * scale, (line) => progress(frame, 12 + line * 4, 24, easeOutExpo), 1);
      }
      const alpha = ctx.globalAlpha;
      rows.forEach(({ icon, text }, index) => {
        const t = progress(frame, 16 + index * 5, 22, easeOutExpo);
        if (t <= 0) return;
        const y = listTop + index * row;
        ctx.globalAlpha = alpha * t;
        drawIcon(ctx, icon, safe.x, y + row / 2 - 40 * scale, 80 * scale, css(stage.ink));
        ctx.globalAlpha = alpha;
        ctx.fillStyle = css(stage.ink);
        const fitted = fitText(ctx, text, { font: GROTESK, maxWidth: safe.width - 124 * scale, maxLines: 2, maxSize: 92 * scale, minSize: 32, maxHeight: row * 0.8 });
        drawRisingLines(ctx, fitted, safe.x + 124 * scale, y + row / 2 + fitted.size * (0.34 + (fitted.lines.length - 1) * 0.52), () => t);
      });
    },
  };
}

/** The block becomes a band across the frame with the figures inside. */
export function salary(stage: Stage, value: NonNullable<Stage['data']['salary']>): Section {
  const { data, width, safe, scale } = stage;
  const labels = LABELS[data.locale];
  const money = (amount: number) => formatPrice(amount, data.currency, data.locale);
  const lines = value.max ? labels.range(money(value.min), money(value.max)) : money(value.min);
  const band = (value.max ? 460 : 340) * scale;
  const block = { x: 0, y: safe.y + (safe.height - band) / 2, width, height: band };
  return {
    id: 'salary', duration: 72, still: 58, block,
    draw(ctx, frame) {
      const alpha = ctx.globalAlpha;
      const figures = fitText(ctx, lines, { font: GROTESK, maxWidth: safe.width, maxLines: value.max ? 2 : 1, maxSize: 190 * scale, minSize: 60 * scale });
      const middle = block.y + band / 2;
      const last = middle + figures.size * 0.34 + ((figures.lines.length - 1) * figures.size) / 2;
      ctx.fillStyle = css(stage.onPrimary);
      drawRisingLines(ctx, figures, safe.x, last, (line) => progress(frame, 12 + line * 5, 24, easeOutExpo), 1);
      ctx.globalAlpha = alpha * progress(frame, 14, 12);
      ctx.fillStyle = css(stage.ink);
      ctx.font = GROTESK.replace('{size}', String(84 * scale));
      ctx.fillText(labels.salary, safe.x, block.y - 48 * scale);
      ctx.font = TEXT.replace('{size}', String(56 * scale));
      ctx.fillText(labels.per[value.period], safe.x, block.y + band + 88 * scale);
      ctx.globalAlpha = alpha;
    },
  };
}

/** A heading in the block and one line per item, all the same size. */
export function checklist(stage: Stage, id: string, heading: string, items: string[]): Section {
  const { width, height, safe, scale } = stage;
  const tall = height > width * 1.5;
  const block = { x: 0, y: 0, width, height: tall ? safe.y + 190 * scale : safe.y + 150 * scale };
  const duration = 48 + items.length * 18;
  return {
    id, duration, still: duration - 14, block,
    draw(ctx, frame) {
      const title = fitText(ctx, heading, { font: GROTESK, maxWidth: safe.width, maxLines: 1, maxSize: 100 * scale, minSize: 40 });
      ctx.fillStyle = css(stage.onPrimary);
      drawRisingLines(ctx, title, safe.x, block.height - 54 * scale, () => progress(frame, 12, 22, easeOutExpo));

      const top = block.height + 30 * scale;
      const row = Math.min((safe.y + safe.height - top) / items.length, 230 * scale);
      const options = { font: TEXT_BOLD, maxWidth: safe.width - 84 * scale, maxLines: 2, maxSize: Math.min(66 * scale, row * 0.36), minSize: 24 };
      const size = Math.min(...items.map((item) => fitText(ctx, item, options).size));
      const alpha = ctx.globalAlpha;
      items.forEach((item, index) => {
        const t = progress(frame, 18 + index * 6, 18);
        const y = top + index * row;
        const fitted = fitText(ctx, item, { ...options, maxSize: size });
        ctx.globalAlpha = alpha * t;
        ctx.fillStyle = css(stage.ink, 0.16);
        if (index > 0) ctx.fillRect(safe.x, y, safe.width, 2);
        const first = y + row / 2 + size * 0.34 - ((fitted.lines.length - 1) * size * 1.16) / 2;
        const shift = (1 - t) * 40 * scale;
        ctx.fillStyle = css(stage.marker);
        ctx.fillRect(safe.x, first - size * 0.62, size * 0.5 * t, size * 0.5);
        ctx.fillStyle = css(stage.ink);
        fitted.lines.forEach((line, n) => ctx.fillText(line, safe.x + 84 * scale + shift, first + n * size * 1.16));
      });
      ctx.globalAlpha = alpha;
    },
  };
}

/** The block takes the whole frame: this is the moment to act. */
export function apply(stage: Stage): Section {
  const { data, width, height, safe, scale } = stage;
  const tall = 150 * scale;
  return {
    id: 'apply', duration: 90, still: 76, block: { x: 0, y: 0, width, height },
    draw(ctx: SKRSContext2D, frame) {
      drawLogo(ctx, stage.logo, stage.ink, safe.x, safe.y, { width: 420 * scale, height: 130 * scale }, progress(frame, 18, 12));
      const note = data.applyBy ? LABELS[data.locale].applyBy(formatDay(data.applyBy, data.locale)) : '';
      const bottom = safe.y + safe.height - (note ? 90 * scale : 0);
      const call = fitText(ctx, data.callToAction, { font: GROTESK, maxWidth: safe.width, maxLines: 4, maxSize: 190 * scale, minSize: 60 * scale, maxHeight: bottom - tall - 76 * scale - safe.y - (stage.logo ? 190 * scale : 0), leading: 1 });
      ctx.fillStyle = css(stage.onPrimary);
      drawRisingLines(ctx, call, safe.x, bottom - tall - 76 * scale, (line) => progress(frame, 16 + line * 4, 24, easeOutExpo), 1);
      drawButton(ctx, {
        x: safe.x, y: bottom - tall, height: tall, maxWidth: safe.width, text: data.contact, font: TEXT_BOLD,
        fill: stage.solid, color: stage.onSolid, icon: 'arrow', t: progress(frame, 28, 22, easeOutExpo),
      });
      if (!note) return;
      const fitted = fitText(ctx, note, { font: TEXT_BOLD, maxWidth: safe.width, maxLines: 1, maxSize: 46 * scale, minSize: 24 });
      ctx.fillStyle = css(stage.onPrimary, progress(frame, 38, 14));
      ctx.fillText(note, safe.x, safe.y + safe.height - fitted.size * 0.24);
    },
  };
}
