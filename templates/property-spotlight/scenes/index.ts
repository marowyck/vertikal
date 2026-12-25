import type { Scene, SceneInput } from '../../../src/modules/catalog/index.ts';
import { sequence } from '../../../src/modules/rendering/kit/index.ts';
import type { PropertyData } from '../schema.ts';
import { contact } from './contact.ts';
import { features } from './features.ts';
import { opening } from './opening.ts';
import { price } from './price.ts';
import { createStage } from './stage.ts';
import { tour, WIPE } from './tour.ts';

const OPENING = 84;
const FEATURES = 92;
const PRICE = 68;
const CONTACT = 88;
const OVERLAP = 24;
/** Fewer photos stay longer, so the video is always close to 15 seconds. */
const FRAMES_PER_PHOTO: Record<number, number> = { 2: 58, 3: 44, 4: 36, 5: 31 };

export function buildScenes(input: SceneInput<PropertyData>): Scene[] {
  const stage = createStage(input);
  const perPhoto = FRAMES_PER_PHOTO[stage.tour.length]!;
  return sequence([
    { id: 'opening', duration: OPENING, still: 66, draw: opening(stage, OPENING + WIPE) },
    { id: 'tour', duration: perPhoto * stage.tour.length, still: WIPE - 1 + Math.round(perPhoto / 2), draw: tour(stage, perPhoto) },
    { id: 'features', duration: FEATURES, still: 76, draw: features(stage, FEATURES + WIPE) },
    { id: 'price', duration: PRICE, still: 62, draw: price(stage, PRICE + WIPE) },
    { id: 'contact', duration: CONTACT, still: 80, draw: contact(stage, CONTACT) },
  ], OVERLAP);
}
