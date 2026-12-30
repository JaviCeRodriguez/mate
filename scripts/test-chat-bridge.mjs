import assert from 'node:assert/strict';
import { validateRequest, protocolEvent, controlAction } from '../mods/mate-chat/protocol.js';

const request = { message: 'Hello', cwd: 'D:\\project', model: '', effort: 'default', permission: 'read-only', threadId: null };
assert.equal(validateRequest(request).message, 'Hello');
assert.throws(() => validateRequest({ ...request, message: '' }));
assert.throws(() => validateRequest({ ...request, permission: 'danger-full-access' }));
assert.throws(() => validateRequest({ ...request, cwd: '' }));
let state = { status: 'working', messages: [{ role: 'user', text: 'Hello' }], approval: null };
state = protocolEvent(state, { method: 'item/agentMessage/delta', params: { delta: 'Hi' } });
assert.equal(state.messages.at(-1).text, 'Hi');
state = protocolEvent(state, { method: 'item/commandExecution/requestApproval', id: 9, params: { command: 'npm test' } });
assert.equal(state.approval.id, 9);
assert.deepEqual(controlAction({ action: 'decline', requestId: 9 }, state), { id: 9, result: { decision: 'decline' } });
assert.equal(controlAction({ action: 'accept', requestId: 8 }, state), null);
assert.deepEqual(controlAction({ action: 'cancel' }, { ...state, threadId: 't', turnId: 'u' }),
  { method: 'turn/interrupt', params: { threadId: 't', turnId: 'u' } });
assert.equal(controlAction({ action: 'cancel' }, state), null);
state = protocolEvent(state, { method: 'turn/completed', params: { turn: { status: 'interrupted' } } });
assert.equal(state.status, 'interrupted');
console.log('Chat protocol: approval boundary and mock cancellation validated.');
