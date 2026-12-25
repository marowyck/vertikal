import { type Canvas, createCanvas } from '@napi-rs/canvas';
import type { VideoFormat } from '../../catalog/index.ts';

/** Drawn over every frame of videos made with a test key. */
export function createWatermark({ width, height }: VideoFormat): Canvas {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.translate(width / 2, height / 2);
  ctx.rotate(-Math.PI / 7);
  ctx.font = `${Math.round(width * 0.062)}px "Vertikal Display"`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  for (let row = -4; row <= 4; row++) {
    for (let column = -1; column <= 1; column++) {
      const x = (column + (row % 2 ? 0.5 : 0)) * width * 0.72;
      const y = row * height * 0.15;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.strokeText('VERTIKAL TEST', x, y);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.fillText('VERTIKAL TEST', x, y);
    }
  }
  return canvas;
}
