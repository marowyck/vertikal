import type { Canvas, Image } from '@napi-rs/canvas';
import type { SceneInput } from '../../../src/modules/catalog/index.ts';
import { createTheme, type Layout, layoutOf, prescale, type Theme } from '../../../src/modules/rendering/kit/index.ts';
import type { PropertyData } from '../schema.ts';

export interface Stage extends Theme, Layout {
  data: PropertyData;
  cover: Canvas;
  tour: Canvas[];
  logo: Image | undefined;
}

/** Resolution first, then how much of the photo survives the crop. Ties keep the client's order. */
export function pickCover(photos: { width: number; height: number }[], frame = { width: 1080, height: 1920 }): number {
  const score = ({ width, height }: { width: number; height: number }) => {
    const target = frame.width / frame.height;
    const ratio = width / height;
    const kept = ratio > target ? target / ratio : ratio / target;
    const sharpness = Math.min(1, Math.min(width / frame.width, height / frame.height));
    return kept * 0.6 + sharpness * 0.4;
  };
  return photos.reduce((best, photo, index) => (score(photo) > score(photos[best]!) + 1e-6 ? index : best), 0);
}

export function createStage({ data, images, format }: SceneInput<PropertyData>): Stage {
  const originals = data.photos.map((_, index) => images[`photo${index}`]!);
  const coverIndex = data.coverPhotoIndex ?? pickCover(originals, format);
  const photos = originals.map((photo) => prescale(photo, format.width, format.height));
  return {
    data,
    ...createTheme(data.primaryColor),
    ...layoutOf(format),
    cover: photos[coverIndex]!,
    tour: photos.filter((_, index) => index !== coverIndex),
    logo: images.logo,
  };
}
