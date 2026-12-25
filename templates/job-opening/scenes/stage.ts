import type { Canvas, Image, SKRSContext2D } from '@napi-rs/canvas';
import type { SceneInput } from '../../../src/modules/catalog/index.ts';
import {
  type Box, contrast, createTheme, css, easeInOutQuart, type Layout, layoutOf, lerp, mix, prescale, progress, type Rgb, type Theme, WHITE,
} from '../../../src/modules/rendering/kit/index.ts';
import type { JobData } from '../schema.ts';

export interface Stage extends Theme, Layout {
  data: JobData;
  /** Page colour: white with a hint of the client's. */
  paper: Rgb;
  /** The client's colour, or ink when it would be too faint on the page. */
  marker: Rgb;
  photo: Canvas | undefined;
  logo: Image | undefined;
}

export function createStage({ data, images, format }: SceneInput<JobData>): Stage {
  const theme = createTheme(data.primaryColor);
  const paper = mix(WHITE, theme.primary, 0.07);
  return {
    data,
    ...theme,
    ...layoutOf(format),
    paper,
    marker: contrast(theme.primary, paper) < 1.8 ? theme.ink : theme.primary,
    photo: images.photo && prescale(images.photo, format.width, format.height),
    logo: images.logo,
  };
}

/** A section of the video. Its block of colour is where the next one starts from. */
export interface Section {
  id: string;
  duration: number;
  still: number;
  block: Box;
  /** Draws over the page, once the block has its place. */
  draw(ctx: SKRSContext2D, frame: number): void;
}

export const MORPH = 20;
const LEAVE = 7;

/**
 * One block of colour travels through the whole video, changing shape for each section, while the
 * text comes and goes around it.
 */
export function drawSection(stage: Stage, section: Section, from: Box) {
  return (ctx: SKRSContext2D, frame: number) => {
    const t = progress(frame, 0, MORPH, easeInOutQuart);
    const { block } = section;
    ctx.fillStyle = css(stage.paper);
    ctx.fillRect(0, 0, stage.width, stage.height);
    ctx.fillStyle = css(stage.primary);
    ctx.fillRect(lerp(from.x, block.x, t), lerp(from.y, block.y, t), lerp(from.width, block.width, t), lerp(from.height, block.height, t));
    const leaving = section.id === 'apply' ? 1 : 1 - progress(frame, section.duration - LEAVE, LEAVE);
    if (leaving <= 0) return;
    ctx.globalAlpha = leaving;
    section.draw(ctx, frame);
  };
}
