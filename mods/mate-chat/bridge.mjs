import { spawn } from 'node:child_process';
import { readFile, writeFile, rename, lstat, realpath } from 'node:fs/promises';
import { dirname, basename, join } from 'node:path';
import { createInterface } from 'node:readline';
import { validateRequest, protocolEvent, controlAction } from './protocol.js';

const statePath = process.argv[2];
const controlPath = process.argv[3];
if (!statePath || !controlPath || dirname(statePath) !== dirname(controlPath) ||
  !/^mate-chat-[a-f0-9-]+\.json$/u.test(basename(statePath)) ||
  !/^mate-chat-[a-f0-9-]+-control\.json$/u.test(basename(controlPath))) throw new Error('Invalid chat files.');
const root = await realpath(dirname(statePath));
if (root !== dirname(statePath)) throw new Error('Linked chat directory is not allowed.');
for (const file of [statePath, controlPath]) {
  try { if (!(await lstat(file)).isFile()) throw new Error('Chat state is not a regular file.'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}
let state = JSON.parse(await readFile(statePath, 'utf8'));
const request = validateRequest(state.request);
delete state.request;
let serial = 0;
let writeQueue = Promise.resolve();
const persist = () => {
  const json = JSON.stringify({ ...state, messages: state.messages?.slice(-80) });
  if (json.length > 900000) throw new Error('Chat history is too large for this view.');
  writeQueue = writeQueue.then(async () => {
    const temp = join(root, `mate-chat-${process.pid}-${serial++}.tmp`);
    await writeFile(temp, json, { flag: 'wx', mode: 0o600 });
    await rename(temp, statePath);
  });
  return writeQueue;
};
state = { ...state, status: 'connecting', approval: null, activity: '' };
await persist();
const child = spawn('codex', ['app-server', '--listen', 'stdio://'], { cwd: request.cwd, shell: false, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
let nextId = 1;
const pending = new Map();
const send = (message) => child.stdin.write(JSON.stringify(message) + '\n');
const ask = (method, params) => new Promise((resolve, reject) => {
  const id = nextId++;
  pending.set(id, { resolve, reject });
  send({ id, method, params });
});
let completed;
const completion = new Promise((resolve) => { completed = resolve; });
const lines = createInterface({ input: child.stdout });
child.on('exit', (code) => {
  for (const slot of pending.values()) slot.reject(new Error(`Codex app server exited (${code}).`));
  pending.clear();
  if (state.status === 'working' || state.status === 'connecting') {
    state.status = 'error'; state.error = `Codex app server exited (${code}).`;
    void persist();
  }
  completed();
});
lines.on('line', async (line) => {
  try {
    const event = JSON.parse(line);
    if (event.id !== undefined && !event.method) {
      const slot = pending.get(event.id);
      if (slot) { pending.delete(event.id); event.error ? slot.reject(new Error(JSON.stringify(event.error))) : slot.resolve(event.result); }
      return;
    }
    if (event.method && event.id !== undefined && !['item/commandExecution/requestApproval', 'item/fileChange/requestApproval'].includes(event.method)) {
      send({ id: event.id, error: { code: -32601, message: 'Mate does not support this approval request.' } });
      return;
    }
    state = protocolEvent(state, event);
    await persist();
    if (event.method === 'turn/completed') completed();
  } catch (error) { state.error = String(error); state.status = 'error'; await persist(); completed(); }
});
let lastControl = '';
const poll = setInterval(async () => {
  try {
    const raw = await readFile(controlPath, 'utf8');
    if (raw === lastControl) return;
    const control = JSON.parse(raw);
    if (control.turnNonce !== state.requestNonce) { lastControl = raw; return; }
    const action = controlAction(control, state);
    if (action) {
      lastControl = raw;
      send(action);
      if (action.result) { state.approval = null; state.status = 'working'; await persist(); }
    }
  } catch (error) { if (error.code !== 'ENOENT') { state.error = String(error); await persist(); } }
}, 250);
try {
  await ask('initialize', { clientInfo: { name: 'mate', version: '0.1.0' }, capabilities: null });
  send({ method: 'initialized', params: {} });
  const sandbox = request.permission === 'workspace-write' ? 'workspace-write' : 'read-only';
  const thread = request.threadId
    ? await ask('thread/resume', { threadId: request.threadId, cwd: request.cwd, approvalPolicy: 'on-request', sandbox })
    : await ask('thread/start', { cwd: request.cwd, approvalPolicy: 'on-request', sandbox, ...(request.model ? { model: request.model } : {}) });
  state.threadId = thread.thread.id;
  state.status = 'working';
  await persist();
  const turn = await ask('turn/start', { threadId: state.threadId, input: [{ type: 'text', text: request.message, text_elements: [] }], cwd: request.cwd,
    approvalPolicy: 'on-request', sandboxPolicy: request.permission === 'workspace-write'
      ? { type: 'workspaceWrite', writableRoots: [request.cwd], networkAccess: false, excludeTmpdirEnvVar: false, excludeSlashTmp: false }
      : { type: 'readOnly', networkAccess: false },
    ...(request.model ? { model: request.model } : {}), ...(request.effort !== 'default' ? { effort: request.effort } : {}) });
  state.turnId = turn.turn.id;
  await persist();
  await Promise.race([completion, new Promise((_, reject) => setTimeout(() => reject(new Error('Turn timed out.')), 570000))]);
} catch (error) { state.status = 'error'; state.error = String(error); await persist(); }
finally { clearInterval(poll); child.kill(); }
