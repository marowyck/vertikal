import type { Canvas, Image, SKRSContext2D } from '@napi-rs/canvas';
import type { SceneInput } from '../../../src/modules/catalog/index.ts';
import {
  createTheme, css, font, type Layout, layoutOf, prescale, type Theme, WIDE,
} from '../../../src/modules/rendering/kit/index.ts';
import type { OfferData } from '../schema.ts';

export interface Stage extends Theme, Layout {
  data: OfferData;
  photos: Canvas[];
  logo: Image | undefined;
  /** Whole percentage, or 0 when there is nothing worth announcing. */
  discount: number;
  /** Height of the diagonal cut that every scene of this template shares. */
  slant: number;
}

export function createStage({ data, images, format }: SceneInput<OfferData>): Stage {
  return {
    data,
    ...createTheme(data.primaryColor),
    ...layoutOf(format),
    photos: data.photos.map((_, index) => prescale(images[`photo${index}`]!, format.width, format.height)),
    logo: images.logo,
    discount: data.originalPrice ? Math.floor((1 - data.price / data.originalPrice) * 100) : 0,
    slant: format.width * 0.1,
  };
}

/** Keeps what is below a diagonal that crosses the frame at `y`, rising to the right. */
export function clipBelow(ctx: SKRSContext2D, stage: Stage, y: number, slant = stage.slant): void {
  ctx.beginPath();
  ctx.moveTo(0, y + slant / 2);
  ctx.lineTo(stage.width, y - slant / 2);
  ctx.lineTo(stage.width, stage.height * 2);
  ctx.lineTo(0, stage.height * 2);
  ctx.closePath();
  ctx.clip();
}

/** Entrance shared by the scenes: the new one comes up behind the diagonal. */
export function riseIn(ctx: SKRSContext2D, stage: Stage, enter: number): void {
  if (enter < 1) clipBelow(ctx, stage, (stage.height + stage.slant) * (1 - enter) - stage.slant * enter);
}

/** The discount as a round sticker that lands with a small overshoot. */
export function drawSticker(ctx: SKRSContext2D, stage: Stage, x: number, y: number, radius: number, t: number): void {
  if (stage.discount < 1 || t <= 0) return;
  const landing = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.14 - (1 - t) * 0.9);
  ctx.scale(landing, landing);
  ctx.beginPath();
  // A soft wavy edge, like a die-cut sticker.
  for (let step = 0; step <= 160; step++) {
    const angle = (step / 160) * Math.PI * 2;
    const r = radius * (1 + 0.035 * Math.cos(angle * 16));
    ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  ctx.fillStyle = css(stage.ink);
  ctx.fill();
  ctx.fillStyle = css(stage.accent);
  ctx.textAlign = 'center';
  const label = `-${stage.discount}%`;
  ctx.font = font(WIDE, 100);
  const size = Math.min(radius * 0.72, (radius * 1.62 * 100) / ctx.measureText(label).width);
  ctx.font = font(WIDE, size);
  ctx.fillText(label, 0, size * 0.36);
  ctx.restore();
}
