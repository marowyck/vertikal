import type { Scene } from '../../catalog/index.ts';

export type ScenePart = Omit<Scene, 'start'>;

/**
 * Puts scenes one after the other. Each one keeps drawing for `overlap` frames under the entrance
 * of the next, so transitions never reveal an empty frame.
 */
export function sequence(parts: ScenePart[], overlap: number): Scene[] {
  let start = 0;
  return parts.map((part, index) => {
    const scene: Scene = { ...part, start, duration: part.duration + (index < parts.length - 1 ? overlap : 0) };
    start += part.duration;
    return scene;
  });
}
