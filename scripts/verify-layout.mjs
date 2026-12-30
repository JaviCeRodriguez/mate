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
assert.equal(nodes.get('new-session')?.content?.mod, 'mate-session');
assert.equal(nodes.get('new-session')?.size?.px, 52);
assert.equal(nodes.get('sessions')?.content?.mod, 'mate-inbox');
assert.equal(nodes.has('spaces'), false);
assert.equal(nodes.has('agents'), false);
assert.deepEqual(layout.theme, { light: 'mate-claro', dark: 'mate-oscuro' });
assert.equal(nodes.get('tabs')?.content?.mod, 'mate-tabbar');
assert.equal(nodes.get('main')?.type, 'stack');
assert.equal(nodes.get('main')?.active, 'main-tabs');
assert.deepEqual(nodes.get('main')?.children.map((node) => node.id), ['main-tabs', 'start-chat']);
assert.equal(nodes.get('main-tabs')?.content?.tab, 'active');
assert.equal(nodes.get('start-chat')?.content?.mod, 'mate-compose');
assert.equal(nodes.get('start-chat')?.content?.props?.standalone, true);
assert.equal(nodes.get('panel')?.type, 'column');
assert.equal(nodes.get('panel')?.hidden, true);
assert.equal(nodes.get('preview-action')?.content?.mod, 'mate-preview');
assert.equal(nodes.get('preview-action')?.size?.px, 72);
assert.equal(nodes.get('panel-body')?.type, 'stack');
assert.deepEqual(nodes.get('panel-body')?.children.map((node) => node.id), ['files', 'changes', 'history']);
assert.equal(nodes.get('files')?.content?.mod, 'files');
assert.equal(nodes.get('changes')?.content?.mod, 'changes');
assert.equal(nodes.get('history')?.content?.mod, 'mate-history');
console.log('Contrato del layout Mate correcto');
