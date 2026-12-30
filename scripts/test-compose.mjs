import assert from 'node:assert/strict';
import { launchPlan, dispatchLaunch } from '../mods/mate-compose/launch.js';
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
assert.throws(() => launchPlan({ ...codex, installed: false }, '', 'default', 'Hola'));
assert.throws(() => launchPlan(codex, '', 'default', '   '));
assert.throws(() => launchPlan(codex, '', 'default', '   ', 'es'), { message: /Escribí un mensaje/ });
let calls = 0;
assert.equal(dispatchLaunch({ argv: ['codex'], task: 'Hola' }, () => calls++, () => true), false);
assert.equal(calls, 0);
assert.equal(dispatchLaunch({ argv: ['codex'], task: 'Hola' }, () => calls++), true);
assert.equal(calls, 1);
console.log('Compositor: argumentos, validación y cancelación sin lanzamiento validados.');
