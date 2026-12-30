import assert from 'node:assert/strict';
import { rememberFinished, sessions } from '../mods/mate-inbox/model.js';

const tabs = [
  { id: 'blocked', status: 'blocked', name: '1' },
  { id: 'work', status: 'working', name: '2' },
  { id: 'done', status: 'done', name: '3', changed_at: 42 },
  { id: 'shell', status: null, name: '1' },
  { id: 'archived', status: 'idle', name: '5', settled: true },
];
const spaces = [
  { id: 'repo', name: 'Mate', folder: 'D:/mate', tabs: tabs.slice(0, 3) },
  { id: 'home', name: '~', folder: 'C:/Users/test', tabs: tabs.slice(3) },
];
const agents = [
  { tab: 'blocked', status: 'blocked', title: 'Revisar cambios' },
  { tab: 'work', status: 'working', title: 'Construir interfaz' },
  { tab: 'done', status: 'done', title: 'Terminó tarea' },
];
let finished = rememberFinished(spaces, {}, 100);
let result = sessions(spaces, agents, finished, 'C:/Users/test');
assert.deepEqual(Object.fromEntries(Object.entries(result).map(([key, rows]) => [key, rows.length])),
  { attention: 1, active: 2, finished: 1, archived: 1 });
assert.equal(result.attention[0].project, 'Mate');
assert.equal(result.active.find((row) => row.id === 'shell').project, 'Sin proyecto');
assert.equal(result.active.find((row) => row.id === 'shell').state, 'Sin agente');
assert.equal(result.finished[0].state, 'Finalizada');

tabs[2].status = 'idle';
finished = rememberFinished(spaces, finished, 200);
result = sessions(spaces, agents, finished, 'C:/Users/test');
assert.equal(result.finished[0].id, 'done');
tabs[2].status = 'working';
finished = rememberFinished(spaces, finished, 300);
assert.equal(finished.done, undefined);
console.log('Bandeja: atención, trabajo, fin, sin proyecto y archivo validados.');
