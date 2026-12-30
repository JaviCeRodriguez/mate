import assert from 'node:assert/strict';
import { tabTitle } from '../mods/mate-tabbar/model.js';
import { tabTitle as inboxTabTitle } from '../mods/mate-inbox/tab-title.js';

const space = { folder: 'D:\\proyectos\\mate', tabs: [
  { id: 'a', index: 1, name: 't5', named: false },
  { id: 'b', index: 2, name: 't6', named: false },
  { id: 'c', index: 3, name: 't7', named: false },
] };
const panes = [
  { tab: 'a', terminal: 'p1', cwd: 'D:\\proyectos\\mate', program: { name: 'PowerShell', agent: false } },
  { tab: 'b', mod: 'files', title: 'Archivos' },
  { tab: 'c', terminal: 'p2', cwd: 'D:\\proyectos\\other', program: { name: 'Codex', agent: true } },
];
assert.equal(tabTitle(space.tabs[0], space, panes), 'Terminal 1 · mate');
assert.equal(tabTitle(space.tabs[1], space, panes), 'Archivos');
assert.equal(tabTitle(space.tabs[2], space, panes), 'Codex · other');
assert.equal(tabTitle({ id: 'd', index: 4, name: 't8', named: false }, { ...space, tabs: [...space.tabs, { id: 'd', index: 4 }] },
  [...panes, { tab: 'd', terminal: 'p3', cwd: 'D:\\proyectos\\mate', program: { name: 'PowerShell', agent: false } }]), 'Terminal 2 · mate');
assert.equal(tabTitle({ ...space.tabs[2], named: true, name: 'Mi tarea' }, space, panes), 'Mi tarea');
assert.equal(tabTitle({ id: 'x', index: 4, named: false }, space, []), 'Terminal 4 · mate');
for (const tab of space.tabs) assert.equal(inboxTabTitle(tab, space, panes), tabTitle(tab, space, panes));
console.log('Títulos de pestañas validados.');
