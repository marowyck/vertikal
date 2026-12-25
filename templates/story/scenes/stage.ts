import type { Canvas, Image, SKRSContext2D } from '@napi-rs/canvas';
import type { SceneInput } from '../../../src/modules/catalog/index.ts';
import {
  clamp, createTheme, css, drawLogo, easeInOutQuart, fitText, type Layout, layoutOf, lerp, prescale, progress, type Rgb, TEXT_BOLD, type Theme,
} from '../../../src/modules/rendering/kit/index.ts';
import type { StoryData } from '../schema.ts';

export interface Stage extends Theme, Layout {
  data: StoryData;
  photos: (Canvas | undefined)[];
  logo: Image | undefined;
  /** Slides plus the closing one, if any. */
  pages: number;
}

export const TURN = 20;

export function createStage({ data, images, format }: SceneInput<StoryData>): Stage {
  return {
    data,
    ...createTheme(data.primaryColor),
    ...layoutOf(format),
    photos: data.slides.map((_, index) => {
      const photo = images[`photo${index}`];
      return photo && prescale(photo, format.width, format.height);
    }),
    logo: images.logo,
    pages: data.slides.length + (data.callToAction ? 1 : 0),
  };
}

/** Frames to read a text at a calm pace, about 15 characters a second, within limits. */
export const readingFrames = (text: string) => Math.round(clamp(38 + text.length * 2, 72, 210));

/** Entrance shared by the slides: the new page slides over the last one, which sinks back a little. */
export function turnPage(ctx: SKRSContext2D, stage: Stage, frame: number, leaveAt: number, isFirst = false): void {
  const { width, height } = stage;
  // The first frame often becomes the thumbnail, so the first page is already there.
  const enter = isFirst ? 1 : progress(frame, 0, TURN, easeInOutQuart);
  const leave = progress(frame, leaveAt, TURN, easeInOutQuart);
  if (enter < 1) ctx.translate(width * (1 - enter), 0);
  if (leave > 0) ctx.translate(-width * 0.24 * leave, 0);
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();
}

/** Position in the story and who is telling it, on top of every slide. */
export function drawHeader(ctx: SKRSContext2D, stage: Stage, page: number, elapsed: number, color: Rgb): void {
  const { data, safe, scale, pages } = stage;
  const gap = 10 * scale;
  const bar = (safe.width - gap * (pages - 1)) / pages;
  for (let index = 0; index < pages; index++) {
    const x = safe.x + index * (bar + gap);
    ctx.fillStyle = css(color, 0.3);
    ctx.fillRect(x, safe.y, bar, 8 * scale);
    const filled = index < page ? 1 : index === page ? clamp(elapsed) : 0;
    ctx.fillStyle = css(color);
    ctx.fillRect(x, safe.y, bar * filled, 8 * scale);
  }
  const top = safe.y + 40 * scale;
  if (stage.logo) {
    drawLogo(ctx, stage.logo, stage.ink, safe.x, top, { width: 260 * scale, height: 76 * scale }, 1);
    return;
  }
  if (!data.author) return;
  const author = fitText(ctx, data.author, { font: TEXT_BOLD, maxWidth: safe.width, maxLines: 1, maxSize: 42 * scale, minSize: 24 });
  ctx.fillStyle = css(color);
  ctx.fillText(data.author, safe.x, top + author.size);
}

export const drift = (frame: number, duration: number, even: boolean) =>
  even ? { zoom: lerp(1.03, 1.13, frame / duration), panX: -0.1 } : { zoom: lerp(1.13, 1.03, frame / duration), panX: 0.1 };
