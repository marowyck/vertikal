import type { Canvas, Image, SKRSContext2D } from '@napi-rs/canvas';
import type { SceneInput } from '../../../src/modules/catalog/index.ts';
import {
  createTheme, easeInOutQuart, type Layout, layoutOf, luminance, mix, prescale, progress, type Rgb, type Theme, WHITE,
} from '../../../src/modules/rendering/kit/index.ts';
import type { EventData } from '../schema.ts';

export interface Stage extends Theme, Layout {
  data: EventData;
  /** Two-colour prints of the client's photos. */
  prints: Canvas[];
  logo: Image | undefined;
}

/** Prints a photo in two inks, as posters do: the dark one in the shadows, the client's colour in the light. */
function duotone(photo: Canvas, dark: Rgb, light: Rgb): Canvas {
  const ctx = photo.getContext('2d');
  const image = ctx.getImageData(0, 0, photo.width, photo.height);
  const { data } = image;
  const highlight = mix(light, WHITE, 0.55);
  const ramp = Array.from({ length: 256 }, (_, level) => {
    // Perceived lightness with extra contrast, so that dull photos still print well.
    const t = Math.min(1, Math.max(0, (level / 255 - 0.06) * 1.25));
    return t < 0.72 ? mix(dark, light, t / 0.72) : mix(light, highlight, (t - 0.72) / 0.28);
  });
  for (let i = 0; i < data.length; i += 4) {
    const level = Math.round(0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!);
    const [r, g, b] = ramp[level]!;
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
  ctx.putImageData(image, 0, 0);
  return photo;
}

export function createStage({ data, images, format }: SceneInput<EventData>): Stage {
  const theme = createTheme(data.primaryColor);
  const light = luminance(theme.primary) < 0.08 ? theme.accent : theme.primary;
  return {
    data,
    ...theme,
    ...layoutOf(format),
    prints: data.photos.map((_, index) => duotone(prescale(images[`photo${index}`]!, format.width, format.height), theme.ink, light)),
    logo: images.logo,
  };
}

/** Poster letters are always capitals. */
export const capitals = (value: string) => value.toUpperCase();

const STRIPS = 7;
export const STRIPS_IN = 22;

/** Entrance shared by the scenes: strips slide in from alternate sides, like a poster pasted in pieces. */
export function pasteIn(ctx: SKRSContext2D, stage: Stage, frame: number): void {
  if (frame >= STRIPS_IN) return;
  const tall = stage.height / STRIPS;
  ctx.beginPath();
  for (let strip = 0; strip < STRIPS; strip++) {
    const t = progress(frame, strip * 1.2, STRIPS_IN - STRIPS * 1.2, easeInOutQuart);
    if (t <= 0) continue;
    // One pixel of overlap hides the seams.
    ctx.rect(strip % 2 ? stage.width * (1 - t) : 0, strip * tall - 1, stage.width * t, tall + 2);
  }
  ctx.clip();
}
