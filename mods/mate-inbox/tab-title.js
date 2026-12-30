// Herdr loads each mod from an isolated directory, so this small formatter is local to the inbox.
const folderName = (path) => String(path ?? "").replace(/[\\/]+$/, "").split(/[\\/]/).pop();

export function tabTitle(tab, space, allPanes) {
  if (tab.named) return tab.name;
  const panes = allPanes.filter((pane) => pane.tab === tab.id);
  const mod = panes.find((pane) => pane.mod);
  if (mod) return mod.title || tab.name;
  const pane = panes.find((entry) => entry.focused) ?? panes[0];
  const folder = folderName(pane?.cwd) || folderName(space?.folder);
  const agent = pane?.program?.agent ? pane.program.name : null;
  if (agent) return folder ? `${agent} · ${folder}` : agent;
  const terminalNumber = (space?.tabs ?? []).filter((entry) => {
    if (entry.index > tab.index) return false;
    const current = allPanes.filter((pane) => pane.tab === entry.id);
    return current.some((pane) => pane.terminal && !pane.program?.agent) && !current.some((pane) => pane.mod);
  }).length || tab.index;
  return folder ? `Terminal ${terminalNumber} · ${folder}` : `Terminal ${terminalNumber}`;
}
