import assert from 'node:assert/strict';
import { documentPath, saveNewDocument } from '../mods/mate-document/model.js';
import { diffArgs } from '../mods/mate-compare/model.js';

assert.equal(documentPath('D:\\proyectos\\mate', 'nota'), 'D:\\proyectos\\mate\\nota');
for (const name of ['../secreto', 'sub/nota', 'C:temp', '', '.', 'CON', 'nul.txt']) assert.throws(() => documentPath('D:\\proyectos\\mate', name));
let writes = 0;
assert.equal(await saveNewDocument('D:\\mate', 'nota', '', () => writes++, () => true), false);
assert.equal(writes, 0);
assert.equal(await saveNewDocument('D:\\mate', 'nota', '', (_path, text, expected) => {
  writes++; assert.equal(text, ''); assert.equal(expected, null);
}), true);
assert.equal(writes, 1);
await assert.rejects(() => saveNewDocument('D:\\mate', 'grande', 'a'.repeat(250001), () => writes++));
assert.equal(writes, 1);
assert.deepEqual(diffArgs('main', ['main', 'feat/a']), ['diff', '--no-ext-diff', '--no-textconv', '--unified=3', 'main', '--']);
assert.throws(() => diffArgs('--output=/tmp/a', ['--output=/tmp/a']));
assert.throws(() => diffArgs('other', ['main']));
console.log('Pestañas: límites de archivo, cancelación y referencia Git validados.');
