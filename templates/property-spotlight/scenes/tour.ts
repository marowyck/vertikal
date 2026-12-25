import type { SKRSContext2D } from '@napi-rs/canvas';
import { css, drawCover, easeInOutQuart, type Framing, lerp, progress } from '../../../src/modules/rendering/kit/index.ts';
import type { Stage } from './stage.ts';

export const WIPE = 20;
const EDGE = 26;

const MOVES: ((t: number) => Framing)[] = [
  (t) => ({ zoom: lerp(1.03, 1.13, t), panX: lerp(-0.12, 0.12, t) }),
  (t) => ({ zoom: lerp(1.14, 1.03, t), panX: lerp(0.18, 0, t) }),
  (t) => ({ zoom: 1.08, panX: lerp(0.3, -0.3, t) }),
];

/** Photos slide over one another like panels, each led by a bar in the client's colour. */
export function tour(stage: Stage, framesPerPhoto: number) {
  const { width, height, tour: photos } = stage;
  const paint = (ctx: SKRSContext2D, index: number, frame: number, shift: number) => {
    const t = (frame - index * framesPerPhoto) / (framesPerPhoto + WIPE);
    ctx.save();
    ctx.translate(shift, 0);
    drawCover(ctx, photos[index]!, { x: 0, y: 0, width, height }, MOVES[index % MOVES.length]!(t));
    ctx.restore();
  };
  return (ctx: SKRSContext2D, frame: number) => {
    const index = Math.min(photos.length - 1, Math.floor(frame / framesPerPhoto));
    const local = frame - index * framesPerPhoto;
    const enter = progress(local, 0, WIPE, easeInOutQuart);
    const direction = index % 2 === 0 ? 1 : -1;
    if (enter < 1 && index > 0) paint(ctx, index - 1, frame, -direction * enter * width * 0.3);
    if (enter >= 1) {
      paint(ctx, index, frame, 0);
      return;
    }
    const offset = direction * (1 - enter) * (width + EDGE);
    ctx.save();
    ctx.beginPath();
    ctx.rect(offset, 0, width, height);
    ctx.clip();
    paint(ctx, index, frame, offset * 0.6);
    ctx.restore();
    ctx.fillStyle = css(stage.primary);
    ctx.fillRect(direction > 0 ? offset - EDGE : offset + width, 0, EDGE, height);
  };
}
