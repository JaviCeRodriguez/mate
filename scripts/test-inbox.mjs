import assert from 'node:assert/strict';
import { rememberFinished, sessions, filterSessions } from '../mods/mate-inbox/model.js';

const tabs = [
  { id: 'blocked', status: 'blocked', name: '1' },
  { id: 'work', status: 'working', name: '2' },
  { id: 'done', status: 'done', name: '3', changed_at: 42 },
  { id: 'shell', status: null, name: '1' },
  { id: 'archived', status: 'idle', name: '5', settled: true },
  { id: 'files', status: null, name: 'Archivos', named: true },
];
const spaces = [
  { id: 'repo', name: 'Mate', folder: 'D:/mate', tabs: tabs.slice(0, 3) },
  { id: 'home', name: '~', folder: 'C:/Users/test', tabs: tabs.slice(3) },
];
const agents = [
  { tab: 'blocked', status: 'blocked', title: 'Revisar cambios', program: { name: 'Claude Code', key: 'claude' } },
  { tab: 'work', status: 'working', title: 'Construir interfaz' },
  { tab: 'done', status: 'done', title: 'Terminó tarea' },
];
let finished = rememberFinished(spaces, {}, 100);
const panes = [{ tab: 'files', mod: 'files', terminal: null }];
let result = sessions(spaces, agents, finished, 'C:/Users/test', panes);
assert.deepEqual(Object.fromEntries(Object.entries(result).map(([key, rows]) => [key, rows.length])),
  { attention: 1, active: 2, finished: 1, archived: 1 });
assert.equal(result.attention[0].project, 'Mate');
assert.equal(result.active.find((row) => row.id === 'shell').project, 'Sin proyecto');
assert.equal(result.active.find((row) => row.id === 'shell').state, 'Sin agente');
assert.equal(result.finished[0].state, 'Finalizada');
assert.equal(result.attention[0].agentName, 'Claude Code');
assert.equal(filterSessions(result, 'mate', 'repo').active.length, 1);
assert.equal(filterSessions(result, 'sin agente', 'home').active.length, 1);
assert.equal(filterSessions(result, 'no project').active.length, 1);
assert.equal(filterSessions(result, 'needs you').attention.length, 1);

tabs[2].status = 'idle';
finished = rememberFinished(spaces, finished, 200);
result = sessions(spaces, agents, finished, 'C:/Users/test', panes);
assert.equal(result.finished[0].id, 'done');
tabs[2].status = 'working';
finished = rememberFinished(spaces, finished, 300);
assert.equal(finished.done, undefined);
const chatRows = sessions([{ id: 'c', name: 'Mate', folder: 'D:/mate', tabs: [{ id: 'chat', name: 'Codex', named: true }] }], [], {}, '', [{ tab: 'chat', mod: 'mate-chat' }]);
assert.equal(chatRows.active[0].state, 'Chat');
assert.equal(chatRows.active[0].agentName, 'Codex');
console.log('Bandeja: atención, trabajo, fin, sin proyecto y archivo validados.');
