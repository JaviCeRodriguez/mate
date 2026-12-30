import assert from 'node:assert/strict';
import { launchPlan, dispatchLaunch, openNativeChat } from '../mods/mate-compose/launch.js';
import { modelChoices, modelDisplayName } from '../mods/mate-compose/models.js';

const codex = { key: 'codex', installed: true, run: ['codex'] };
const claude = { key: 'claude', installed: true, run: ['claude'] };
assert.deepEqual(launchPlan(codex, 'model-id', 'high', '  Hola  '),
  { argv: ['codex', '--model', 'model-id', '--config', 'model_reasoning_effort="high"'], task: 'Hola' });
assert.deepEqual(launchPlan(claude, '', 'medium', 'Hola'),
  { argv: ['claude', '--effort', 'medium'], task: 'Hola' });
assert.deepEqual(modelChoices('codex').map((entry) => entry.id),
  ['', 'gpt-6.3-astra', 'gpt-6.2-sol', 'gpt-6.1-terra', 'gpt-6-luna']);
assert.deepEqual(modelChoices('opencode').map((entry) => entry.id), ['']);
assert.equal(modelDisplayName('codex', 'gpt-6.2-sol'), 'GPT-6.2 Sol');
assert.equal(modelDisplayName('codex', ''), 'default');
assert.deepEqual(launchPlan(codex, modelChoices('codex')[2].id, 'medium', 'Hola').argv,
  ['codex', '--model', 'gpt-6.2-sol', '--config', 'model_reasoning_effort="medium"']);
assert.deepEqual(launchPlan(codex, '', 'default', 'Hola', 'en', 'default').argv, ['codex']);
assert.deepEqual(launchPlan(codex, '', 'default', 'Hola', 'en', 'read-only').argv,
  ['codex', '--sandbox', 'read-only', '--ask-for-approval', 'on-request']);
assert.deepEqual(launchPlan(codex, '', 'default', 'Hola', 'en', 'workspace-write', true).argv,
  ['codex', '--sandbox', 'workspace-write', '--ask-for-approval', 'on-request']);
assert.throws(() => launchPlan(codex, '', 'default', 'Hola', 'en', 'workspace-write', false),
  { message: /Choose a project/ });
assert.throws(() => launchPlan(codex, '', 'default', 'Hola', 'en', 'danger-full-access'));
assert.throws(() => launchPlan(claude, '', 'default', 'Hola', 'en', 'read-only'));
assert.throws(() => launchPlan({ ...codex, run: ['codex', '--sandbox', 'danger-full-access'] }, '', 'default', 'Hola', 'en', 'read-only'));
assert.throws(() => launchPlan({ ...codex, run: ['codex', '--full-auto'] }, '', 'default', 'Hola', 'en', 'read-only'));
assert.throws(() => launchPlan({ ...codex, run: ['codex', '--add-dir', 'C:\\external'] }, '', 'default', 'Hola', 'en', 'workspace-write', true));
let permissionLaunches = 0;
assert.equal(dispatchLaunch(launchPlan(codex, '', 'default', 'Hola', 'en', 'workspace-write', true),
  () => permissionLaunches++, () => true), false);
assert.equal(permissionLaunches, 0);
assert.throws(() => launchPlan({ ...codex, installed: false }, '', 'default', 'Hola'));
assert.throws(() => launchPlan(codex, '', 'default', '   '));
assert.throws(() => launchPlan(codex, '', 'default', '   ', 'es'), { message: /Escribí un mensaje/ });
let calls = 0;
assert.equal(dispatchLaunch({ argv: ['codex'], task: 'Hola' }, () => calls++, () => true), false);
assert.equal(calls, 0);
assert.equal(dispatchLaunch({ argv: ['codex'], task: 'Hola' }, () => calls++), true);
assert.equal(calls, 1);
let nativeSpaces = [];
const nativeCommands = [];
const nativeCommand = (name, args) => {
  nativeCommands.push(name);
  if (name === 'space.new') nativeSpaces = [{ id: 's', tabs: [{ id: 'shell', active: true }] }];
  if (name === 'tab.new') nativeSpaces = [{ id: 's', tabs: [{ id: 'shell' }, { id: 'chat', name: 'Codex', active: true }] }];
  if (name === 'tab.close') nativeSpaces = [{ id: 's', tabs: [{ id: 'chat', name: 'Codex', active: true }] }];
};
assert.equal(await openNativeChat(() => nativeSpaces, nativeCommand, async () => {}, null, { session: 'a' }), 's');
assert.deepEqual(nativeCommands, ['space.new', 'tab.new', 'space.select', 'tab.select', 'tab.close']);
assert.deepEqual(nativeSpaces[0].tabs.map((tab) => tab.id), ['chat']);
console.log('Compositor: argumentos, validación y cancelación sin lanzamiento validados.');
