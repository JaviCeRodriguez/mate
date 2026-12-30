import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('./app.js', import.meta.url), 'utf8');
const handlers = new Map();
const attributes = new Map();
const classes = new Set();
const toggle = {
  textContent: '',
  addEventListener: (name, handler) => handlers.set(`toggle:${name}`, handler),
  setAttribute: (name, value) => attributes.set(name, value),
  getAttribute: (name) => attributes.get(name),
};
const speed = { value: '2', addEventListener: (name, handler) => handlers.set(`speed:${name}`, handler) };
const speedValue = { value: '' };
const orbit = { style: { setProperty: (name, value) => attributes.set(name, value) } };
const scene = { classList: { toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name) } };
const nodes = { '#toggle': toggle, '#speed': speed, '#speed-value': speedValue, '.orbit': orbit, '.scene': scene };

runInNewContext(source, {
  document: { querySelector: (selector) => nodes[selector] },
  window: { matchMedia: () => ({ matches: true }) },
});

assert.equal(attributes.get('aria-pressed'), 'true');
assert.equal(toggle.textContent, 'Reanudar órbita');
assert.equal(attributes.get('--orbit-duration'), '12s');
handlers.get('toggle:click')();
assert.equal(attributes.get('aria-pressed'), 'false');
assert.equal(classes.has('paused'), false);
speed.value = '4';
handlers.get('speed:input')();
assert.equal(speedValue.value, '4×');
assert.equal(attributes.get('--orbit-duration'), '6s');
console.log('Controles Tierra–Luna correctos');
