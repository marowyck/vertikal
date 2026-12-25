import type { Image, SKRSContext2D } from '@napi-rs/canvas';
import type { ZodType } from 'zod';
import type { Currency, Locale } from '../../../shared/localization.ts';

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

/** What a client keeps about a brand, to fill in the fields that repeat in every video. */
export interface BrandDetails {
  name: string;
  logoUrl?: string | undefined;
  primaryColor?: string | undefined;
  /** What videos show at the end: a website, a profile, an address. */
  contact?: string | undefined;
  phone?: string | undefined;
  locale?: Locale | undefined;
  currency?: Currency | undefined;
  musicUrl?: string | undefined;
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
  /** Optional: fields a brand can fill in when the request leaves them out. `data` is the request, not checked yet. */
  brand?(brand: BrandDetails, data: Record<string, unknown>): Record<string, unknown>;
  /** Optional: what people call a video made with this data, to find it in a list. */
  title?(data: Data): string;
  /** Lazy, so that processes that never render do not load drawing code. */
  scenes(): Promise<TemplateScenes<Data>>;
}

export function defineTemplate<Data>(definition: TemplateDefinition<Data>): TemplateDefinition<Data> {
  return definition;
}
