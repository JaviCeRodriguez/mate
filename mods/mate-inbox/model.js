const priority = { blocked: 4, done: 3, working: 2, idle: 1 };

export function rememberFinished(spaces, previous = {}, now = Date.now()) {
  const next = {};
  for (const space of spaces) for (const tab of space.tabs ?? []) {
    if (tab.status === "done") next[tab.id] = tab.changed_at ?? previous[tab.id] ?? now;
    else if (tab.status !== "working" && tab.status !== "blocked" && previous[tab.id]) next[tab.id] = previous[tab.id];
  }
  return next;
}

export function sessions(spaces, agents, finished = {}, home = "", panes = [], titleForTab = null) {
  const byTab = new Map();
  for (const agent of agents) {
    const current = byTab.get(agent.tab);
    if (!current || (priority[agent.status] ?? 0) > (priority[current.status] ?? 0)) byTab.set(agent.tab, agent);
  }
  const sections = { attention: [], active: [], finished: [], archived: [] };
  for (const space of spaces) for (const tab of space.tabs ?? []) {
    const tabPanes = panes.filter((pane) => pane.tab === tab.id);
    const draft = tabPanes.some((pane) => pane.mod === "mate-compose");
    const nativeChat = tabPanes.some((pane) => pane.mod === "mate-chat");
    if (tabPanes.length && tabPanes.every((pane) => pane.mod && pane.mod !== "mate-compose" && pane.mod !== "mate-chat")) continue;
    const agent = byTab.get(tab.id);
    const status = tab.status ?? agent?.status ?? null;
    const section = status === "blocked" ? "attention"
      : tab.settled ? "archived"
      : status === "done" || Boolean(finished[tab.id]) ? "finished" : "active";
    const project = !space.named && (space.name === "~" || (home && space.folder === home)) ? "Sin proyecto" : space.name;
    const title = titleForTab ? titleForTab(tab, space, panes) : tab.named ? tab.name : agent?.title || agent?.program?.name || "Terminal";
    const state = draft ? "Borrador"
      : status === "blocked" ? "Necesita atención"
      : status === "working" ? "Trabajando"
      : section === "finished" ? "Finalizada"
      : agent ? "En espera" : nativeChat ? "Chat" : "Sin agente";
    sections[section].push({ id: tab.id, spaceId: space.id, project, title, state,
      agentName: agent?.program?.name ?? (nativeChat ? "Codex" : null), program: agent?.program ?? null, draft,
      branch: space.branch, machine: space.machine, status, section,
      selected: space.active && tab.active, changed: tab.changed_at ?? finished[tab.id] ?? 0 });
  }
  for (const group of Object.values(sections)) group.sort((a, b) => Number(b.selected) - Number(a.selected) || b.changed - a.changed || a.project.localeCompare(b.project));
  return sections;
}

export function filterSessions(groups, query = "", projectId = null) {
  const q = query.trim().toLocaleLowerCase();
  return Object.fromEntries(Object.entries(groups).map(([key, rows]) => [key, rows.filter((row) => {
    const englishState = ({ Borrador: "draft", "Necesita atención": "needs you", Trabajando: "working",
      Finalizada: "finished", "En espera": "waiting", "Sin agente": "no agent" })[row.state] || "";
    const englishProject = row.project === "Sin proyecto" ? "no project" : "";
    const text = `${row.project} ${row.title} ${row.state} ${englishProject} ${englishState} ${row.draft ? "new session" : ""} ${row.agentName ?? ""} ${row.branch ?? ""}`;
    return (!projectId || row.spaceId === projectId) && (!q || text.toLocaleLowerCase().includes(q));
  })]));
}
