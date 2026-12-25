import type { Canvas, Image, SKRSContext2D } from '@napi-rs/canvas';
import type { SceneInput } from '../../../src/modules/catalog/index.ts';
import {
  containSize, contrast, css, inspectLogo, liftUntilVisible, mix, parseHex, prescale, readableOn, type Rgb, WHITE,
} from '../../../src/modules/rendering/kit/index.ts';
import type { PropertyData } from '../schema.ts';

export const DISPLAY = '{size}px "Vertikal Display"';
export const TEXT = '{size}px "Vertikal Text"';
export const TEXT_BOLD = '{size}px "Vertikal Text Bold"';
export const font = (family: string, size: number) => family.replace('{size}', String(size));

const BLACK: Rgb = [12, 12, 13];

export interface Stage {
  data: PropertyData;
  width: number;
  height: number;
  primary: Rgb;
  onPrimary: Rgb;
  /** Near-black tinted with the client's colour. */
  ink: Rgb;
  /** The client's colour, lightened when needed to be readable over `ink`. */
  accent: Rgb;
  /** Fill of the call button: the client's colour unless it would vanish over `ink`. */
  button: Rgb;
  onButton: Rgb;
  cover: Canvas;
  tour: Canvas[];
  logo: Image | undefined;
}

/** Resolution first, then how much of the photo survives a 9:16 crop. Ties keep the client's order. */
export function pickCover(photos: { width: number; height: number }[]): number {
  const score = ({ width, height }: { width: number; height: number }) => {
    const target = 9 / 16;
    const ratio = width / height;
    const kept = ratio > target ? target / ratio : ratio / target;
    const sharpness = Math.min(1, Math.min(width / 1080, height / 1920));
    return kept * 0.6 + sharpness * 0.4;
  };
  return photos.reduce((best, photo, index) => (score(photo) > score(photos[best]!) + 1e-6 ? index : best), 0);
}

export function createStage({ data, images, format }: SceneInput<PropertyData>): Stage {
  const originals = data.photos.map((_, index) => images[`photo${index}`]!);
  const coverIndex = data.coverPhotoIndex ?? pickCover(originals);
  const photos = originals.map((photo) => prescale(photo, format.width, format.height));
  const primary = parseHex(data.primaryColor);
  const ink = mix(BLACK, primary, 0.07);
  const accent = liftUntilVisible(primary, ink);
  const button = contrast(primary, ink) < 1.8 ? accent : primary;
  return {
    data,
    width: format.width,
    height: format.height,
    primary,
    onPrimary: readableOn(primary, BLACK),
    ink,
    accent,
    button,
    onButton: readableOn(button, BLACK),
    cover: photos[coverIndex]!,
    tour: photos.filter((_, index) => index !== coverIndex),
    logo: images.logo,
  };
}

/** Darkens towards the bottom so that white text stays readable over any photo. */
export function shade(ctx: SKRSContext2D, stage: Stage, from: number, strength: number): void {
  const gradient = ctx.createLinearGradient(0, from, 0, stage.height);
  gradient.addColorStop(0, css(stage.ink, 0));
  gradient.addColorStop(0.45, css(stage.ink, 0.72 * strength));
  gradient.addColorStop(1, css(stage.ink, 0.94 * strength));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, from, stage.width, stage.height - from);
}

export function drawLogo(
  ctx: SKRSContext2D, stage: Stage, x: number, y: number, max: { width: number; height: number }, alpha: number,
): number {
  if (!stage.logo || alpha <= 0) return 0;
  const { transparent, brightness } = inspectLogo(stage.logo);
  const size = containSize(stage.logo, max.width, max.height);
  const padding = transparent ? 26 : 0;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(x, y, size.width + padding * 2, size.height + padding * 2, 14);
  if (transparent) {
    ctx.fillStyle = css(brightness > 0.45 ? stage.ink : WHITE);
    ctx.fill();
  }
  ctx.clip();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(stage.logo, x + padding, y + padding, size.width, size.height);
  ctx.restore();
  return size.height + padding * 2;
}
