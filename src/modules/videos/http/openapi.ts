import type { FastifySchema } from 'fastify';
import { z } from 'zod';
import { ASPECT_RATIOS, DEFAULT_RATIO, type TemplateDefinition, type TemplateRegistry } from '../../catalog/index.ts';
import { VIDEO_STATUSES } from '../domain/video.ts';

/** JSON Schema of the fields a client sends, taken from the template itself. */
export function templateFields(template: TemplateDefinition): Record<string, unknown> {
  const { $schema, ...schema } = z.toJSONSchema(template.schema, { io: 'input', target: 'openapi-3.0' }) as Record<string, unknown>;
  return schema;
}

const format = {
  type: 'string', enum: [...ASPECT_RATIOS], default: DEFAULT_RATIO,
  description: '9:16 is 1080x1920, for Reels, TikTok and Shorts. 4:5 is 1080x1350 and 1:1 is 1080x1080, for the feed.',
};

const created = {
  type: 'object',
  required: ['id', 'template', 'status', 'test', 'createdAt'],
  properties: {
    id: { type: 'string', format: 'uuid' },
    template: { type: 'string', example: 'product-offer' },
    format: { type: 'string', enum: [...ASPECT_RATIOS] },
    status: { type: 'string', enum: ['queued'] },
    test: { type: 'boolean', description: 'Made with a test key, so the video carries a watermark.' },
    createdAt: { type: 'string', format: 'date-time' },
  },
};

const failure = (description: string, code: string) => ({
  description,
  type: 'object',
  properties: {
    error: {
      type: 'object',
      properties: {
        code: { type: 'string', example: code },
        message: { type: 'string' },
        fields: {
          type: 'array',
          description: 'Only for validation errors.',
          items: { type: 'object', properties: { path: { type: 'string', example: 'data.photos.0' }, message: { type: 'string' } } },
        },
      },
    },
  },
});

const common = {
  401: failure('Missing or invalid API key', 'unauthorized'),
  429: failure('Too many requests for this key. Wait for the seconds in Retry-After', 'rate_limited'),
};

const creationErrors = {
  402: failure('Monthly limit reached. Nothing was created', 'monthly_limit_reached'),
  409: failure('The Idempotency-Key was used with a different request', 'idempotency_conflict'),
  422: failure('Invalid fields, listed one by one. Nothing was created', 'validation_failed'),
  ...common,
};

const headers = {
  type: 'object',
  properties: {
    'idempotency-key': {
      type: 'string', maxLength: 255,
      description: 'Repeat the same key to retry safely: within 24 hours the first answer is returned and no other video is made.',
    },
  },
};

const webhookUrl = {
  type: 'string', format: 'uri', description: 'Public https address that receives a signed POST when the video is ready or fails.',
};

const base = { tags: ['Videos'], security: [{ apiKey: [] }] };

/** One variant per template, each with its own fields and example. */
function bodyOf(templates: TemplateRegistry, extra: object) {
  const variants = templates.all().map((template) => ({
    type: 'object',
    title: template.name,
    required: ['template', 'data'],
    properties: { template: { type: 'string', enum: [template.id] }, data: templateFields(template), format, ...extra },
    example: { template: template.id, data: template.example },
  }));
  return variants.length === 1 ? variants[0] : { oneOf: variants };
}

export function createSchemas(templates: TemplateRegistry): FastifySchema {
  return {
    ...base,
    summary: 'Create a video',
    description: 'Checks the request, queues the video and answers at once. Follow it with GET /v1/videos/{id} or a webhook.',
    headers,
    body: bodyOf(templates, { webhookUrl }),
    response: { 202: { description: 'Queued', ...created }, ...creationErrors },
  };
}

export const batchSchemas = (): FastifySchema => ({
  ...base,
  summary: 'Create up to 100 videos',
  description: 'All or nothing: if one item is invalid or the monthly limit is too short, no video is created.',
  headers,
  body: {
    type: 'object',
    required: ['videos'],
    properties: {
      videos: {
        type: 'array', minItems: 1, maxItems: 100,
        items: {
          type: 'object', required: ['template', 'data'],
          properties: {
            template: { type: 'string' },
            data: { type: 'object', additionalProperties: true, description: 'Same fields as in POST /v1/videos.' },
            format,
            webhookUrl,
          },
        },
      },
    },
  },
  response: {
    202: { description: 'Queued, in the order sent', type: 'object', properties: { videos: { type: 'array', items: created } } },
    ...creationErrors,
  },
});

const video = {
  type: 'object',
  properties: {
    ...created.properties,
    status: { type: 'string', enum: [...VIDEO_STATUSES] },
    progress: { type: 'integer', minimum: 0, maximum: 100 },
    error: {
      type: 'object', nullable: true,
      properties: {
        code: { type: 'string', enum: ['media_blocked', 'media_unavailable', 'media_invalid', 'render_timeout', 'render_failed'] },
        message: { type: 'string' },
      },
    },
    url: { type: 'string', format: 'uri', nullable: true, description: 'Temporary link to the MP4.' },
    posterUrl: { type: 'string', format: 'uri', nullable: true, description: 'Temporary link to a JPEG cover, the size of the video.' },
    urlExpiresAt: { type: 'string', format: 'date-time', nullable: true },
    finishedAt: { type: 'string', format: 'date-time', nullable: true },
    erasedAt: { type: 'string', format: 'date-time', nullable: true, description: 'When the retention time ended and the files were removed.' },
  },
};

export const getSchemas: FastifySchema = {
  ...base,
  summary: 'Get a video',
  description: 'Status, progress, error and a temporary download link. Each call returns a fresh link.',
  params: { type: 'object', properties: { id: { type: 'string', format: 'uuid' } } },
  response: {
    200: { description: 'The video', ...video },
    404: failure('No such video for this client', 'not_found'),
    ...common,
  },
};

export const listSchemas: FastifySchema = {
  ...base,
  summary: 'List videos',
  description: 'Newest first. Send the nextCursor of a page as cursor to get the following one; it is null on the last page.',
  querystring: {
    type: 'object',
    properties: {
      status: { type: 'string', enum: [...VIDEO_STATUSES] }, template: { type: 'string' },
      limit: { type: 'integer', minimum: 1, maximum: 100, default: 20 }, cursor: { type: 'string' },
    },
  },
  response: {
    200: {
      description: 'A page of videos', type: 'object',
      properties: { videos: { type: 'array', items: video }, nextCursor: { type: 'string', nullable: true } },
    },
    422: failure('Invalid filter', 'validation_failed'),
    ...common,
  },
};

export const deleteSchemas: FastifySchema = {
  ...base,
  summary: 'Delete a video',
  description: 'Removes the files and the data you sent, for good. A video still in the queue is cancelled and does not count towards the month.',
  params: { type: 'object', properties: { id: { type: 'string', format: 'uuid' } } },
  response: {
    204: { description: 'Deleted', type: 'null' },
    404: failure('No such video for this client', 'not_found'),
    409: failure('The video is being rendered. Try again once it has finished', 'video_rendering'),
    ...common,
  },
};

export const previewSchemas = (templates: TemplateRegistry): FastifySchema => ({
  ...base,
  tags: ['Previews'],
  summary: 'Preview a video',
  description: 'Answers with one JPEG per scene, without rendering the video. Does not count towards the month and nothing is stored.',
  body: bodyOf(templates, {}),
  response: {
    200: {
      description: 'The scenes, in order', type: 'object',
      properties: {
        template: { type: 'string' }, format: { type: 'string', enum: [...ASPECT_RATIOS] }, test: { type: 'boolean' },
        durationSeconds: { type: 'number', description: 'Length the video would have.' },
        images: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              scene: { type: 'string' }, second: { type: 'number' },
              image: { type: 'string', description: 'JPEG, 540 pixels wide, as a data URL.' },
            },
          },
        },
      },
    },
    422: failure('Invalid fields, or a file that could not be used', 'validation_failed'),
    503: failure('No answer in time. Try again in a moment', 'preview_unavailable'),
    ...common,
  },
});
