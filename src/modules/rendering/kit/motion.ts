export const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
export const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));
export const easeInOutQuart = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);

/** Eased 0..1 progress of an animation that starts at `start` and lasts `duration` frames. */
export function progress(frame: number, start: number, duration: number, ease = easeOutCubic): number {
  return ease(clamp((frame - start) / duration));
}
