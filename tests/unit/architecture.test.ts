import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { expect, test } from 'vitest';

const MODULES = resolve('src/modules');
const files = readdirSync(MODULES, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts')).map((f) => f.replaceAll('\\', '/'));

const imports = files.flatMap((file) =>
  [...readFileSync(join(MODULES, file), 'utf8').matchAll(/from '([^']+)'/g)].map(([, target]) => ({ file, target: target! })));

test('domain code depends on no framework, database or outer layer', () => {
  const forbidden = imports.filter(({ file, target }) =>
    file.includes('/domain/') && (/^(fastify|pg|ioredis|bullmq|undici|@aws-sdk)/.test(target) || /\/(application|infrastructure|http)\//.test(target)));
  expect(forbidden).toEqual([]);
});

test('a module only reaches another through its index', () => {
  const trespassing = imports.filter(({ file, target }) => {
    if (!target.startsWith('.')) return false;
    const path = relative(MODULES, resolve(MODULES, file, '..', target)).replaceAll('\\', '/');
    return !path.startsWith('..') && path.split('/')[0] !== file.split('/')[0] && path.split('/')[1] !== 'index.ts';
  });
  expect(trespassing).toEqual([]);
});
