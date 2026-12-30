const EFFORTS = new Set(["default", "low", "medium", "high", "xhigh"]);

export function launchPlan(provider, model, effort, task, locale = "en", permission = "default", hasProject = false) {
  const tr = (en, es) => locale === "es" ? es : en;
  if (!provider?.installed || !Array.isArray(provider.run) || !provider.run.length) throw new Error(tr("Install and sign in to the selected agent first.", "Instalá y autenticá el agente elegido antes de empezar."));
  const message = String(task ?? "").trim();
  if (!message) throw new Error(tr("Write a message to start the session.", "Escribí un mensaje para iniciar la sesión."));
  if (!EFFORTS.has(effort)) throw new Error(tr("Invalid effort.", "Esfuerzo inválido."));
  const argv = [...provider.run];
  const key = provider.key;
  const selectedModel = String(model ?? "").trim();
  if (selectedModel && key !== "codex" && key !== "claude") throw new Error(tr("Mate cannot choose a model for this agent.", "Este agente no admite selección de modelo desde Mate."));
  if (effort !== "default" && key !== "codex" && key !== "claude") throw new Error(tr("Mate cannot choose effort for this agent.", "Este agente no admite selección de esfuerzo desde Mate."));
  if (!["default", "read-only", "workspace-write"].includes(permission)) throw new Error(tr("Invalid permission choice.", "Selección de permisos inválida."));
  if (permission === "workspace-write" && !hasProject) throw new Error(tr("Choose a project for workspace write.", "Elegí un proyecto para permitir escritura en él."));
  if (permission !== "default") {
    if (key !== "codex") throw new Error(tr("Mate cannot set permissions for this agent.", "Mate no puede configurar permisos para este agente."));
    if (provider.run.some((part) => /^(--sandbox(?:=|$)|-s$|--ask-for-approval(?:=|$)|-a$|--approve-for-me$|--full-auto$|--not-so-yolo$|--yolo$|--dangerously-bypass-approvals-and-sandbox$|--add-dir(?:=|$))/u.test(part)
      || /^(sandbox_mode|approval_policy|sandbox_workspace_write\.writable_roots)=/u.test(part))) throw new Error(tr("The agent launch already specifies permissions or writable roots.", "El inicio del agente ya especifica permisos o carpetas editables."));
  }
  if (selectedModel) argv.push("--model", selectedModel);
  if (effort !== "default") {
    if (key === "claude") argv.push("--effort", effort);
    else argv.push("--config", `model_reasoning_effort=${JSON.stringify(effort)}`);
  }
  if (permission !== "default") argv.push("--sandbox", permission, "--ask-for-approval", "on-request");
  return { argv, task: message };
}

export function dispatchLaunch(plan, launch, cancelled = () => false) {
  if (cancelled()) return false;
  launch(plan);
  return true;
}
