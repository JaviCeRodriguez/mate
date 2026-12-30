import assert from 'node:assert/strict';
import { launchPlan, dispatchLaunch } from '../mods/mate-compose/launch.js';

const codex = { key: 'codex', installed: true, run: ['codex'] };
const claude = { key: 'claude', installed: true, run: ['claude'] };
assert.deepEqual(launchPlan(codex, 'model-id', 'high', '  Hola  '),
  { argv: ['codex', '--model', 'model-id', '--config', 'model_reasoning_effort="high"'], task: 'Hola' });
assert.deepEqual(launchPlan(claude, '', 'medium', 'Hola'),
  { argv: ['claude', '--effort', 'medium'], task: 'Hola' });
assert.throws(() => launchPlan({ ...codex, installed: false }, '', 'default', 'Hola'));
assert.throws(() => launchPlan(codex, '', 'default', '   '));
assert.throws(() => launchPlan(codex, '', 'default', '   ', 'es'), { message: /Escribí un mensaje/ });
let calls = 0;
assert.equal(dispatchLaunch({ argv: ['codex'], task: 'Hola' }, () => calls++, () => true), false);
assert.equal(calls, 0);
assert.equal(dispatchLaunch({ argv: ['codex'], task: 'Hola' }, () => calls++), true);
assert.equal(calls, 1);
console.log('Compositor: argumentos, validación y cancelación sin lanzamiento validados.');
