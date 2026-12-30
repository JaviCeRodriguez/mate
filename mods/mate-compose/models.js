// Published OpenAI model IDs, not an account entitlement list.
// Source: https://developers.openai.com/api/docs/models (reviewed 2026-12-30).
export const CODEX_MODEL_SUGGESTIONS = Object.freeze([
  { id: "gpt-6.3-astra", name: "GPT-6.3 Astra" },
  { id: "gpt-6.2-sol", name: "GPT-6.2 Sol" },
  { id: "gpt-6.1-terra", name: "GPT-6.1 Terra" },
  { id: "gpt-6-luna", name: "GPT-6 Luna" },
]);

export function modelChoices(providerKey) {
  return [{ id: "", name: "default" }, ...(providerKey === "codex" ? CODEX_MODEL_SUGGESTIONS : [])];
}

export function modelDisplayName(providerKey, modelId) {
  return modelChoices(providerKey).find((entry) => entry.id === modelId)?.name || "default";
}
