import type { Box } from './image.ts';

/**
 * Part of a 1080x1920 frame that stays clear of the interface drawn by Reels, TikTok and Shorts:
 * status and tabs on top, caption and audio at the bottom, action buttons on the right.
 * Approximate union of the three apps, since none of them publishes a contract for it.
 */
export const SAFE_AREA: Box = { x: 72, y: 250, width: 840, height: 1230 };
