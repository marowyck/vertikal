import type { Scene, SceneInput } from '../../../src/modules/catalog/index.ts';
import { sequence } from '../../../src/modules/rendering/kit/index.ts';
import { LABELS } from '../labels.ts';
import type { JobData } from '../schema.ts';
import { apply, checklist, role, salary, terms } from './sections.ts';
import { createStage, drawSection } from './stage.ts';

export function buildScenes(input: SceneInput<JobData>): Scene[] {
  const stage = createStage(input);
  const { data } = input;
  const labels = LABELS[data.locale];
  const sections = [
    role(stage),
    terms(stage),
    ...(data.salary ? [salary(stage, data.salary)] : []),
    ...(data.requirements.length > 0 ? [checklist(stage, 'requirements', labels.requirements, data.requirements)] : []),
    ...(data.benefits.length > 0 ? [checklist(stage, 'benefits', labels.benefits, data.benefits)] : []),
    apply(stage),
  ];
  // The first block comes in from the left.
  const entrance = { x: 0, y: 0, width: input.format.width * 0.4, height: sections[0]!.block.height };
  return sequence(sections.map((section, index) => ({
    id: section.id, duration: section.duration, still: section.still, draw: drawSection(stage, section, sections[index - 1]?.block ?? entrance),
  })), 0);
}
