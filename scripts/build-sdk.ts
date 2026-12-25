/** Refreshes the generated types and compiles sdk/ into sdk/dist. */
import { execFileSync } from 'node:child_process';
import { rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { sdkTypes } from './sdk-types.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
await writeFile(`${root}/sdk/src/templates.ts`, await sdkTypes());
await rm(`${root}/sdk/dist`, { recursive: true, force: true });
execFileSync(process.execPath, [`${root}/node_modules/typescript/bin/tsc`, '-p', `${root}/sdk`], { stdio: 'inherit' });
