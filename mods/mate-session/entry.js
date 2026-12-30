export function entryPreference(value) {
  return value === 'terminal' || value === 'ask' ? value : 'chat';
}

export function entryAction(value) {
  const preference = entryPreference(value);
  return preference === 'chat' ? 'chat' : preference === 'terminal' ? 'terminal-picker' : 'choice-picker';
}

export function agentLaunch(agent) {
  if (!agent?.installed || !Array.isArray(agent.run) || !agent.run.length ||
      !agent.run.every((part) => typeof part === 'string' && part.length > 0)) {
    throw new Error('Choose an installed agent.');
  }
  if (agent.run.some((part, index) => /^(--yolo|--full-auto|--approve-for-me|--dangerously-bypass-approvals-and-sandbox|--dangerously-skip-permissions)$/u.test(part)
    || /^(?:--sandbox=|sandbox_mode=).*danger-full-access/u.test(part)
    || /^(?:--ask-for-approval=|approval_policy=).*never/u.test(part)
    || /^(?:--permission-mode=).*bypassPermissions/u.test(part)
    || (part === 'danger-full-access' && ['--sandbox', '-s'].includes(agent.run[index - 1]))
    || (part === 'never' && ['--ask-for-approval', '-a'].includes(agent.run[index - 1]))
    || (part === 'bypassPermissions' && agent.run[index - 1] === '--permission-mode'))) {
    throw new Error('Unsafe agent launch options.');
  }
  return [...agent.run];
}

export function dispatchAgentLaunch(agent, launch, cancelled = () => false) {
  const argv = agentLaunch(agent);
  if (cancelled()) return false;
  launch(argv);
  return true;
}

export async function createChatSpace(readSpaces, command, delay, folder, title) {
  const before = new Set(readSpaces().map((space) => space.id));
  command('space.new', { ...(folder ? { folder } : {}), machine: null, focus: false });
  let project;
  for (let attempt = 0; attempt < 25; attempt++) {
    await delay(60);
    project = readSpaces().find((space) => !before.has(space.id) && !space.machine);
    if (project) break;
  }
  if (!project) throw new Error('Could not create a local space.');
  const initial = project.tabs.find((tab) => tab.active)?.id;
  command('tab.new', { space: project.id, name: title, mod: 'mate-compose', props: { project: project.id } });
  let draft;
  for (let attempt = 0; attempt < 25; attempt++) {
    await delay(60);
    draft = readSpaces().find((space) => space.id === project.id)?.tabs.find((tab) => tab.id !== initial);
    if (draft) break;
  }
  if (!draft) throw new Error('Could not open the chat draft.');
  if (initial) command('tab.close', { id: initial });
  return project.id;
}
