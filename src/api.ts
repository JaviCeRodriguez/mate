import { invoke, isTauri } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
export type Entry = { name: string; path: string; directory: boolean };
export type SearchHit = { path: string; line: number; preview: string };
export type Provider = { id: string; installed: boolean; runnable: boolean };
export type Approval = {
  token: string;
  method: string;
  details: string;
  allow: boolean;
};
export type SessionStatus = "in_progress" | "waiting_user" | "completed";
export type SessionInfo = {
  id: string;
  title: string;
  created: number;
  project: string;
  status: SessionStatus;
  archived: boolean;
};
export type ProjectInfo = { id: string; name: string };
export type Model = {
  id: string;
  name: string;
  default: boolean;
  efforts: string[];
};
export type Message = {
  kind: "user" | "message" | "status" | "error";
  text: string;
  itemId?: string;
};
export type TerminalEvent = {
  run_id: string;
  kind: "ready" | "data" | "status" | "error" | "end" | "backend";
  data: number[];
  text: string;
};
export type AgentEvent = {
  run_id: string;
  kind:
    | "message"
    | "delta"
    | "status"
    | "error"
    | "end"
    | "session"
    | "history"
    | "approval"
    | "approval_closed";
  text: string;
  item_id?: string;
  session_id?: string;
  history?: Message[];
  approval?: Approval;
};
export function mergeAgentMessage(
  messages: Message[],
  ev: AgentEvent,
): Message[] {
  if ((ev.kind === "delta" || ev.kind === "message") && ev.item_id) {
    const prior = messages.findIndex((m) => m.itemId === ev.item_id);
    const text =
      ev.kind === "delta" && prior >= 0
        ? messages[prior].text + ev.text
        : ev.text;
    const message: Message = {
      kind: "message",
      text: text.slice(0, 65536),
      itemId: ev.item_id,
    };
    return (
      prior >= 0
        ? messages.map((m, i) => (i === prior ? message : m))
        : [...messages, message]
    ).slice(-120);
  }
  if (ev.kind === "status" || ev.kind === "error" || ev.kind === "message")
    return [...messages, { kind: ev.kind, text: ev.text }].slice(-120);
  return messages;
}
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
let fixtureDirs = new Set<string>();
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
  for (const path of fixtureDirs) {
    if (!path.startsWith(prefix)) continue;
    const name = path.slice(prefix.length).split("/")[0];
    if (name) names.set(name, { name, path: prefix + name, directory: true });
  }
  return [...names.values()].sort(
    (a, b) =>
      Number(b.directory) - Number(a.directory) || a.name.localeCompare(b.name),
  );
};
export const api = {
  importPalette: async () =>
    native ? invoke<string | null>("import_palette") : null,
  exportPalette: async (content: string) =>
    native ? invoke<boolean>("export_palette", { content }) : false,
  createProject: async (name: string) =>
    native
      ? invoke<{ name: string } | null>("create_project", { name })
      : Promise.reject(Error("Use the native app to create a project")),
  emptyWorkspace: async () =>
    native
      ? invoke<{ name: string }>("open_empty_workspace")
      : Promise.reject(Error("Use the native app to start without a project")),
  open: async () =>
    native
      ? invoke<{ name: string } | null>("open_workspace")
      : ((fixture = { ...seed }),
        (fixtureDirs = new Set()),
        { name: "mate-sample" }),
  list: async (relative: string) =>
    native
      ? invoke<Entry[]>("list_files", { relative })
      : listFixture(relative),
  search: async (query: string): Promise<SearchHit[]> => {
    if (!query.trim() || query.length > 128)
      throw Error("Enter a search term up to 128 bytes");
    if (native) return invoke<SearchHit[]>("search_files", { query });
    return Object.entries(fixture)
      .flatMap(([path, content]) =>
        content
          .split("\n")
          .flatMap((preview, index) =>
            preview.toLowerCase().includes(query.toLowerCase())
              ? [{ path, line: index + 1, preview: preview.slice(0, 180) }]
              : [],
          ),
      )
      .slice(0, 100);
  },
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
    if (
      parent &&
      !fixtureDirs.has(parent) &&
      !Object.keys(fixture).some((p) => p.startsWith(parent + "/"))
    )
      throw Error("Parent folder does not exist");
    fixture[relative] = "";
  },
  createDirectory: async (relative: string) => {
    assertPath(relative);
    if (native) return invoke<void>("create_directory", { relative });
    if (
      fixtureDirs.has(relative) ||
      relative in fixture ||
      listFixture(relative).length
    )
      throw Error("Destination exists");
    const parent = relative.split("/").slice(0, -1).join("/");
    if (
      parent &&
      !fixtureDirs.has(parent) &&
      !Object.keys(fixture).some((p) => p.startsWith(parent + "/"))
    )
      throw Error("Parent folder does not exist");
    fixtureDirs.add(relative);
  },
  removeDirectory: async (relative: string) => {
    assertPath(relative);
    if (native) return invoke<void>("remove_directory", { relative });
    if (!fixtureDirs.has(relative) || listFixture(relative).length)
      throw Error("Folder is not empty");
    fixtureDirs.delete(relative);
  },
  move: async (from: string, to: string) => {
    assertPath(from);
    assertPath(to);
    if (native) return invoke<void>("move_entry", { from, to });
    if (
      from === to ||
      to.startsWith(from + "/") ||
      to in fixture ||
      fixtureDirs.has(to) ||
      listFixture(to).length
    )
      throw Error("Invalid destination");
    const parent = to.split("/").slice(0, -1).join("/");
    if (
      parent &&
      !fixtureDirs.has(parent) &&
      !Object.keys(fixture).some((p) => p.startsWith(parent + "/"))
    )
      throw Error("Parent folder does not exist");
    if (from in fixture) {
      fixture[to] = fixture[from];
      delete fixture[from];
    } else if (fixtureDirs.has(from) || listFixture(from).length) {
      for (const path of Object.keys(fixture))
        if (path.startsWith(from + "/")) {
          fixture[to + path.slice(from.length)] = fixture[path];
          delete fixture[path];
        }
      fixtureDirs = new Set(
        [...fixtureDirs].map((p) =>
          p === from || p.startsWith(from + "/")
            ? to + p.slice(from.length)
            : p,
        ),
      );
    } else throw Error("Source not found");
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
  sessions: async () => (native ? invoke<SessionInfo[]>("list_sessions") : []),
  projects: async () =>
    native ? invoke<ProjectInfo[]>("list_recent_projects") : [],
  openProject: async (id: string) =>
    native
      ? invoke<{ name: string }>("open_recent_project", { id })
      : Promise.reject(Error("Native desktop required")),
  history: async (id: string): Promise<Message[]> =>
    native ? invoke<Message[]>("read_session_history", { id }) : [],
  openSession: async (id: string) =>
    native
      ? invoke<{ name: string }>("open_saved_session", { id })
      : Promise.reject(Error("Native desktop required")),
  updateSession: async (
    id: string,
    changes: { title?: string; status?: SessionStatus; archived?: boolean },
  ) =>
    native
      ? invoke<SessionInfo>("update_session", { id, ...changes })
      : Promise.reject(Error("Native desktop required")),
  models: async () => (native ? invoke<Model[]>("discover_models") : []),
  start: async (
    prompt: string,
    runId: string,
    sessionId: string | null,
    model: string | null,
    effort: string | null,
    writable: boolean,
  ) => {
    if (!native) throw Error("Agent requires desktop and official Codex login");
    return invoke<void>("start_agent", {
      prompt,
      runId,
      sessionId,
      model,
      effort,
      writable,
    });
  },
  approve: async (
    runId: string,
    token: string,
    decision: "accept" | "decline" | "cancel",
  ) => {
    if (native) await invoke("approve_agent", { runId, token, decision });
  },
  terminalStart: async (runId: string) => {
    if (!native) throw Error("Native desktop required");
    return invoke<void>("start_terminal", { runId });
  },
  terminalInput: async (runId: string, data: string) => {
    if (native) return invoke<void>("terminal_input", { runId, data });
  },
  terminalCredit: async (runId: string, bytes: number) => {
    if (native) return invoke<void>("terminal_credit", { runId, bytes });
  },
  terminalResize: async (runId: string, rows: number, cols: number) => {
    if (native) return invoke<void>("terminal_resize", { runId, rows, cols });
  },
  terminalStop: async (runId: string) => {
    if (native) return invoke<void>("terminal_stop", { runId });
  },
  terminalDetach: async (runId: string) => {
    if (native) return invoke<void>("terminal_detach", { runId });
  },
  onTerminal: async (fn: (ev: TerminalEvent) => void) =>
    native
      ? listen<TerminalEvent>("mate-terminal", (e) => fn(e.payload))
      : () => {},
  cancel: async () => {
    if (native) await invoke("cancel_agent");
  },
  onAgent: async (fn: (ev: AgentEvent) => void) =>
    native ? listen<AgentEvent>("mate-agent", (e) => fn(e.payload)) : () => {},
};
