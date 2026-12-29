import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const layout = JSON.parse(await readFile(new URL('../layouts/mate.json', import.meta.url), 'utf8'));
const nodes = new Map();
function visit(node) {
  assert.ok(node.id && !nodes.has(node.id), `ID ausente o duplicado: ${node.id}`);
  nodes.set(node.id, node);
  for (const child of node.children ?? []) visit(child);
}
visit(layout);

assert.equal(layout.title, 'Mate');
assert.equal(nodes.get('tabs')?.content?.mod, 'tabs');
assert.equal(nodes.get('panel')?.type, 'column');
assert.equal(nodes.get('panel')?.hidden, true);
assert.equal(nodes.get('preview-action')?.content?.mod, 'mate-preview');
assert.equal(nodes.get('panel-body')?.type, 'stack');
assert.deepEqual(nodes.get('panel-body')?.children.map((node) => node.id), ['files', 'changes']);
assert.equal(nodes.get('files')?.content?.mod, 'files');
assert.equal(nodes.get('changes')?.content?.mod, 'changes');
console.log('Contrato del layout Mate correcto');
