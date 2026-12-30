const EFFORTS = new Set(["default", "low", "medium", "high", "xhigh"]);

export function launchPlan(provider, model, effort, task, locale = "en") {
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
  if (selectedModel) argv.push("--model", selectedModel);
  if (effort !== "default") {
    if (key === "claude") argv.push("--effort", effort);
    else argv.push("--config", `model_reasoning_effort=${JSON.stringify(effort)}`);
  }
  return { argv, task: message };
}

export function dispatchLaunch(plan, launch, cancelled = () => false) {
  if (cancelled()) return false;
  launch(plan);
  return true;
}
