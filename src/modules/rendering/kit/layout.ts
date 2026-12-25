import type { VideoFormat } from '../../catalog/index.ts';
import type { Box } from './image.ts';

export interface Layout {
  width: number;
  height: number;
  /** Where text and logos may go. */
  safe: Box;
  /** Multiplies sizes designed for 9:16, so that shorter frames keep their proportions. */
  scale: number;
}

/**
 * In 9:16 the safe area stays clear of the interface drawn by Reels, TikTok and Shorts: status and
 * tabs on top, caption and audio at the bottom, action buttons on the right. It is an approximate
 * union of the three apps, since none of them publishes a contract for it. Feed formats have no
 * interface over the video, only a margin.
 */
export function layoutOf({ width, height }: VideoFormat): Layout {
  const ratio = height / width;
  if (ratio > 1.5) return { width, height, safe: { x: 72, y: 250, width: 840, height: 1230 }, scale: 1 };
  if (ratio > 1.1) return { width, height, safe: { x: 72, y: 80, width: 936, height: 1190 }, scale: 0.88 };
  return { width, height, safe: { x: 64, y: 64, width: 952, height: 952 }, scale: 0.75 };
}
