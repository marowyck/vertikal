import type { Scene, SceneInput } from '../../../src/modules/catalog/index.ts';
import { sequence } from '../../../src/modules/rendering/kit/index.ts';
import type { StoryData } from '../schema.ts';
import { closing, slide } from './slides.ts';
import { createStage, readingFrames, TURN } from './stage.ts';

const CLOSING = 90;

export function buildScenes(input: SceneInput<StoryData>): Scene[] {
  const stage = createStage(input);
  const { slides, callToAction } = input.data;
  return sequence([
    ...slides.map(({ title, text = '' }, index) => {
      const duration = readingFrames(title + text);
      return { id: `slide-${index + 1}`, duration, still: duration - 8, draw: slide(stage, index, duration) };
    }),
    ...(callToAction ? [{ id: 'closing', duration: CLOSING, still: 76, draw: closing(stage, CLOSING, callToAction) }] : []),
  ], TURN);
}
