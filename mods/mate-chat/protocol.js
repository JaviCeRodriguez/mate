const permissions = new Set(['default', 'read-only', 'workspace-write']);
const efforts = new Set(['default', 'low', 'medium', 'high', 'xhigh']);

export function validateRequest(value) {
  if (!value || typeof value.message !== 'string' || !value.message.trim() || value.message.length > 100000) throw new Error('Write a message under 100,000 characters.');
  if (typeof value.cwd !== 'string' || !value.cwd || !/^(?:[A-Za-z]:[\\/]|\/)/u.test(value.cwd)) throw new Error('Choose a local working directory.');
  if (!permissions.has(value.permission) || !efforts.has(value.effort)) throw new Error('Invalid permissions or effort.');
  if (value.permission === 'workspace-write' && !value.project) throw new Error('Workspace write needs a project.');
  if (value.model && (typeof value.model !== 'string' || !/^[a-zA-Z0-9._-]{1,80}$/u.test(value.model))) throw new Error('Invalid model.');
  if (value.threadId !== null && value.threadId !== undefined && (typeof value.threadId !== 'string' || value.threadId.length > 200)) throw new Error('Invalid thread.');
  return { ...value, message: value.message.trim() };
}

export function protocolEvent(state, event) {
  const next = { ...state, messages: [...(state.messages ?? [])] };
  const params = event.params ?? {};
  if (event.method === 'item/agentMessage/delta' && typeof params.delta === 'string') {
    const last = next.messages.at(-1);
    if (last?.role === 'assistant' && last.streaming) next.messages[next.messages.length - 1] = { ...last, text: (last.text + params.delta).slice(-100000) };
    else next.messages.push({ role: 'assistant', text: params.delta.slice(-100000), streaming: true });
  }
  if (event.method === 'item/started' && params.item?.type === 'commandExecution') next.activity = `Running: ${String(params.item.command ?? 'command').slice(0, 300)}`;
  if (event.method === 'item/completed' && params.item?.type === 'agentMessage') {
    const last = next.messages.at(-1);
    if (last?.role === 'assistant' && typeof params.item.text === 'string') next.messages[next.messages.length - 1] = { role: 'assistant', text: params.item.text.slice(-100000) };
    else if (typeof params.item.text === 'string') next.messages.push({ role: 'assistant', text: params.item.text.slice(-100000) });
  }
  if (event.method === 'item/commandExecution/requestApproval' || event.method === 'item/fileChange/requestApproval') {
    next.approval = { id: event.id, kind: event.method, detail: JSON.stringify(params).slice(0, 3000) };
    next.status = 'approval';
  }
  if (event.method === 'turn/completed') {
    next.status = params.turn?.status === 'interrupted' ? 'interrupted' : params.turn?.status === 'failed' ? 'error' : 'done';
    next.approval = null;
    next.activity = '';
    const last = next.messages.at(-1);
    if (last?.streaming) next.messages[next.messages.length - 1] = { role: 'assistant', text: last.text };
  }
  return next;
}

export function controlAction(control, state) {
  if (control?.action === 'cancel' && state.threadId && state.turnId) return { method: 'turn/interrupt', params: { threadId: state.threadId, turnId: state.turnId } };
  if ((control?.action === 'accept' || control?.action === 'decline') && state.approval?.id === control.requestId) {
    return { id: state.approval.id, result: { decision: control.action } };
  }
  return null;
}
