import type { FastifyInstance, FastifySchema, preHandlerAsyncHookHandler } from 'fastify';
import { z } from 'zod';
import { AppError } from '../../../shared/errors.ts';
import { failures } from '../../../shared/openapi.ts';
import { parseInput } from '../../../shared/validation.ts';
import type { BrandBook } from '../application/brand-book.ts';
import { type Brand, brandDetails, MAX_BRANDS } from '../domain/brand.ts';

const body = brandDetails.extend({ isDefault: z.boolean().optional() });

const { properties } = (({ $schema, ...schema }) => schema)(z.toJSONSchema(brandDetails, { io: 'input', target: 'openapi-3.0' }) as Record<string, object>);
const input = {
  type: 'object', required: ['name'],
  properties: { ...properties, isDefault: { type: 'boolean', description: 'Used when a request says "brand": "default". The first brand always is.' } },
  example: { name: 'Brasa', primaryColor: '#F2A413', contact: 'brasa.example', locale: 'en', currency: 'USD' },
};
const brand = { type: 'object', properties: { id: { type: 'string', format: 'uuid' }, ...input.properties } };
const base: FastifySchema = { tags: ['Brands'], security: [{ apiKey: [] }] };
const params = { type: 'object', properties: { id: { type: 'string', format: 'uuid' } } };
const missing = ['No such brand for this client', 'not_found'] as [string, string];
const invalid = ['Invalid fields, listed one by one', 'validation_failed'] as [string, string];

const view = ({ id, isDefault, details }: Brand) => ({ id, isDefault, ...details });

const idOf = (value: string) => {
  const id = z.uuid().safeParse(value);
  if (!id.success) throw new AppError('not_found', 'Brand not found');
  return id.data;
};

export async function brandRoutes(app: FastifyInstance, { brands, authenticate }: { brands: BrandBook; authenticate: preHandlerAsyncHookHandler }): Promise<void> {
  app.addHook('onRequest', authenticate);
  type ById = { Params: { id: string } };

  app.get('/v1/brands', {
    schema: {
      ...base, summary: 'List brands',
      response: { 200: { description: 'Every brand, oldest first', type: 'object', properties: { brands: { type: 'array', items: brand } } }, ...failures({}) },
    },
  }, async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    return { brands: (await brands.list(request.caller.clientId)).map(view) };
  });

  app.post('/v1/brands', {
    schema: {
      ...base, summary: 'Create a brand',
      description: `Keeps what you repeat in every video. Send its id as "brand" when creating videos, and it fills in the fields you leave out. Up to ${MAX_BRANDS}.`,
      body: input, response: { 201: { description: 'Created', ...brand }, ...failures({ 409: ['There are too many brands', 'too_many_brands'], 422: invalid }) },
    },
  }, async (request, reply) => {
    const { isDefault, ...details } = parseInput(body, request.body);
    return reply.code(201).send(view(await brands.create(request.caller.clientId, details, isDefault)));
  });

  app.put<ById>('/v1/brands/:id', {
    schema: {
      ...base, summary: 'Replace a brand', description: 'Send every field: those left out are removed. Videos asked for earlier do not change.',
      params, body: input, response: { 200: { description: 'Replaced', ...brand }, ...failures({ 404: missing, 422: invalid }) },
    },
  }, async (request) => {
    const { isDefault, ...details } = parseInput(body, request.body);
    return view(await brands.replace(request.caller.clientId, idOf(request.params.id), details, isDefault));
  });

  app.delete<ById>('/v1/brands/:id', {
    schema: { ...base, summary: 'Delete a brand', params, response: { 204: { description: 'Deleted', type: 'null' }, ...failures({ 404: missing }) } },
  }, async (request, reply) => {
    await brands.delete(request.caller.clientId, idOf(request.params.id));
    return reply.code(204).send();
  });
}
