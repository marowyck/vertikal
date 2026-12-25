import type { FastifySchema } from 'fastify';
import { z } from 'zod';
import type { TemplateDefinition, TemplateRegistry } from '../../catalog/index.ts';
import { VIDEO_STATUSES } from '../domain/video.ts';

/** JSON Schema of the fields a client sends, taken from the template itself. */
export function templateFields(template: TemplateDefinition): Record<string, unknown> {
  const { $schema, ...schema } = z.toJSONSchema(template.schema, { io: 'input', target: 'openapi-3.0' }) as Record<string, unknown>;
  return schema;
}

const created = {
  type: 'object',
  required: ['id', 'template', 'status', 'test', 'createdAt'],
  properties: {
    id: { type: 'string', format: 'uuid' },
    template: { type: 'string', example: 'property-spotlight' },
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

export function createSchemas(templates: TemplateRegistry): FastifySchema {
  const variants = templates.all().map((template) => ({
    type: 'object',
    title: template.name,
    required: ['template', 'data'],
    properties: { template: { type: 'string', enum: [template.id] }, data: templateFields(template), webhookUrl },
    example: { template: template.id, data: template.example },
  }));
  return {
    ...base,
    summary: 'Create a video',
    description: 'Checks the request, queues the video and answers at once. Follow it with GET /v1/videos/{id} or a webhook.',
    headers,
    body: variants.length === 1 ? variants[0] : { oneOf: variants },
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

export const getSchemas: FastifySchema = {
  ...base,
  summary: 'Get a video',
  description: 'Status, progress, error and a temporary download link. Each call returns a fresh link.',
  params: { type: 'object', properties: { id: { type: 'string', format: 'uuid' } } },
  response: {
    200: {
      description: 'The video',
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
        url: { type: 'string', format: 'uri', nullable: true },
        urlExpiresAt: { type: 'string', format: 'date-time', nullable: true },
        finishedAt: { type: 'string', format: 'date-time', nullable: true },
      },
    },
    404: failure('No such video for this client', 'not_found'),
    ...common,
  },
};
