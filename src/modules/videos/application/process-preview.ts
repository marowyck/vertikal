import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { DEFAULT_TEMPLATES_DIR, type TemplateRegistry } from '../../catalog/index.ts';
import { type FetchMedia, MediaError } from '../../media/index.ts';
import { renderStills } from '../../rendering/index.ts';
import type { PreviewJob } from './ports.ts';
import type { PreviewOutcome } from './preview-video.ts';
import { WORK_PREFIX } from './process-video.ts';

/** Enough to judge the layout, light enough to travel inside JSON. */
const WIDTH = 540;

export interface ProcessPreviewDependencies {
  templates: TemplateRegistry;
  templatesDir?: string;
  media: FetchMedia;
  workDir: string;
  timeoutMs: number;
  log: { error(data: object, message: string): void };
}

export class ProcessPreview {
  readonly #deps: ProcessPreviewDependencies;

  constructor(deps: ProcessPreviewDependencies) {
    this.#deps = deps;
  }

  async execute({ clientId, templateId, data, ratio, watermark }: PreviewJob): Promise<PreviewOutcome> {
    const { templates, templatesDir = DEFAULT_TEMPLATES_DIR, media, workDir, timeoutMs, log } = this.#deps;
    const directory = await mkdtemp(join(workDir, WORK_PREFIX));
    try {
      // Pictures have no sound, so the music is not even downloaded.
      const { images } = await media.execute(clientId, { images: templates.find(templateId)!.media(data).images }, directory);
      const { durationSeconds, stills } = await renderStills(
        { templatesDir, templateId, data, images, watermark, ratio, directory, width: WIDTH }, { timeoutMs },
      );
      return {
        durationSeconds,
        images: await Promise.all(stills.map(async ({ scene, second, file }) => ({
          scene, second, image: `data:image/jpeg;base64,${(await readFile(file)).toString('base64')}`,
        }))),
      };
    } catch (error) {
      if (error instanceof MediaError) return { error: { code: error.code, message: error.message } };
      log.error({ templateId, err: error }, 'preview failed');
      return { error: { code: 'render_failed', message: 'The preview could not be drawn' } };
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  }
}
