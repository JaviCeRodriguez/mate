import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, 'dist');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
await cp(join(here, 'public'), out, { recursive: true });
await cp(join(here, '..', 'screenshots', 'mate-m0-windows.png'), join(out, 'mate-m0-windows.png'));
console.log(`Landing lista en ${out}`);
