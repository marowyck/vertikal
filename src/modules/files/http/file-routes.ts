import type { FastifyInstance, FastifySchema, preHandlerAsyncHookHandler } from 'fastify';
import { z } from 'zod';
import { AppError } from '../../../shared/errors.ts';
import { parseInput } from '../../../shared/validation.ts';
import { failures } from '../../../shared/openapi.ts';
import type { FileLibrary } from '../application/file-library.ts';

const nameQuery = z.strictObject({
  // Shown to people and suggested when downloading: no paths, quotes or control characters.
  name: z.string().trim().min(1).max(120).regex(/^[^\u0000-\u001f\u007f"\\/<>|:*?]+$/, 'Must be a plain file name'),
});
const listQuery = z.strictObject({
  kind: z.enum(['image', 'audio']).optional(), limit: z.coerce.number().int().min(1).max(100).default(50), cursor: z.string().max(200).optional(),
});

const file = {
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid' },
    reference: { type: 'string', example: 'vertikal:file/5f0c1c0e-7a43-4a55-9d0f-0f6f4a3c9a11', description: 'Put it in any field that takes the address of a photo, logo or music.' },
    name: { type: 'string' }, kind: { type: 'string', enum: ['image', 'audio'] }, contentType: { type: 'string' }, bytes: { type: 'integer' },
    width: { type: 'integer', nullable: true }, height: { type: 'integer', nullable: true },
    url: { type: 'string', format: 'uri', description: 'Temporary link to the file.' },
    thumbnailUrl: { type: 'string', format: 'uri', nullable: true, description: 'Null until it is drawn, a moment after the upload.' },
    createdAt: { type: 'string', format: 'date-time' },
  },
};
const base: FastifySchema = { tags: ['Files'], security: [{ apiKey: [] }] };

const schemas = {
  upload: {
    ...base, summary: 'Upload a file',
    description: 'Send the bytes as the body: JPEG, PNG or WebP images, and MP3, M4A, WAV or OGG audio. The content decides the type.',
    querystring: { type: 'object', required: ['name'], properties: { name: { type: 'string', maxLength: 120, example: 'burger.jpg' } } },
    consumes: ['application/octet-stream'],
    body: { type: 'string', format: 'binary' },
    response: { 201: { description: 'Stored', ...file }, ...failures({ 413: ['The file is too large', 'invalid_request'], 422: ['Not an accepted file', 'media_invalid'], 507: ['No space left for your files', 'storage_full'] }) },
  },
  list: {
    ...base, summary: 'List files', description: 'Newest first, in pages, with the space used.',
    querystring: {
      type: 'object',
      properties: { kind: { type: 'string', enum: ['image', 'audio'] }, limit: { type: 'integer', minimum: 1, maximum: 100, default: 50 }, cursor: { type: 'string' } },
    },
    response: {
      200: {
        description: 'A page of files', type: 'object',
        properties: { files: { type: 'array', items: file }, nextCursor: { type: 'string', nullable: true }, usedBytes: { type: 'integer' }, maxBytes: { type: 'integer' } },
      },
      ...failures({}),
    },
  },
  get: {
    ...base, summary: 'Get a file', params: { type: 'object', properties: { id: { type: 'string', format: 'uuid' } } },
    response: { 200: { description: 'The file, with fresh links', ...file }, ...failures({ 404: ['No such file for this client', 'not_found'] }) },
  },
  delete: {
    ...base, summary: 'Delete a file', description: 'Videos that are already made keep working.',
    params: { type: 'object', properties: { id: { type: 'string', format: 'uuid' } } },
    response: {
      204: { description: 'Deleted', type: 'null' },
      ...failures({ 404: ['No such file for this client', 'not_found'], 409: ['A video being made, or a brand, needs it', 'file_in_use'] }),
    },
  },
} satisfies Record<string, FastifySchema>;

export interface FileRoutesOptions {
  library: FileLibrary;
  maxBytes: number;
  authenticate: preHandlerAsyncHookHandler;
}

export async function fileRoutes(app: FastifyInstance, { library, maxBytes, authenticate }: FileRoutesOptions): Promise<void> {
  // Before the body is read: strangers do not get to upload megabytes.
  app.addHook('onRequest', authenticate);
  app.addContentTypeParser(/^(image|audio)\/|^application\/octet-stream/, { parseAs: 'buffer', bodyLimit: maxBytes }, (_request, body, done) => done(null, body));

  app.post('/v1/files', { schema: schemas.upload, bodyLimit: maxBytes }, async (request, reply) => {
    const { name } = parseInput(nameQuery, request.query);
    if (!Buffer.isBuffer(request.body) || request.body.length === 0) {
      throw new AppError('media_invalid', 'Send the bytes of the file as the body, with Content-Type application/octet-stream');
    }
    return reply.code(201).send(await library.upload(request.caller.clientId, name, request.body));
  });

  app.get('/v1/files', { schema: schemas.list }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    return library.list(request.caller.clientId, parseInput(listQuery, request.query));
  });

  type ById = { Params: { id: string } };
  const idOf = (params: { id: string }) => {
    const id = z.uuid().safeParse(params.id);
    if (!id.success) throw new AppError('not_found', 'File not found');
    return id.data;
  };
  app.get<ById>('/v1/files/:id', { schema: schemas.get }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    return library.get(request.caller.clientId, idOf(request.params));
  });

  app.delete<ById>('/v1/files/:id', { schema: schemas.delete }, async (request, reply) => {
    await library.delete(request.caller.clientId, idOf(request.params));
    return reply.code(204).send();
  });
}
