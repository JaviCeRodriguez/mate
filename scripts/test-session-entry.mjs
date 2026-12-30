import assert from 'node:assert/strict';
import { entryPreference, entryAction, agentLaunch, dispatchAgentLaunch, createChatSpace } from '../mods/mate-session/entry.js';

assert.equal(entryPreference(undefined), 'chat');
assert.equal(entryPreference('terminal'), 'terminal');
assert.equal(entryPreference('ask'), 'ask');
assert.equal(entryPreference('shell'), 'chat');
assert.equal(entryAction(undefined), 'chat');
assert.equal(entryAction('terminal'), 'terminal-picker');
assert.equal(entryAction('ask'), 'choice-picker');
assert.deepEqual(agentLaunch({ key: 'codex', installed: true, run: ['codex'] }), ['codex']);
assert.throws(() => agentLaunch({ key: 'codex', installed: false, run: ['codex'] }));
assert.throws(() => agentLaunch({ key: 'codex', installed: true, run: [] }));
assert.throws(() => agentLaunch({ key: 'codex', installed: true, run: 'codex' }));
assert.throws(() => agentLaunch({ key: 'codex', installed: true, run: ['codex', '--yolo'] }));
assert.throws(() => agentLaunch({ key: 'codex', installed: true, run: ['codex', '--approve-for-me'] }));
assert.throws(() => agentLaunch({ key: 'codex', installed: true, run: ['codex', '--ask-for-approval=never'] }));
assert.throws(() => agentLaunch({ key: 'claude', installed: true, run: ['claude', '--permission-mode', 'bypassPermissions'] }));

let launches = 0;
assert.equal(dispatchAgentLaunch({ key: 'codex', installed: true, run: ['codex'] },
  () => launches++, () => true), false);
assert.equal(launches, 0);
assert.equal(dispatchAgentLaunch({ key: 'codex', installed: true, run: ['codex'] },
  (argv) => { assert.deepEqual(argv, ['codex']); launches++; }), true);
assert.equal(launches, 1);
let states = [];
const commands = [];
const command = (name, args) => {
  commands.push([name, args]);
  if (name === 'space.new') states = [{ id: 's1', tabs: [{ id: 'shell', active: true }] }];
  if (name === 'tab.new') states = [{ id: 's1', tabs: [{ id: 'shell' }, { id: 'draft', active: true }] }];
  if (name === 'tab.close') states = [{ id: 's1', tabs: [{ id: 'draft', active: true }] }];
};
assert.equal(await createChatSpace(() => states, command, async () => {}, null, 'New session'), 's1');
assert.deepEqual(commands.map(([name]) => name), ['space.new', 'tab.new', 'tab.close']);
assert.deepEqual(states[0].tabs.map((tab) => tab.id), ['draft']);
console.log('Nueva sesión: preferencia, selección de agente y cancelación validadas.');
