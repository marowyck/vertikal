import type { Scene, SceneInput } from '../../../src/modules/catalog/index.ts';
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
/** Fewer photos stay longer, so the video is always close to 15 seconds. */
const FRAMES_PER_PHOTO: Record<number, number> = { 2: 58, 3: 44, 4: 36, 5: 31 };

export function buildScenes(input: SceneInput<PropertyData>): Scene[] {
  const stage = createStage(input);
  const perPhoto = FRAMES_PER_PHOTO[stage.tour.length]!;
  const parts = [
    { id: 'opening', duration: OPENING, draw: opening(stage, OPENING + WIPE) },
    { id: 'tour', duration: perPhoto * stage.tour.length, draw: tour(stage, perPhoto) },
    { id: 'features', duration: FEATURES, draw: features(stage, FEATURES + WIPE) },
    { id: 'price', duration: PRICE, draw: price(stage, PRICE + WIPE) },
    { id: 'contact', duration: CONTACT, draw: contact(stage, CONTACT) },
  ];
  let start = 0;
  return parts.map((part, index) => {
    // Each scene keeps drawing under the entrance of the next one.
    const overlap = index < parts.length - 1 ? 24 : 0;
    const scene: Scene = { id: part.id, start, duration: part.duration + overlap, draw: part.draw };
    start += part.duration;
    return scene;
  });
}
