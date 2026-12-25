import type { Scene } from '../../catalog/index.ts';

export class Timeline {
  readonly scenes: readonly Scene[];
  readonly totalFrames: number;

  constructor(scenes: Scene[]) {
    if (scenes.length === 0) throw new Error('A template needs at least one scene');
    this.scenes = scenes;
    this.totalFrames = Math.max(...scenes.map((scene) => scene.start + scene.duration));
  }

  /** Scenes visible at an absolute frame, in paint order. */
  at(frame: number): { scene: Scene; localFrame: number }[] {
    return this.scenes
      .filter((scene) => frame >= scene.start && frame < scene.start + scene.duration)
      .map((scene) => ({ scene, localFrame: frame - scene.start }));
  }
}
