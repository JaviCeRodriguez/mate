import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';

const dist = join(dirname(fileURLToPath(import.meta.url)), 'dist');
const html = await readFile(join(dist, 'index.html'), 'utf8');
assert.match(html, /lang="es"/);
assert.match(html, /Herdr/);
assert.match(html, /Cómo probar Mate/);
assert.match(html, /aún no hay mods ni proveedores propios/);
assert.ok((await stat(join(dist, 'styles.css'))).size > 0);
assert.ok((await stat(join(dist, 'mate-m0-windows.png'))).size > 0);
console.log('Landing verificada');
