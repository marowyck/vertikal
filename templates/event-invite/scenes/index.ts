import type { Scene, SceneInput } from '../../../src/modules/catalog/index.ts';
import { sequence } from '../../../src/modules/rendering/kit/index.ts';
import type { EventData } from '../schema.ts';
import { closing } from './closing.ts';
import { date } from './date.ts';
import { lineup } from './lineup.ts';
import { createStage, STRIPS_IN } from './stage.ts';
import { title } from './title.ts';

const DATE = 66;
const TITLE = 92;
const CLOSING = 120;

export function buildScenes(input: SceneInput<EventData>): Scene[] {
  const stage = createStage(input);
  const names = input.data.lineup.length;
  const reading = 44 + names * 20;
  return sequence([
    { id: 'date', duration: DATE, still: 50, draw: date(stage) },
    { id: 'title', duration: TITLE, still: 76, draw: title(stage, TITLE + STRIPS_IN) },
    ...(names > 0 ? [{ id: 'lineup', duration: reading, still: reading - 4, draw: lineup(stage) }] : []),
    { id: 'closing', duration: CLOSING, still: 100, draw: closing(stage, CLOSING) },
  ], STRIPS_IN);
}
