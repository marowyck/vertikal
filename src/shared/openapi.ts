/** Descriptions of refusals, for the reference. */
export const failure = (description: string, code: string) => ({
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

/** Those of one route, together with the ones any route may give. */
export const failures = (own: Record<number, [description: string, code: string]>) => ({
  ...Object.fromEntries(Object.entries(own).map(([status, [description, code]]) => [status, failure(description, code)])),
  401: failure('Missing or invalid API key', 'unauthorized'),
  403: failure('The account is suspended', 'account_suspended'),
  429: failure('Too many requests for this key. Wait for the seconds in Retry-After', 'rate_limited'),
});
