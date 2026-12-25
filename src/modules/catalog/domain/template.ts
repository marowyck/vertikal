import type { Image, SKRSContext2D } from '@napi-rs/canvas';
import type { ZodType } from 'zod';

export interface VideoFormat {
  width: number;
  height: number;
  fps: number;
}

/** Remote files a template needs, declared as data so the worker can fetch them generically. */
export interface MediaManifest {
  images: Record<string, string>;
  audio?: string;
}

export interface Scene {
  id: string;
  /** First absolute frame in which the scene is drawn. */
  start: number;
  duration: number;
  /** Frame that shows the scene at its best, for previews and covers. By default, one near its end. */
  still?: number;
  /**
   * Must be a pure function of `frame` (local to the scene, 0-based).
   * No clocks and no randomness: the same input has to give the same pixels.
   */
  draw(ctx: SKRSContext2D, frame: number): void;
}

export interface SceneInput<Data> {
  data: Data;
  images: Record<string, Image>;
  format: VideoFormat;
}

export interface TemplateScenes<Data> {
  /** Scenes in paint order. A later scene may overlap the previous one to transition over it. */
  buildScenes(input: SceneInput<Data>): Scene[];
}

/** Texts of a template in one language, by field path (`agent.name`, `slides.title`). */
export interface TemplateTexts {
  name: string;
  description: string;
  fields: Record<string, { label: string; note?: string; options?: Record<string, string> }>;
}

export interface TemplateDefinition<Data = unknown> {
  id: string;
  name: string;
  description: string;
  /** The default format. The others in FORMATS are drawn by the same scenes. */
  format: VideoFormat;
  schema: ZodType<Data>;
  example: unknown;
  /** Optional, by language tag: the fields that replace those of `example` in the playground. */
  examples?: Record<string, Partial<Data>>;
  /** Optional, by language tag. The playground falls back to the schema, in English. */
  translations?: Record<string, TemplateTexts>;
  media(data: Data): MediaManifest;
  /** Lazy, so that processes that never render do not load drawing code. */
  scenes(): Promise<TemplateScenes<Data>>;
}

export function defineTemplate<Data>(definition: TemplateDefinition<Data>): TemplateDefinition<Data> {
  return definition;
}
