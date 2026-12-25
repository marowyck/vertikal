import type { Scene, SceneInput } from '../../../src/modules/catalog/index.ts';
import { sequence } from '../../../src/modules/rendering/kit/index.ts';
import type { OfferData } from '../schema.ts';
import { benefits } from './benefits.ts';
import { closing } from './closing.ts';
import { price } from './price.ts';
import { product } from './product.ts';
import { createStage } from './stage.ts';

const PRODUCT = 84;
const PRICE = 84;
const CLOSING = 92;
const OVERLAP = 22;

export function buildScenes(input: SceneInput<OfferData>): Scene[] {
  const stage = createStage(input);
  const beats = Math.max(input.data.benefits.length, stage.photos.length - 1);
  const beat = input.data.benefits.length > 0 ? 50 : 32;
  return sequence([
    { id: 'product', duration: PRODUCT, still: 64, draw: product(stage, PRODUCT + OVERLAP) },
    ...(beats > 0 ? [{ id: 'benefits', duration: beats * beat, still: 42, draw: benefits(stage, beat, beats) }] : []),
    { id: 'price', duration: PRICE, still: 70, draw: price(stage, PRICE + OVERLAP) },
    { id: 'closing', duration: CLOSING, still: 80, draw: closing(stage, CLOSING) },
  ], OVERLAP);
}
