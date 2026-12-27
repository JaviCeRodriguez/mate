import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
export type Entry = { name: string; path: string; directory: boolean };
export type Provider = { id: string; installed: boolean; runnable: boolean };
export type AgentEvent = {
  run_id: string;
  kind: "message" | "status" | "error" | "end";
  text: string;
};
export const native = isTauri();
export function validatePath(path: string): boolean {
  return (
    path.length > 0 &&
    path.length <= 1024 &&
    path.split("/").length <= 40 &&
    path
      .split("/")
      .every(
        (s) =>
          !!s &&
          !s.startsWith(".") &&
          !/[\\:<>"|?*\u0000-\u001f]/.test(s) &&
          !/[. ]$/.test(s) &&
          !["node_modules", "target", "dist"].includes(s.toLowerCase()) &&
          !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(s),
      )
  );
}
const seed: Record<string, string> = {
  "README.md":
    "# Bienvenido a Mate\n\nA workspace for your ideas.\n\nExplore the file tree, open a file and make it yours.\n",
  "src/index.ts":
    '// A tiny workspace to explore Mate.\n\nexport function greet(name: string) {\n  return `Hola, ${name}! 🧉`;\n}\n\nconsole.log(greet("Argentina"));\n',
  "src/theme.ts":
    'export const colors = {\n  mate: "#7fc99d",\n  sky: "#9bd4ff",\n  ink: "#10171a",\n};\n',
  "package.json":
    '{\n  "name": "mate-sample",\n  "version": "0.1.0",\n  "type": "module"\n}\n',
};
let fixture = { ...seed };
const assertPath = (p: string) => {
  if (!validatePath(p)) throw Error("Invalid or protected path");
};
const listFixture = (relative: string) => {
  const prefix = relative ? relative + "/" : "";
  const names = new Map<string, Entry>();
  for (const path of Object.keys(fixture)) {
    if (!path.startsWith(prefix)) continue;
    const [name, ...rest] = path.slice(prefix.length).split("/");
    if (name)
      names.set(name, {
        name,
        path: prefix + name,
        directory: rest.length > 0,
      });
  }
  return [...names.values()].sort(
    (a, b) =>
      Number(b.directory) - Number(a.directory) || a.name.localeCompare(b.name),
  );
};
export const api = {
  open: async () =>
    native
      ? invoke<{ name: string } | null>("open_workspace")
      : ((fixture = { ...seed }), { name: "mate-sample" }),
  list: async (relative: string) =>
    native
      ? invoke<Entry[]>("list_files", { relative })
      : listFixture(relative),
  read: async (relative: string) =>
    native
      ? invoke<string>("read_file", { relative })
      : (assertPath(relative),
        fixture[relative] ?? Promise.reject(Error("File not found"))),
  create: async (relative: string) => {
    assertPath(relative);
    if (native) return invoke<void>("create_file", { relative });
    if (relative in fixture) throw Error("File already exists");
    const parent = relative.split("/").slice(0, -1).join("/");
    if (parent && !Object.keys(fixture).some((p) => p.startsWith(parent + "/")))
      throw Error("Parent folder does not exist");
    fixture[relative] = "";
  },
  save: async (relative: string, original: string, content: string) => {
    assertPath(relative);
    if (native)
      return invoke<void>("save_file", { relative, original, content });
    if (fixture[relative] !== original) throw Error("File changed");
    fixture[relative] = content;
  },
  delete: async (relative: string, confirmation: string) => {
    assertPath(relative);
    if (native) return invoke<void>("delete_file", { relative, confirmation });
    if (relative.split("/").at(-1) !== confirmation)
      throw Error("Confirmation differs");
    delete fixture[relative];
  },
  providers: async () =>
    native
      ? invoke<Provider[]>("get_providers")
      : [
          { id: "codex", installed: false, runnable: false },
          { id: "claude", installed: false, runnable: false },
        ],
  start: async (prompt: string, runId: string) => {
    if (!native) throw Error("Agent requires desktop and official Codex login");
    return invoke<void>("start_agent", { prompt, runId });
  },
  cancel: async () => {
    if (native) await invoke("cancel_agent");
  },
  onAgent: async (fn: (ev: AgentEvent) => void) =>
    native ? listen<AgentEvent>("mate-agent", (e) => fn(e.payload)) : () => {},
};
