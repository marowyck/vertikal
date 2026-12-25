import { type Canvas, createCanvas, type Image, type SKRSContext2D } from '@napi-rs/canvas';
import { luminance } from './color.ts';

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Framing {
  /** 1 fills the box exactly; larger values zoom in. */
  zoom?: number;
  /** -1..1, position inside the part of the image that overflows the box. */
  panX?: number;
  panY?: number;
}

/** Fills the box without distortion, cropping what overflows. */
export function drawCover(ctx: SKRSContext2D, source: Image | Canvas, box: Box, framing: Framing = {}): void {
  const { zoom = 1, panX = 0, panY = 0 } = framing;
  const scale = Math.max(box.width / source.width, box.height / source.height) * zoom;
  const width = source.width * scale;
  const height = source.height * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.x, box.y, box.width, box.height);
  ctx.clip();
  ctx.drawImage(
    source,
    box.x + (box.width - width) / 2 - (panX * (width - box.width)) / 2,
    box.y + (box.height - height) / 2 - (panY * (height - box.height)) / 2,
    width,
    height,
  );
  ctx.restore();
}

/** Downscales once, up front, so each frame only resamples a bitmap near its final size. */
export function prescale(source: Image, width: number, height: number, overscan = 1.15): Canvas {
  const scale = Math.max((width * overscan) / source.width, (height * overscan) / source.height);
  const targetHeight = Math.round(source.height * scale);
  const targetWidth = Math.round(source.width * scale);
  // A panorama only needs enough spare width to pan over.
  const canvas = createCanvas(
    Math.min(targetWidth, Math.round(width * overscan * 1.5)),
    Math.min(targetHeight, Math.round(height * overscan * 1.5)),
  );
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, (canvas.width - targetWidth) / 2, (canvas.height - targetHeight) / 2, targetWidth, targetHeight);
  return canvas;
}

/** Scales a logo to fit the box, keeping its proportions. */
export function containSize(source: { width: number; height: number }, maxWidth: number, maxHeight: number) {
  const scale = Math.min(maxWidth / source.width, maxHeight / source.height);
  return { width: source.width * scale, height: source.height * scale };
}

/** Tells whether a logo has transparency and how bright its visible part is, to choose its backdrop. */
export function inspectLogo(source: Image): { transparent: boolean; brightness: number } {
  const canvas = createCanvas(64, 64);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(source, 0, 0, 64, 64);
  const { data } = ctx.getImageData(0, 0, 64, 64);
  let weight = 0;
  let sum = 0;
  let clear = 0;
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3]! / 255;
    if (alpha < 0.1) clear++;
    weight += alpha;
    sum += alpha * luminance([data[i]!, data[i + 1]!, data[i + 2]!]);
  }
  return { transparent: clear > 64 * 64 * 0.02, brightness: weight ? sum / weight : 1 };
}
