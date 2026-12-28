import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import {
  FolderOpen,
  Folder,
  FileCode2,
  FileText,
  ChevronRight,
  ChevronDown,
  Plus,
  Trash2,
  Save,
  Send,
  Square,
  Terminal,
  PanelLeft,
  PanelRight,
  Code2,
  MessageSquare,
  RefreshCw,
  Palette,
  Info,
  CheckCircle2,
  Settings2,
  Search,
  Check,
  LockKeyhole,
  Pencil,
} from "lucide-react";
import { ComposerPopover } from "./composer-popover";
import { forAnotherSession } from "./session-options";
import {
  api,
  native,
  validatePath,
  type Entry,
  type SearchHit,
  type Provider,
  type AgentEvent,
  type Approval,
  type SessionInfo,
  type ProjectInfo,
  type SessionStatus,
  type Model,
  type Message,
  mergeAgentMessage,
} from "./api";
const Editor = lazy(() =>
  import("./editor").then((module) => ({ default: module.Editor })),
);
const ClaudeTerminal = lazy(() =>
  import("./claude-terminal").then((m) => ({ default: m.ClaudeTerminal })),
);
const AgentMessage = lazy(() =>
  import("./agent-message").then((m) => ({ default: m.AgentMessage })),
);
import "./styles.css";
import mateMark from "../design-system/mate.svg";
import { normalizeTheme, useTheme } from "./theme";
import { FilePreview } from "./file-preview";
import { moveDestination } from "./explorer-actions";
import { isBrowserShortcut } from "./browser-shortcuts";
import {
  colorKeys,
  defaultPalette,
  parsePalette,
  validatePalette,
  type Palette as MatePalette,
} from "./palette";
type Buffer = { path: string; original: string; text: string };
const readSize = (key: string, fallback: number, min: number, max: number) => {
  try {
    const value = Number(localStorage.getItem(key));
    return Number.isFinite(value) && value >= min && value <= max
      ? value
      : fallback;
  } catch {
    return fallback;
  }
};
const providerNames: Record<string, string> = {
  codex: "Codex",
  claude: "Claude Code",
};
type Panel = "sessions" | "content" | "explorer";
const defaultPanels: Panel[] = ["sessions", "content", "explorer"];
function readPanels(): Panel[] {
  try {
    const stored: unknown = JSON.parse(
      localStorage.getItem("mate-panels") || "null",
    );
    if (
      Array.isArray(stored) &&
      stored.length === 3 &&
      defaultPanels.every((p) => stored.includes(p))
    )
      return stored as Panel[];
  } catch {
    /* use default */
  }
  return defaultPanels;
}
function readPanelVisible(key: string): boolean {
  try {
    return localStorage.getItem(key) !== "false";
  } catch {
    return true;
  }
}
function App() {
  const appearance = useTheme();
  const [paletteDraft, setPaletteDraft] = useState<MatePalette>(
    () => appearance.palette ?? defaultPalette,
  );
  const [paletteMode, setPaletteMode] = useState<"light" | "dark">(
    appearance.resolved,
  );
  const [paletteError, setPaletteError] = useState("");
  const paletteInput = useRef<HTMLInputElement>(null);
  const [workspace, setWorkspace] = useState<string>(
    native ? "" : "mate-sample",
  );
  const [nodes, setNodes] = useState<Record<string, Entry[]>>({});
  const [expanded, setExpanded] = useState(new Set<string>());
  const [buffers, setBuffers] = useState<Buffer[]>([]);
  const [activePath, setActivePath] = useState<string | null>(null);
  const [openSessionIds, setOpenSessionIds] = useState<string[]>([]);
  const [previewPath, setPreviewPath] = useState<string | null>(null);
  const [diskChanged, setDiskChanged] = useState(false);
  const buffer = buffers.find((b) => b.path === activePath) ?? null;
  const addBuffer = (value: Buffer) => {
    setBuffers((all) =>
      all.some((b) => b.path === value.path)
        ? all.map((b) => (b.path === value.path ? value : b))
        : [...all, value],
    );
    setActivePath(value.path);
  };
  const [providers, setProviders] = useState<Provider[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [terminalVisible, setTerminalVisible] = useState(false);
  const [terminalActive, setTerminalActive] = useState(false);
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [projects, setProjects] = useState<ProjectInfo[]>([]);
  const [selectedSession, setSelectedSession] = useState<string | null>(null);
  const [loadingSession, setLoadingSession] = useState(false);
  const [archiveQuery, setArchiveQuery] = useState<string | null>(null);
  const [renameSession, setRenameSession] = useState(false);
  const [sessionTitle, setSessionTitle] = useState("");
  const [models, setModels] = useState<Model[]>([]);
  const [model, setModel] = useState<string | null>(null);
  const [effort, setEffort] = useState<string | null>(null);
  const [discovering, setDiscovering] = useState(false);
  const [writable, setWritable] = useState(false);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const currentPrompt = useRef("");
  const eventQueue = useRef<AgentEvent[]>([]);
  const frame = useRef<number | null>(null);
  const [prompt, setPrompt] = useState("");
  const [composerMenu, setComposerMenu] = useState<
    | "project-heading"
    | "project-footer"
    | "provider"
    | "model"
    | "access"
    | null
  >(null);
  const [projectQuery, setProjectQuery] = useState("");
  const [modelQuery, setModelQuery] = useState("");
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState("Ready");
  const [error, setError] = useState(false);
  const [createMode, setCreateMode] = useState(false);
  const [newProjectMode, setNewProjectMode] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [newPath, setNewPath] = useState("");
  const [newDirectoryMode, setNewDirectoryMode] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const draggingEntry = useRef<Entry | null>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const [contextMenu, setContextMenu] = useState<{
    entry: Entry;
    x: number;
    y: number;
  } | null>(null);
  useEffect(() => {
    if (!contextMenu) return;
    contextMenuRef.current?.querySelector("button")?.focus();
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setContextMenu(null);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [contextMenu]);
  const [moveMode, setMoveMode] = useState(false);
  const [movePath, setMovePath] = useState("");
  const [searchMode, setSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [deleteMode, setDeleteMode] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Entry | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [settingsSection, setSettingsSection] = useState<
    "general" | "appearance" | "agents" | "layout"
  >("general");
  const [mobilePane, setMobilePane] = useState<"agent" | "editor">("agent");
  const [sidebar, setSidebar] = useState(() =>
    readPanelVisible("mate-sessions-visible"),
  );
  const [explorerVisible, setExplorerVisible] = useState(() =>
    readPanelVisible("mate-explorer-visible"),
  );
  const [panelOrder, setPanelOrder] = useState<Panel[]>(readPanels);
  const [sidebarWidth, setSidebarWidth] = useState(() =>
    readSize("mate-sidebar-width", 226, 170, 420),
  );
  const [editorWidth, setEditorWidth] = useState(() =>
    readSize("mate-explorer-width", 260, 190, 520),
  );
  const layoutRef = useRef<HTMLDivElement>(null);
  const runId = useRef("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const selectedSessionInfo = sessions.find((s) => s.id === selectedSession);
  const dirty = !!buffer && buffer.text !== buffer.original;
  const anyDirty = buffers.some((b) => b.text !== b.original);
  useEffect(() => {
    try {
      localStorage.setItem("mate-sidebar-width", String(sidebarWidth));
      localStorage.setItem("mate-explorer-width", String(editorWidth));
      localStorage.setItem("mate-panels", JSON.stringify(panelOrder));
    } catch {
      /* layout still works without persistence */
    }
  }, [sidebarWidth, editorWidth, panelOrder]);
  useEffect(() => {
    try {
      localStorage.setItem("mate-sessions-visible", String(sidebar));
      localStorage.setItem("mate-explorer-visible", String(explorerVisible));
    } catch {
      /* visibility remains usable without persistence */
    }
  }, [sidebar, explorerVisible]);
  const resize = (part: "sidebar" | "editor", event: React.PointerEvent) => {
    event.preventDefault();
    const move = (e: PointerEvent) => {
      if (part === "sidebar") {
        const pane = layoutRef.current
          ?.querySelector(".sidebar")
          ?.getBoundingClientRect();
        if (pane)
          setSidebarWidth(
            Math.max(
              170,
              Math.min(
                420,
                panelOrder.indexOf("sessions") > panelOrder.indexOf("content")
                  ? pane.right - e.clientX
                  : e.clientX - pane.left,
              ),
            ),
          );
      }
      if (part === "editor") {
        const pane = layoutRef.current
          ?.querySelector(".file-tree")
          ?.getBoundingClientRect();
        if (pane)
          setEditorWidth(
            Math.max(
              190,
              Math.min(
                520,
                panelOrder.indexOf("explorer") > panelOrder.indexOf("content")
                  ? pane.right - e.clientX
                  : e.clientX - pane.left,
              ),
            ),
          );
      }
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop, { once: true });
    window.addEventListener("pointercancel", stop, { once: true });
  };
  const status = (text: string, failed = false) => {
    setNotice(text);
    setError(failed);
  };
  const catchError = (e: unknown) =>
    status(String(e instanceof Error ? e.message : e), true);
  const refresh = async (relative = "") => {
    try {
      const entries = await api.list(relative);
      setNodes((n) => ({ ...n, [relative]: entries }));
    } catch (e) {
      catchError(e);
    }
  };
  const refreshAll = async () => {
    await refresh();
    for (const p of expanded) await refresh(p);
    status("Explorer refreshed");
  };
  const detect = async () => {
    try {
      setProviders(await api.providers());
    } catch (e) {
      catchError(e);
    }
  };
  const refreshSessions = async () => {
    try {
      setSessions(await api.sessions());
    } catch (e) {
      catchError(e);
    }
  };
  const refreshProjects = async () => {
    try {
      setProjects(await api.projects());
    } catch (e) {
      catchError(e);
    }
  };
  const listModels = async () => {
    if (discovering || running || terminalActive || !workspace || !native)
      return;
    if (
      !confirm(
        "Ask the installed Codex CLI for its model catalog? This may use your provider connection, but does not start inference.",
      )
    )
      return;
    setDiscovering(true);
    try {
      const found = await api.models();
      setModels(found);
      status(found.length ? "Model catalog loaded" : "No models returned");
    } catch (e) {
      catchError(e);
    } finally {
      setDiscovering(false);
    }
  };
  const selectSession = async (id: string | null) => {
    if (running || discovering || terminalActive || loadingSession) return;
    if (anyDirty && !confirm("Discard unsaved edits?")) return;
    if (prompt.trim() && !confirm("Discard the unsent message?")) return;
    setLoadingSession(true);
    let historyUnavailable = false;
    try {
      if (id) {
        const project = await api.openSession(id);
        void refreshProjects();
        setWorkspace(project.name);
        setNodes({});
        setExpanded(new Set());
        setSelectedEntry(null);
        setBuffers([]);
        setPreviewPath(null);
        await refresh();
        try {
          setMessages(await api.history(id));
        } catch (e) {
          setMessages([]);
          catchError(e);
          historyUnavailable = true;
        }
      } else {
        setMessages([]);
      }
    } catch (e) {
      catchError(e);
      return;
    } finally {
      setLoadingSession(false);
    }
    setTerminalVisible(false);
    setComposerMenu(null);
    setSelectedSession(id);
    if (id) setOpenSessionIds((all) => (all.includes(id) ? all : [...all, id]));
    setActivePath(null);
    setApprovals([]);
    setPrompt("");
    const defaults = forAnotherSession({ writable, model, effort });
    setWritable(defaults.writable);
    setModel(defaults.model);
    setEffort(defaults.effort);
    if (!historyUnavailable)
      status(id ? "Session opened" : "New session ready");
  };
  const updateSelectedSession = async (changes: {
    title?: string;
    status?: SessionStatus;
    archived?: boolean;
  }) => {
    if (!selectedSession) return;
    try {
      await api.updateSession(selectedSession, changes);
      await refreshSessions();
      if (changes.archived) await selectSession(null);
      setRenameSession(false);
      status("Session updated");
    } catch (e) {
      catchError(e);
    }
  };
  const decide = async (
    token: string,
    decision: "accept" | "decline" | "cancel",
  ) => {
    try {
      await api.approve(runId.current, token, decision);
      setApprovals((a) => a.filter((x) => x.token !== token));
    } catch (e) {
      catchError(e);
    }
  };
  useEffect(() => {
    if (!native) void refresh();
    void detect();
    void refreshSessions();
    void refreshProjects();
  }, []);
  useEffect(() => {
    let dispose: (() => void) | undefined;
    let ended = false;
    api
      .onAgent((ev: AgentEvent) => {
        if (ev.run_id !== runId.current) return;
        // Coalesce bursty JSON-RPC output; flush before control events.
        if (
          ev.kind === "delta" ||
          ev.kind === "message" ||
          ev.kind === "status" ||
          ev.kind === "error"
        ) {
          if (ev.kind === "message" && ev.item_id) {
            eventQueue.current = eventQueue.current.filter(
              (x) => x.item_id !== ev.item_id,
            );
            if (eventQueue.current.length >= 256) eventQueue.current.shift();
            eventQueue.current.push(ev);
          } else if (eventQueue.current.length < 256)
            eventQueue.current.push(ev);
          if (frame.current === null)
            frame.current = requestAnimationFrame(() => {
              frame.current = null;
              const batch = eventQueue.current.splice(0);
              setMessages((m) => batch.reduce(mergeAgentMessage, m));
            });
          return;
        }
        const batch = eventQueue.current.splice(0);
        if (batch.length)
          setMessages((m) => batch.reduce(mergeAgentMessage, m));
        if (ev.kind === "session") {
          setSelectedSession(ev.session_id ?? null);
          if (ev.session_id)
            setOpenSessionIds((all) =>
              all.includes(ev.session_id!) ? all : [...all, ev.session_id!],
            );
          void refreshSessions();
          return;
        }
        if (ev.kind === "history") {
          setMessages([
            ...(ev.history ?? []),
            { kind: "user", text: currentPrompt.current },
          ]);
          return;
        }
        if (ev.kind === "approval" && ev.approval) {
          const a = ev.approval;
          setApprovals((old) => [...old, a]);
          return;
        }
        if (ev.kind === "approval_closed") {
          setApprovals((a) => a.filter((x) => x.token !== ev.text));
          return;
        }
        if (ev.kind === "end") {
          setRunning(false);
          setApprovals([]);
          runId.current = "";
          return;
        }
      })
      .then((f) => {
        if (ended) f();
        else dispose = f;
      })
      .catch(catchError);
    return () => {
      ended = true;
      dispose?.();
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
    };
  }, []);
  useEffect(() => {
    if (scrollRef.current)
      scrollRef.current.scrollTop = messages.length
        ? scrollRef.current.scrollHeight
        : 0;
  }, [messages]);
  useEffect(() => {
    const field = promptRef.current;
    if (!field) return;
    field.style.height = "auto";
    field.style.height = `${Math.min(field.scrollHeight, 220)}px`;
    field.style.overflowY = field.scrollHeight > 220 ? "auto" : "hidden";
  }, [prompt, terminalVisible]);
  useEffect(() => {
    setDiskChanged(false);
    if (!native || !buffer) return;
    let alive = true;
    const check = async () => {
      try {
        const current = await api.read(buffer.path);
        if (alive && current !== buffer.original) setDiskChanged(true);
      } catch {
        if (alive) setDiskChanged(true);
      }
    };
    const timer = window.setInterval(() => void check(), 3000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [buffer?.path, buffer?.original]);
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (anyDirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [anyDirty]);
  const adoptProject = async (w: { name: string }) => {
    setWorkspace(w.name);
    setSelectedSession(null);
    setApprovals([]);
    setModels([]);
    setModel(null);
    setEffort(null);
    setWritable(false);
    setTerminalVisible(false);
    setComposerMenu(null);
    void refreshSessions();
    void refreshProjects();
    setNodes({});
    setExpanded(new Set());
    setSelectedEntry(null);
    setBuffers([]);
    setActivePath(null);
    setPreviewPath(null);
    setOpenSessionIds([]);
    setMessages([]);
    await refresh();
    status("Project ready");
  };
  const openWorkspace = async () => {
    if (running || discovering || terminalActive)
      return status("Cancel agent first", true);
    if (anyDirty && !confirm("Discard unsaved edits?")) return;
    try {
      const w = await api.open();
      if (w) await adoptProject(w);
    } catch (e) {
      catchError(e);
    }
  };
  const openNoProject = async () => {
    if (running || discovering || terminalActive || loadingSession) return;
    if (anyDirty && !confirm("Discard unsaved edits?")) return;
    try {
      await adoptProject(await api.emptyWorkspace());
    } catch (e) {
      catchError(e);
    }
  };
  const createProject = async () => {
    if (running || discovering || terminalActive || loadingSession) return;
    if (!validatePath(newProjectName) || newProjectName.includes("/")) return;
    if (anyDirty && !confirm("Discard unsaved edits?")) return;
    try {
      const project = await api.createProject(newProjectName);
      if (project) {
        await adoptProject(project);
        setNewProjectMode(false);
        status("Project created");
      }
    } catch (e) {
      catchError(e);
    }
  };
  const openRecentProject = async (
    id: string,
    source: "registry" | "session",
  ) => {
    if (running || discovering || terminalActive || loadingSession) return;
    if (anyDirty && !confirm("Discard unsaved edits?")) return;
    try {
      await adoptProject(
        await (source === "registry"
          ? api.openProject(id)
          : api.openSession(id)),
      );
    } catch (e) {
      catchError(e);
    }
  };
  const openFile = async (path: string) => {
    if (buffer?.path === path) return;
    if (buffers.some((b) => b.path === path)) {
      setActivePath(path);
      setMobilePane("editor");
      return;
    }
    try {
      const text = await api.read(path);
      addBuffer({ path, original: text, text });
      setMobilePane("editor");
      status("Opened " + path);
    } catch (e) {
      catchError(e);
    }
  };
  const closeTab = (path: string) => {
    const tab = buffers.find((b) => b.path === path);
    if (
      tab &&
      tab.text !== tab.original &&
      !confirm(`Discard unsaved edits in ${path}?`)
    )
      return;
    const remaining = buffers.filter((b) => b.path !== path);
    setBuffers(remaining);
    if (previewPath === path) setPreviewPath(null);
    if (activePath === path) setActivePath(remaining.at(-1)?.path ?? null);
  };
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.altKey && !event.shiftKey) {
        if (event.key === "1" || event.key === "2") {
          event.preventDefault();
          if (event.key === "1") setSidebar((visible) => !visible);
          else setExplorerVisible((visible) => !visible);
        }
        return;
      }
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "p" && workspace) {
        event.preventDefault();
        setSearchQuery("");
        setSearchHits([]);
        setSearchMode(true);
      } else if (key === "w" && activePath) {
        event.preventDefault();
        closeTab(activePath);
      } else if (event.key === "Tab" && buffers.length > 1) {
        event.preventDefault();
        const index = buffers.findIndex((b) => b.path === activePath);
        setActivePath(
          buffers[
            (index + (event.shiftKey ? buffers.length - 1 : 1)) % buffers.length
          ].path,
        );
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [workspace, buffers, activePath]);
  const toggleFolder = async (path: string) => {
    if (expanded.has(path)) {
      setExpanded((s) => {
        const n = new Set(s);
        n.delete(path);
        return n;
      });
    } else {
      setExpanded((s) => new Set(s).add(path));
      await refresh(path);
    }
  };
  const saving = useRef(new Set<string>());
  const failedSave = useRef(new Map<string, string>());
  const saveBuffer = useCallback(async (item: Buffer, force = false) => {
    if (item.text === item.original || saving.current.has(item.path)) return;
    if (!force && failedSave.current.get(item.path) === item.text) return;
    saving.current.add(item.path);
    try {
      await api.save(item.path, item.original, item.text);
      setBuffers((all) =>
        all.map((b) =>
          b.path === item.path && b.original === item.original
            ? { ...b, original: item.text }
            : b,
        ),
      );
      failedSave.current.delete(item.path);
      status("Saved " + item.path);
    } catch (e) {
      failedSave.current.set(item.path, item.text);
      catchError(e);
    } finally {
      saving.current.delete(item.path);
    }
  }, []);
  const save = useCallback(() => {
    if (buffer) void saveBuffer(buffer, true);
  }, [buffer, saveBuffer]);
  useEffect(() => {
    const pending = buffers.filter(
      (b) => b.text !== b.original && failedSave.current.get(b.path) !== b.text,
    );
    if (!pending.length) return;
    const timer = window.setTimeout(() => {
      pending.forEach((b) => void saveBuffer(b));
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [buffers, saveBuffer]);
  const reloadFile = async () => {
    if (
      !buffer ||
      (dirty && !confirm(`Discard unsaved edits in ${buffer.path}?`))
    )
      return;
    try {
      const text = await api.read(buffer.path);
      setBuffers((all) =>
        all.map((b) =>
          b.path === buffer.path ? { ...b, original: text, text } : b,
        ),
      );
      setDiskChanged(false);
      status("Reloaded " + buffer.path);
    } catch (e) {
      catchError(e);
    }
  };
  const create = async () => {
    try {
      if (!validatePath(newPath)) throw Error("Use a valid relative path");
      await api.create(newPath);
      const parent = newPath.split("/").slice(0, -1).join("/");
      if (parent) {
        setExpanded((s) => new Set(s).add(parent));
      }
      await refresh(parent);
      addBuffer({ path: newPath, original: "", text: "" });
      setMobilePane("editor");
      setCreateMode(false);
      setNewPath("");
      status("File created");
    } catch (e) {
      catchError(e);
    }
  };
  const createDirectory = async () => {
    try {
      if (!validatePath(newPath)) throw Error("Use a valid relative path");
      await api.createDirectory(newPath);
      const parent = newPath.split("/").slice(0, -1).join("/");
      await refresh(parent);
      setNewDirectoryMode(false);
      setNewPath("");
      status("Folder created");
    } catch (e) {
      catchError(e);
    }
  };
  const moveEntry = async (entry: Entry, destination: string) => {
    try {
      if (!validatePath(destination) || destination === entry.path)
        throw Error("Choose a new valid path");
      if (
        buffers.some(
          (b) =>
            (b.path === entry.path || b.path.startsWith(entry.path + "/")) &&
            b.text !== b.original,
        )
      )
        throw Error("Save or close unsaved files before moving");
      await api.move(entry.path, destination);
      const relocate = (path: string) =>
        path === entry.path || path.startsWith(entry.path + "/")
          ? destination + path.slice(entry.path.length)
          : path;
      setBuffers((all) => all.map((b) => ({ ...b, path: relocate(b.path) })));
      setActivePath((p) => (p ? relocate(p) : null));
      setPreviewPath((p) => (p ? relocate(p) : null));
      setExpanded(new Set());
      setNodes({});
      await refresh();
      setSelectedEntry(null);
      setMoveMode(false);
      setRenamingPath(null);
      status("Moved to " + destination);
    } catch (e) {
      catchError(e);
    }
  };
  const moveSelected = async () => {
    if (selectedEntry) await moveEntry(selectedEntry, movePath);
  };
  const beginRename = (entry: Entry) => {
    setContextMenu(null);
    setSelectedEntry(entry);
    setRenameValue(entry.name);
    setRenamingPath(entry.path);
  };
  const finishRename = async (entry: Entry) => {
    const name = renameValue.trim();
    if (
      !name ||
      name.includes("/") ||
      name.includes("\\") ||
      name === "." ||
      name === ".."
    ) {
      status("Use a valid file or folder name", true);
      return;
    }
    const parent = entry.path.split("/").slice(0, -1).join("/");
    const destination = parent ? `${parent}/${name}` : name;
    if (destination === entry.path) return setRenamingPath(null);
    await moveEntry(entry, destination);
  };
  const beginDelete = (entry: Entry) => {
    setContextMenu(null);
    setSelectedEntry(entry);
    setDeleteTarget(entry);
    setDeleteConfirm("");
    setDeleteMode(true);
  };
  const searchFiles = async () => {
    try {
      setSearchHits(await api.search(searchQuery));
    } catch (e) {
      catchError(e);
    }
  };
  const deleteFile = async () => {
    if (!deleteTarget) return;
    try {
      const path = deleteTarget.path;
      if (deleteTarget.directory) await api.removeDirectory(path);
      else await api.delete(path, deleteConfirm);
      await refresh(path.split("/").slice(0, -1).join("/"));
      setBuffers((all) => all.filter((b) => b.path !== path));
      setActivePath((active) =>
        active === path
          ? (buffers.find((b) => b.path !== path)?.path ?? null)
          : active,
      );
      setDeleteMode(false);
      setDeleteTarget(null);
      setSelectedEntry(null);
      setDeleteConfirm("");
      status(deleteTarget.directory ? "Empty folder removed" : "File deleted");
    } catch (e) {
      catchError(e);
    }
  };
  const start = async () => {
    if (
      running ||
      discovering ||
      terminalActive ||
      loadingSession ||
      !prompt.trim() ||
      !workspace
    )
      return;
    if (!native) return status("Browser preview cannot invoke providers", true);
    if (
      !confirm(
        "Send this prompt to the installed Codex CLI? Your provider applies account usage limits and billing. Prompt and workspace context may leave your machine. " +
          (writable
            ? "Workspace-write is enabled; changes inside selected root may be made."
            : "Read-only sandbox is requested; approvals are explicitly requested from you.") +
          " Native approvals are per request.",
      )
    )
      return;
    const id = crypto.randomUUID();
    runId.current = id;
    const value = prompt.trim();
    currentPrompt.current = value;
    setApprovals([]);
    eventQueue.current = [];
    setMessages((m) => [...m, { kind: "user", text: value }]);
    setPrompt("");
    setRunning(true);
    try {
      await api.start(value, id, selectedSession, model, effort, writable);
    } catch (e) {
      setRunning(false);
      catchError(e);
    }
  };
  const cancel = async () => {
    try {
      await api.cancel();
      status("Cancellation requested");
    } catch (e) {
      catchError(e);
    }
  };
  function tree(relative: string, depth = 0): React.ReactNode {
    return (nodes[relative] ?? []).map((e) => (
      <React.Fragment key={e.path}>
        {renamingPath === e.path ? (
          <input
            className="tree-rename"
            style={{ marginLeft: 12 + depth * 15 }}
            aria-label={`Rename ${e.path}`}
            autoFocus
            value={renameValue}
            onChange={(event) => setRenameValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void finishRename(e);
              if (event.key === "Escape") setRenamingPath(null);
            }}
            onBlur={() => setRenamingPath(null)}
          />
        ) : (
          <button
            className={
              "tree-row " +
              (dropTarget === e.path ? "drop-target " : "") +
              (selectedEntry?.path === e.path || buffer?.path === e.path
                ? "selected"
                : "")
            }
            style={{ paddingLeft: 12 + depth * 15 }}
            draggable
            onDragStart={(event) => {
              draggingEntry.current = e;
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("application/x-mate-entry", e.path);
            }}
            onDragEnd={() => {
              draggingEntry.current = null;
              setDropTarget(null);
            }}
            onDragOver={(event) => {
              if (
                e.directory &&
                draggingEntry.current &&
                moveDestination(draggingEntry.current, e)
              ) {
                event.preventDefault();
                event.stopPropagation();
                event.dataTransfer.dropEffect = "move";
                setDropTarget(e.path);
              }
            }}
            onDragLeave={() => {
              if (dropTarget === e.path) setDropTarget(null);
            }}
            onDrop={(event) => {
              event.preventDefault();
              event.stopPropagation();
              const source = draggingEntry.current;
              const destination = source && moveDestination(source, e);
              draggingEntry.current = null;
              setDropTarget(null);
              if (source && destination) void moveEntry(source, destination);
            }}
            onClick={() => {
              setSelectedEntry(e);
              e.directory ? void toggleFolder(e.path) : void openFile(e.path);
            }}
            onDoubleClick={() => beginRename(e)}
            onContextMenu={(event) => {
              event.preventDefault();
              setSelectedEntry(e);
              setContextMenu({
                entry: e,
                x: Math.min(event.clientX, innerWidth - 180),
                y: Math.min(event.clientY, innerHeight - 240),
              });
            }}
            aria-expanded={e.directory ? expanded.has(e.path) : undefined}
            title={e.path}
          >
            {e.directory ? (
              expanded.has(e.path) ? (
                <ChevronDown size={12} />
              ) : (
                <ChevronRight size={12} />
              )
            ) : (
              <span className="tree-spacer" />
            )}
            {e.directory ? (
              <Folder size={15} className="folder-icon" />
            ) : e.name.endsWith(".md") ? (
              <FileText size={15} />
            ) : (
              <FileCode2 size={15} className="code-icon" />
            )}
            <span>{e.name}</span>
          </button>
        )}
        {e.directory && expanded.has(e.path) && tree(e.path, depth + 1)}
      </React.Fragment>
    ));
  }
  const codex = providers.find((p) => p.id === "codex");
  const claude = providers.find((p) => p.id === "claude");
  const modelEfforts =
    (models.find((m) => m.id === model) ?? models.find((m) => m.default))
      ?.efforts ?? [];
  const selectedModel = models.find((m) => m.id === model);
  const recentProjects = [
    ...projects.map((p) => ({
      id: p.id,
      name: p.name,
      source: "registry" as const,
    })),
    ...Array.from(new Map(sessions.map((s) => [s.project, s])).values())
      .filter((s) => !projects.some((p) => p.name === s.project))
      .map((s) => ({ id: s.id, name: s.project, source: "session" as const })),
  ].filter((p) => p.name.toLowerCase().includes(projectQuery.toLowerCase()));
  const toggleComposerMenu = (menu: typeof composerMenu) => {
    setComposerMenu((current) => (current === menu ? null : menu));
    if (menu?.startsWith("project")) setProjectQuery("");
    if (menu === "model") setModelQuery("");
  };
  const projectOptions = (
    <>
      <input
        autoFocus
        className="composer-menu-search"
        aria-label="Search recent projects"
        placeholder="Search projects…"
        value={projectQuery}
        onChange={(event) => setProjectQuery(event.target.value)}
      />
      {recentProjects.length > 0 && (
        <div className="composer-menu-section">
          <small>Recent projects</small>
          {recentProjects.map((s) => (
            <button
              key={s.id}
              className="composer-menu-item"
              onClick={() => void openRecentProject(s.id, s.source)}
            >
              <FolderOpen size={15} />
              <span>
                <strong>{s.name}</strong>
                <small>
                  {s.source === "registry"
                    ? "Local project"
                    : "From a saved session"}
                </small>
              </span>
              {s.name === workspace && (
                <Check size={14} className="menu-check" />
              )}
            </button>
          ))}
        </div>
      )}
      <button
        className="composer-menu-item composer-menu-add"
        onClick={() => void openWorkspace()}
      >
        <Plus size={15} /> Open local folder…
      </button>
      <button
        className="composer-menu-item composer-menu-add"
        disabled={!native}
        onClick={() => {
          setNewProjectName("");
          setNewProjectMode(true);
          setComposerMenu(null);
        }}
      >
        <Plus size={15} /> Create project in a chosen folder…
      </button>
      <button
        className="composer-menu-item composer-menu-add"
        disabled={!native}
        onClick={() => void openNoProject()}
      >
        <MessageSquare size={15} /> Start without a project
      </button>
    </>
  );
  const visibleSessions = sessions.filter((s) => !s.archived);
  const archivedSessions = sessions.filter(
    (s) =>
      s.archived &&
      (s.title + " " + s.project)
        .toLowerCase()
        .includes((archiveQuery ?? "").toLowerCase()),
  );
  const statusOf = (s: SessionInfo): SessionStatus =>
    s.id === selectedSession && running ? "in_progress" : s.status;
  const sessionRow = (s: SessionInfo) => (
    <button
      key={s.id}
      className={"thread " + (selectedSession === s.id ? "active" : "")}
      disabled={running || discovering || terminalActive || loadingSession}
      onClick={() => void selectSession(s.id)}
    >
      <MessageSquare size={15} />
      <span>
        <strong>{s.title}</strong>
        <small>{s.project} · Codex</small>
      </span>
      {selectedSession === s.id && <i className="thread-dot" />}
    </button>
  );
  const importPaletteText = (value: string) => {
    try {
      const palette = parsePalette(value);
      setPaletteDraft(palette);
      appearance.setPalette(palette);
      setPaletteError("");
      status("Palette imported");
    } catch (e) {
      setPaletteError(String(e instanceof Error ? e.message : e));
    }
  };
  const exportPalette = async () => {
    try {
      const value = JSON.stringify(validatePalette(paletteDraft), null, 2);
      if (native) {
        if (await api.exportPalette(value)) status("Palette exported");
      } else {
        const url = URL.createObjectURL(
          new Blob([value], { type: "application/json" }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = "mate-palette.json";
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        status("Palette exported");
      }
      setPaletteError("");
    } catch (e) {
      setPaletteError(String(e instanceof Error ? e.message : e));
    }
  };
  const importPalette = async () => {
    if (!native) return paletteInput.current?.click();
    try {
      const text = await api.importPalette();
      if (text) importPaletteText(text);
    } catch (e) {
      setPaletteError(String(e instanceof Error ? e.message : e));
    }
  };
  return (
    <div className="app">
      <header className="title-bar">
        <div className="brand">
          <img className="logo" src={mateMark} alt="" draggable={false} />
          <div className="brand-copy">
            <b>
              mate<span className="brand-dot">.</span>
            </b>
            <small>Made in Argentina 🧉</small>
          </div>
          <span className="badge">0.2.0-alpha.4</span>
        </div>
        <div className="top-location">
          <FolderOpen size={15} />
          <span>{workspace || "Choose a project"}</span>
          <ChevronRight size={13} />
          <span className="dim">
            {selectedSessionInfo?.title ?? "New session"}
          </span>
        </div>
        <div className="title-actions">
          <button
            className="secondary new-thread-button"
            disabled={running || discovering || terminalActive}
            onClick={() => void selectSession(null)}
          >
            <Plus size={15} /> New thread
          </button>
          <button
            className="icon-button"
            title="Toggle sessions panel (Ctrl+Alt+1)"
            aria-label="Toggle sessions panel"
            aria-pressed={sidebar}
            onClick={() => setSidebar((visible) => !visible)}
          >
            <PanelLeft size={17} />
          </button>
          <button
            className="icon-button"
            title="Toggle explorer panel (Ctrl+Alt+2)"
            aria-label="Toggle explorer panel"
            aria-pressed={explorerVisible}
            onClick={() => setExplorerVisible((visible) => !visible)}
          >
            <PanelRight size={17} />
          </button>
          <button
            className="icon-button"
            title="Settings"
            aria-label="Settings"
            onClick={() => {
              setSettingsSection("general");
              setShowSettings(true);
            }}
          >
            <Settings2 size={17} />
          </button>
        </div>
      </header>
      {!native && (
        <div className="preview-banner">
          <Info size={14} /> Browser preview · sample files only. Open the
          native Mate app for real filesystem and Codex.
        </div>
      )}
      <div
        className={"workspace-layout " + (!workspace ? "starting" : "")}
        ref={layoutRef}
      >
        <div
          className={
            "workspace-stage " +
            (activePath ? "file-active" : "session-active") +
            (!sidebar ? " hide-sessions" : "") +
            (!explorerVisible ? " hide-explorer" : "") +
            (panelOrder.indexOf("sessions") > panelOrder.indexOf("content")
              ? " sessions-after-content"
              : "") +
            (panelOrder.indexOf("explorer") > panelOrder.indexOf("content")
              ? " explorer-after-content"
              : "")
          }
          style={
            {
              "--sidebar-width": `${sidebarWidth}px`,
              "--editor-width": `${editorWidth}px`,
              "--sessions-column": panelOrder.indexOf("sessions") + 1,
              "--content-column": panelOrder.indexOf("content") + 1,
              "--explorer-column": panelOrder.indexOf("explorer") + 1,
              gridTemplateColumns: panelOrder
                .map((p) =>
                  p === "sessions"
                    ? sidebar
                      ? `${sidebarWidth}px`
                      : "0px"
                    : p === "explorer"
                      ? explorerVisible
                        ? `${editorWidth}px`
                        : "0px"
                      : "minmax(0, 1fr)",
                )
                .join(" "),
            } as React.CSSProperties
          }
        >
          {sidebar && (
            <aside className="sidebar">
              <div className="pane-heading">
                <span>SESSIONS</span>
              </div>
              <div className="session-list">
                <button
                  className={"thread " + (!selectedSession ? "active" : "")}
                  disabled={running || discovering || terminalActive}
                  onClick={() => void selectSession(null)}
                >
                  <Plus size={16} />
                  <span>
                    <strong>New session</strong>
                    <small>{workspace || "Choose a project"}</small>
                  </span>
                </button>
                {(["in_progress", "waiting_user", "completed"] as const).map(
                  (group) => {
                    const items = visibleSessions.filter(
                      (s) => statusOf(s) === group,
                    );
                    return items.length ? (
                      <div className="session-group" key={group}>
                        <div className="session-group-title">
                          {
                            {
                              in_progress: "In progress",
                              waiting_user: "Waiting for you",
                              completed: "Completed",
                            }[group]
                          }
                        </div>
                        {items.map(sessionRow)}
                      </div>
                    ) : null;
                  },
                )}
                <button
                  className="archive-toggle"
                  onClick={() =>
                    setArchiveQuery(archiveQuery === null ? "" : null)
                  }
                >
                  Archived sessions
                </button>
                {archiveQuery !== null && (
                  <div className="archive-search">
                    <input
                      aria-label="Search archived sessions"
                      placeholder="Search archived sessions"
                      value={archiveQuery}
                      onChange={(e) => setArchiveQuery(e.target.value)}
                    />
                    {archivedSessions.map(sessionRow)}
                  </div>
                )}
              </div>
            </aside>
          )}
          {sidebar && (
            <div
              className="pane-resizer vertical"
              role="separator"
              tabIndex={0}
              aria-label="Resize sessions panel"
              aria-orientation="vertical"
              aria-valuenow={Math.round(sidebarWidth)}
              aria-valuemin={170}
              aria-valuemax={420}
              onPointerDown={(e) => resize("sidebar", e)}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft")
                  setSidebarWidth(
                    Math.max(
                      170,
                      Math.min(
                        420,
                        sidebarWidth +
                          (panelOrder.indexOf("sessions") >
                          panelOrder.indexOf("content")
                            ? 20
                            : -20),
                      ),
                    ),
                  );
                if (e.key === "ArrowRight")
                  setSidebarWidth(
                    Math.max(
                      170,
                      Math.min(
                        420,
                        sidebarWidth +
                          (panelOrder.indexOf("sessions") >
                          panelOrder.indexOf("content")
                            ? -20
                            : 20),
                      ),
                    ),
                  );
              }}
            />
          )}
          <main
            className={
              "agent-pane " +
              (!selectedSession && messages.length === 0 ? "landing " : "") +
              (mobilePane === "editor" ? "mobile-hidden" : "")
            }
          >
            <div className="pane-top">
              <button
                className="icon-button"
                title="Toggle sessions"
                onClick={() => setSidebar(!sidebar)}
              >
                <PanelLeft size={17} />
              </button>
              <div>
                <h2>
                  {terminalVisible
                    ? "Claude Code"
                    : (selectedSessionInfo?.title ?? "New session")}
                </h2>
                <small>
                  {(selectedSessionInfo?.project ?? workspace) ||
                    "Choose a project to begin"}
                </small>
              </div>
              {selectedSessionInfo && !running && !terminalActive && (
                <div className="session-controls">
                  <select
                    aria-label="Session status"
                    value={selectedSessionInfo.status}
                    onChange={(e) =>
                      void updateSelectedSession({
                        status: e.target.value as SessionStatus,
                      })
                    }
                  >
                    <option value="in_progress">In progress</option>
                    <option value="waiting_user">Waiting for you</option>
                    <option value="completed">Completed</option>
                  </select>
                  <button
                    className="icon-button"
                    title="Rename session"
                    onClick={() => {
                      setSessionTitle(selectedSessionInfo.title);
                      setRenameSession(true);
                    }}
                  >
                    Rename
                  </button>
                  <button
                    className="icon-button"
                    title={
                      selectedSessionInfo.archived
                        ? "Restore session"
                        : "Archive session"
                    }
                    onClick={() =>
                      void updateSelectedSession({
                        archived: !selectedSessionInfo.archived,
                      })
                    }
                  >
                    {selectedSessionInfo.archived ? "Restore" : "Archive"}
                  </button>
                </div>
              )}
              <span className="subtle-badge">
                <i /> {running || terminalActive ? "Running" : "Idle"}
              </span>
            </div>
            {terminalVisible && (
              <div className="terminal-back">
                <button
                  className="secondary"
                  disabled={terminalActive}
                  onClick={() => setTerminalVisible(false)}
                >
                  Back to Codex conversation
                </button>
                <span>
                  Claude runs in its own terminal; this conversation is not
                  forwarded.
                </span>
              </div>
            )}
            {terminalVisible ? (
              <Suspense
                fallback={
                  <div className="editor-empty">Loading local terminal…</div>
                }
              >
                <ClaudeTerminal
                  onActive={setTerminalActive}
                  theme={appearance.resolved}
                />
              </Suspense>
            ) : (
              <>
                <div className="agent-content" ref={scrollRef}>
                  {messages.length === 0 ? (
                    <div className="welcome">
                      <h1>
                        What should we build{workspace ? " in " : ""}
                        {workspace && (
                          <ComposerPopover
                            id="project-heading-menu"
                            label="Choose project"
                            open={composerMenu === "project-heading"}
                            onToggle={() =>
                              toggleComposerMenu("project-heading")
                            }
                            onClose={() => setComposerMenu(null)}
                            disabled={!!selectedSession}
                            placement="below"
                            trigger={
                              <>
                                <span className="welcome-project">
                                  {workspace}
                                </span>
                                <ChevronDown size={21} />
                              </>
                            }
                          >
                            {projectOptions}
                          </ComposerPopover>
                        )}
                        ?
                      </h1>
                      {!workspace && (
                        <button
                          className="welcome-choose"
                          onClick={() => toggleComposerMenu("project-footer")}
                        >
                          Choose a local project to begin
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="messages">
                      {messages.map((m, i) => (
                        <div
                          className={"message " + m.kind}
                          key={m.itemId ?? i}
                        >
                          <span className="message-label">
                            {m.kind === "user"
                              ? "You"
                              : m.kind === "message"
                                ? "Codex"
                                : m.kind === "error"
                                  ? "Error"
                                  : "Status"}
                          </span>
                          {m.kind === "message" ? (
                            <Suspense fallback={<p>Rendering message…</p>}>
                              <AgentMessage
                                text={m.text}
                                theme={appearance.resolved}
                              />
                            </Suspense>
                          ) : (
                            <p>{m.text}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                  {approvals.map((a) => (
                    <section
                      className="approval-card"
                      key={a.token}
                      aria-label="Agent approval"
                    >
                      <div className="approval-title">
                        <Info size={16} /> Provider approval required
                      </div>
                      <p>{a.method}</p>
                      <pre>{a.details}</pre>
                      <div className="approval-actions">
                        <button
                          className="secondary"
                          onClick={() => decide(a.token, "decline")}
                        >
                          Decline
                        </button>
                        <button
                          className="secondary"
                          onClick={() => decide(a.token, "cancel")}
                        >
                          Cancel turn
                        </button>
                        <button
                          className="primary"
                          disabled={!a.allow}
                          onClick={() => {
                            if (
                              confirm(
                                "Approve this specific provider action once? It may run outside the original sandbox.",
                              )
                            )
                              void decide(a.token, "accept");
                          }}
                        >
                          Approve once
                        </button>
                      </div>
                    </section>
                  ))}
                </div>
                <div className="composer-wrap">
                  <div className="composer">
                    <textarea
                      ref={promptRef}
                      aria-label="Agent prompt"
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                          e.preventDefault();
                          void start();
                        }
                      }}
                      placeholder="Describe what you'd like to work on…"
                      maxLength={30000}
                    />
                    <div className="composer-actions">
                      <div className="provider-chip">
                        <ComposerPopover
                          id="provider-menu"
                          label="Agent provider"
                          open={composerMenu === "provider"}
                          onToggle={() => toggleComposerMenu("provider")}
                          onClose={() => setComposerMenu(null)}
                          disabled={running || discovering || terminalActive}
                          trigger={
                            <>
                              Codex <ChevronDown size={14} />
                            </>
                          }
                        >
                          <div className="composer-menu-section">
                            <small>Agent</small>
                            <button
                              className="composer-menu-item"
                              onClick={() => setComposerMenu(null)}
                            >
                              <Code2 size={15} /> Codex{" "}
                              <Check size={14} className="menu-check" />
                            </button>
                            <button
                              className="composer-menu-item"
                              disabled={
                                !native || !workspace || !claude?.installed
                              }
                              onClick={() => {
                                setComposerMenu(null);
                                setTerminalVisible(true);
                              }}
                            >
                              <Terminal size={15} /> Claude Code terminal
                            </button>
                          </div>
                        </ComposerPopover>
                        <ComposerPopover
                          id="model-menu"
                          label="Codex model and reasoning"
                          open={composerMenu === "model"}
                          onToggle={() => toggleComposerMenu("model")}
                          onClose={() => setComposerMenu(null)}
                          disabled={running || discovering}
                          className="model-popover"
                          trigger={
                            <>
                              <Code2 size={15} />{" "}
                              {selectedModel?.name ?? "CLI default"}{" "}
                              <span className="composer-trigger-muted">
                                {effort ?? "Default effort"}
                              </span>
                              <ChevronDown size={14} />
                            </>
                          }
                        >
                          <div className="model-menu-layout">
                            <div className="model-menu-models">
                              <input
                                autoFocus
                                className="composer-menu-search"
                                aria-label="Search models"
                                placeholder="Search models…"
                                value={modelQuery}
                                onChange={(e) => setModelQuery(e.target.value)}
                              />
                              <div className="composer-menu-scroll">
                                {"CLI default"
                                  .toLowerCase()
                                  .includes(modelQuery.toLowerCase()) && (
                                  <button
                                    className="composer-menu-item"
                                    onClick={() => {
                                      setModel(null);
                                      setEffort(null);
                                    }}
                                  >
                                    <span>CLI default</span>
                                    {!model && (
                                      <Check size={14} className="menu-check" />
                                    )}
                                  </button>
                                )}
                                {models
                                  .filter((m) =>
                                    m.name
                                      .toLowerCase()
                                      .includes(modelQuery.toLowerCase()),
                                  )
                                  .map((m) => (
                                    <button
                                      key={m.id}
                                      className="composer-menu-item"
                                      onClick={() => {
                                        setModel(m.id);
                                        setEffort(null);
                                      }}
                                    >
                                      <Code2 size={15} />
                                      <span>{m.name}</span>
                                      {model === m.id && (
                                        <Check
                                          size={14}
                                          className="menu-check"
                                        />
                                      )}
                                    </button>
                                  ))}
                                {models.length === 0 && (
                                  <p className="composer-menu-help">
                                    Load the installed CLI catalog to choose a
                                    model.
                                  </p>
                                )}
                              </div>
                              <button
                                className="composer-menu-item composer-menu-add"
                                onClick={() => void listModels()}
                                disabled={
                                  !native ||
                                  !workspace ||
                                  !codex?.installed ||
                                  discovering
                                }
                              >
                                <RefreshCw size={14} />{" "}
                                {discovering
                                  ? "Loading…"
                                  : "Load available models"}
                              </button>
                            </div>
                            <div className="model-menu-efforts">
                              <small>Reasoning</small>
                              <button
                                className="composer-menu-item"
                                onClick={() => setEffort(null)}
                              >
                                CLI default{" "}
                                {!effort && (
                                  <Check size={14} className="menu-check" />
                                )}
                              </button>
                              {modelEfforts.map((value) => (
                                <button
                                  key={value}
                                  className="composer-menu-item"
                                  onClick={() => setEffort(value)}
                                >
                                  {value}
                                  {effort === value && (
                                    <Check size={14} className="menu-check" />
                                  )}
                                </button>
                              ))}
                              {modelEfforts.length === 0 && (
                                <p className="composer-menu-help">
                                  Effort options come from the selected model.
                                </p>
                              )}
                            </div>
                          </div>
                        </ComposerPopover>
                      </div>
                      {running ? (
                        <button className="primary" onClick={cancel}>
                          <Square size={16} /> Stop
                        </button>
                      ) : (
                        <button
                          className="primary"
                          onClick={start}
                          disabled={
                            !native ||
                            discovering ||
                            !codex?.runnable ||
                            !workspace ||
                            !prompt.trim()
                          }
                        >
                          <Send size={15} /> Send
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="composer-context">
                    <ComposerPopover
                      id="project-footer-menu"
                      label={
                        selectedSession
                          ? "Project fixed for this thread"
                          : "Choose project"
                      }
                      open={composerMenu === "project-footer"}
                      onToggle={() => toggleComposerMenu("project-footer")}
                      onClose={() => setComposerMenu(null)}
                      disabled={
                        running ||
                        discovering ||
                        terminalActive ||
                        loadingSession ||
                        !!selectedSession
                      }
                      trigger={
                        <>
                          <FolderOpen size={14} />{" "}
                          {workspace || "Choose project"}{" "}
                          {selectedSession ? (
                            <LockKeyhole size={13} />
                          ) : (
                            <ChevronDown size={13} />
                          )}
                        </>
                      }
                    >
                      {projectOptions}
                    </ComposerPopover>
                    <ComposerPopover
                      id="access-menu"
                      label="Agent access"
                      className="access-popover"
                      open={composerMenu === "access"}
                      onToggle={() => toggleComposerMenu("access")}
                      onClose={() => setComposerMenu(null)}
                      disabled={running || discovering}
                      trigger={
                        <>
                          {writable ? (
                            <Pencil size={14} />
                          ) : (
                            <LockKeyhole size={14} />
                          )}{" "}
                          {writable ? "Workspace write" : "Read-only sandbox"}{" "}
                          <ChevronDown size={13} />
                        </>
                      }
                    >
                      <div className="composer-menu-section">
                        <small>Codex sandbox · approval on request</small>
                        <button
                          className="composer-menu-item"
                          onClick={() => {
                            setWritable(false);
                            setComposerMenu(null);
                          }}
                        >
                          <LockKeyhole size={16} />
                          <span>
                            <strong>Read-only sandbox</strong>
                            <small>
                              Inspect files. Commands or edits need approval.
                            </small>
                          </span>
                          {!writable && (
                            <Check size={14} className="menu-check" />
                          )}
                        </button>
                        <button
                          className="composer-menu-item"
                          onClick={() => {
                            setWritable(true);
                            setComposerMenu(null);
                          }}
                        >
                          <Pencil size={16} />
                          <span>
                            <strong>Workspace write</strong>
                            <small>
                              Edit the selected workspace; ask for actions
                              outside it.
                            </small>
                          </span>
                          {writable && (
                            <Check size={14} className="menu-check" />
                          )}
                        </button>
                      </div>
                    </ComposerPopover>
                  </div>
                  <div className="composer-note">
                    Agents can make mistakes. Review their work and approval
                    requests before applying changes.
                  </div>
                </div>
              </>
            )}
          </main>
          <div
            className="pane-resizer vertical editor-resizer"
            role="separator"
            tabIndex={0}
            aria-label="Resize editor panel"
            aria-orientation="vertical"
            aria-valuenow={Math.round(editorWidth)}
            aria-valuemin={190}
            aria-valuemax={520}
            onPointerDown={(e) => resize("editor", e)}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft")
                setEditorWidth(
                  Math.max(
                    190,
                    Math.min(
                      520,
                      editorWidth +
                        (panelOrder.indexOf("explorer") >
                        panelOrder.indexOf("content")
                          ? 20
                          : -20),
                    ),
                  ),
                );
              if (e.key === "ArrowRight")
                setEditorWidth(
                  Math.max(
                    190,
                    Math.min(
                      520,
                      editorWidth +
                        (panelOrder.indexOf("explorer") >
                        panelOrder.indexOf("content")
                          ? -20
                          : 20),
                    ),
                  ),
                );
            }}
          />
          <section
            className={
              "editor-pane " + (mobilePane === "agent" ? "mobile-hidden" : "")
            }
          >
            <div className="pane-top editor-top">
              <button
                className="explorer-search"
                title="Search workspace"
                disabled={!workspace}
                onClick={() => {
                  setSearchQuery("");
                  setSearchHits([]);
                  setSearchMode(true);
                }}
              >
                <Search size={15} /> Search workspace
              </button>
            </div>
            <div className="explorer-actions" aria-label="Explorer actions">
              <button
                className="icon-button"
                title="Delete selected"
                disabled={!selectedEntry}
                onClick={() => selectedEntry && beginDelete(selectedEntry)}
              >
                <Trash2 size={15} />
              </button>
              <button
                className="icon-button"
                title="Refresh files"
                disabled={!workspace}
                onClick={refreshAll}
              >
                <RefreshCw size={15} />
              </button>
              <button
                className="icon-button"
                title="Create folder"
                disabled={!workspace}
                onClick={() => {
                  setNewPath("");
                  setNewDirectoryMode(true);
                }}
              >
                <Folder size={16} />
                <Plus size={11} />
              </button>
              <button
                className="icon-button"
                title="Create file"
                disabled={!workspace}
                onClick={() => {
                  setNewPath("");
                  setCreateMode(true);
                }}
              >
                <Plus size={19} />
              </button>
            </div>
            <div className="editor-body">
              <div className="file-tree">
                <div
                  className={
                    "explorer-title " + (dropTarget === "" ? "drop-target" : "")
                  }
                  onDragOver={(event) => {
                    if (
                      draggingEntry.current &&
                      moveDestination(draggingEntry.current, null)
                    ) {
                      event.preventDefault();
                      setDropTarget("");
                    }
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const source = draggingEntry.current;
                    const destination = source && moveDestination(source, null);
                    draggingEntry.current = null;
                    setDropTarget(null);
                    if (source && destination)
                      void moveEntry(source, destination);
                  }}
                >
                  <ChevronDown size={14} />
                  <b>EXPLORER</b>
                  <span>{workspace || "No folder"}</span>
                </div>
                {workspace ? (
                  tree("")
                ) : (
                  <div className="tree-empty">
                    <p>No folder selected.</p>
                    <button className="secondary" onClick={openWorkspace}>
                      <FolderOpen size={14} /> Open folder
                    </button>
                  </div>
                )}
              </div>
              <div className="file-tab">
                <div
                  className="open-tabs"
                  role="tablist"
                  aria-label="Sessions and open files"
                >
                  <div className="open-tab">
                    <button
                      role="tab"
                      aria-selected={!activePath && !selectedSession}
                      onClick={() =>
                        selectedSession
                          ? void selectSession(null)
                          : setActivePath(null)
                      }
                    >
                      <Plus size={13} /> New session
                    </button>
                  </div>
                  {openSessionIds.map((id) => {
                    const session = sessions.find((s) => s.id === id);
                    return session ? (
                      <div className="open-tab" key={id}>
                        <button
                          role="tab"
                          aria-selected={!activePath && selectedSession === id}
                          title={session.title}
                          onClick={() =>
                            id === selectedSession
                              ? setActivePath(null)
                              : void selectSession(id)
                          }
                        >
                          <MessageSquare size={13} /> {session.title}
                        </button>
                        <button
                          aria-label={`Close session tab ${session.title}`}
                          onClick={() => {
                            setOpenSessionIds((all) =>
                              all.filter((value) => value !== id),
                            );
                            if (selectedSession === id)
                              void selectSession(null);
                          }}
                        >
                          ×
                        </button>
                      </div>
                    ) : null;
                  })}
                  {buffers.map((tab) => (
                    <div className="open-tab" key={tab.path}>
                      <button
                        role="tab"
                        aria-selected={tab.path === activePath}
                        title={tab.path}
                        onClick={() => setActivePath(tab.path)}
                      >
                        {tab.path.split("/").at(-1)}
                        {tab.text !== tab.original ? " ●" : ""}
                      </button>
                      <button
                        aria-label={`Close ${tab.path}`}
                        title={`Close ${tab.path}`}
                        onClick={() => closeTab(tab.path)}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
                {buffer && (
                  <div className="tab-actions">
                    {/\.(?:md|markdown|html?|xhtml)$/i.test(buffer.path) && (
                      <button
                        className="view-toggle"
                        aria-label="Toggle preview"
                        aria-pressed={previewPath === buffer.path}
                        onClick={() =>
                          setPreviewPath(
                            previewPath === buffer.path ? null : buffer.path,
                          )
                        }
                      >
                        {previewPath === buffer.path ? "Source" : "Preview"}
                      </button>
                    )}
                    {diskChanged && (
                      <button
                        className="icon-button"
                        title="File changed on disk; reload"
                        onClick={reloadFile}
                      >
                        <RefreshCw size={15} />
                      </button>
                    )}
                    <button
                      className="icon-button"
                      title="Save file"
                      disabled={!dirty}
                      onClick={save}
                    >
                      <Save size={15} />
                    </button>
                    <button
                      className="icon-button danger"
                      title="Delete file"
                      disabled={!buffer}
                      onClick={() => {
                        if (buffer)
                          beginDelete({
                            path: buffer.path,
                            name: buffer.path.split("/").at(-1)!,
                            directory: false,
                          });
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}
              </div>
              {buffer && previewPath === buffer.path ? (
                <FilePreview path={buffer.path} content={buffer.text} />
              ) : buffer ? (
                <Suspense
                  fallback={<div className="editor-empty">Loading editor…</div>}
                >
                  <Editor
                    key={buffer.path}
                    path={buffer.path}
                    content={buffer.text}
                    theme={appearance.resolved}
                    onChange={(text) =>
                      setBuffers((all) =>
                        all.map((b) =>
                          b.path === buffer.path ? { ...b, text } : b,
                        ),
                      )
                    }
                    onSave={save}
                  />
                </Suspense>
              ) : (
                <div className="editor-empty">
                  <div>
                    <FileCode2 size={37} />
                    <h3>Make it yours.</h3>
                    <p>Select a file to edit, or create a new one.</p>
                    <button
                      className="secondary"
                      disabled={!workspace}
                      onClick={() => {
                        setNewPath("");
                        setCreateMode(true);
                      }}
                    >
                      <Plus size={15} /> New file
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
      <nav className="mobile-toggle">
        <button
          className={mobilePane === "agent" ? "selected" : ""}
          onClick={() => setMobilePane("agent")}
        >
          <MessageSquare size={14} /> Agent
        </button>
        <button
          className={mobilePane === "editor" ? "selected" : ""}
          onClick={() => setMobilePane("editor")}
        >
          <Code2 size={15} /> Editor
        </button>
      </nav>
      <footer className="statusbar">
        <span>
          <FolderOpen size={13} /> {workspace || "No project"}{" "}
          <span className="status-divider" />{" "}
          <span className={error ? "error-text" : ""} role="status">
            {error ? <Info size={13} /> : <CheckCircle2 size={13} />} {notice}
          </span>
        </span>
        <span>{buffer ? (dirty ? "Unsaved" : "Saved") : "UTF-8"}</span>
      </footer>
      {contextMenu && (
        <div
          className="context-backdrop"
          onPointerDown={() => setContextMenu(null)}
        >
          <div
            className="explorer-context"
            ref={contextMenuRef}
            role="menu"
            aria-label={`Actions for ${contextMenu.entry.path}`}
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onPointerDown={(event) => event.stopPropagation()}
          >
            <button
              role="menuitem"
              onClick={() => {
                const entry = contextMenu.entry;
                setContextMenu(null);
                entry.directory
                  ? void toggleFolder(entry.path)
                  : void openFile(entry.path);
              }}
            >
              {contextMenu.entry.directory ? "Expand or collapse" : "Open"}
            </button>
            <button
              role="menuitem"
              onClick={() => beginRename(contextMenu.entry)}
            >
              Rename
            </button>
            <button
              role="menuitem"
              onClick={() => {
                setSelectedEntry(contextMenu.entry);
                setMovePath(contextMenu.entry.path);
                setMoveMode(true);
                setContextMenu(null);
              }}
            >
              Move to…
            </button>
            {contextMenu.entry.directory && (
              <>
                <button
                  role="menuitem"
                  onClick={() => {
                    setNewPath(contextMenu.entry.path + "/");
                    setCreateMode(true);
                    setContextMenu(null);
                  }}
                >
                  New file here
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    setNewPath(contextMenu.entry.path + "/");
                    setNewDirectoryMode(true);
                    setContextMenu(null);
                  }}
                >
                  New folder here
                </button>
              </>
            )}
            <button
              role="menuitem"
              onClick={() => beginDelete(contextMenu.entry)}
            >
              {contextMenu.entry.directory
                ? "Remove empty folder…"
                : "Delete file…"}
            </button>
          </div>
        </div>
      )}
      {newProjectMode && (
        <Modal title="Create project" onClose={() => setNewProjectMode(false)}>
          <p>
            Name the new project, then choose the parent folder where Mate
            should create it.
          </p>
          <label>
            Project name
            <input
              autoFocus
              maxLength={80}
              aria-label="Project name"
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void createProject();
              }}
              placeholder="my-project"
            />
          </label>
          <div className="modal-actions">
            <button
              className="secondary"
              onClick={() => setNewProjectMode(false)}
            >
              Cancel
            </button>
            <button
              className="primary"
              disabled={
                !native ||
                !validatePath(newProjectName) ||
                newProjectName.includes("/")
              }
              onClick={() => void createProject()}
            >
              Choose parent folder…
            </button>
          </div>
        </Modal>
      )}
      {createMode && (
        <Modal title="Create a file" onClose={() => setCreateMode(false)}>
          <p>
            Enter a relative path in your workspace. Existing files won't be
            overwritten.
          </p>
          <label>
            File path
            <input
              autoFocus
              value={newPath}
              placeholder="src/new-file.ts"
              onChange={(e) => setNewPath(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void create();
              }}
            />
          </label>
          <div className="modal-actions">
            <button className="secondary" onClick={() => setCreateMode(false)}>
              Cancel
            </button>
            <button
              className="primary"
              onClick={create}
              disabled={!validatePath(newPath)}
            >
              Create file
            </button>
          </div>
        </Modal>
      )}
      {deleteMode && deleteTarget && (
        <Modal
          title={
            deleteTarget.directory ? "Remove empty folder?" : "Delete file?"
          }
          onClose={() => setDeleteMode(false)}
        >
          <p>
            {deleteTarget.directory
              ? "Remove this empty folder?"
              : "This removes the file from disk permanently. Type "}
            {!deleteTarget.directory && <b>{deleteTarget.name}</b>}
            {!deleteTarget.directory && " to confirm."}
          </p>
          {!deleteTarget.directory && (
            <input
              autoFocus
              aria-label="File name confirmation"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
            />
          )}
          <div className="modal-actions">
            <button className="secondary" onClick={() => setDeleteMode(false)}>
              Cancel
            </button>
            <button
              className="delete-button"
              disabled={
                !deleteTarget.directory && deleteConfirm !== deleteTarget.name
              }
              onClick={deleteFile}
            >
              {deleteTarget.directory ? "Remove empty folder" : "Delete file"}
            </button>
          </div>
        </Modal>
      )}
      {newDirectoryMode && (
        <Modal title="Create folder" onClose={() => setNewDirectoryMode(false)}>
          <label>
            Folder path
            <input
              autoFocus
              value={newPath}
              onChange={(e) => setNewPath(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void createDirectory();
              }}
            />
          </label>
          <div className="modal-actions">
            <button
              className="secondary"
              onClick={() => setNewDirectoryMode(false)}
            >
              Cancel
            </button>
            <button
              className="primary"
              disabled={!validatePath(newPath)}
              onClick={createDirectory}
            >
              Create folder
            </button>
          </div>
        </Modal>
      )}
      {searchMode && (
        <Modal title="Search workspace" onClose={() => setSearchMode(false)}>
          <label>
            Search text
            <input
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void searchFiles();
              }}
            />
          </label>
          <div className="modal-actions">
            <button
              className="primary"
              disabled={!searchQuery.trim()}
              onClick={searchFiles}
            >
              Search
            </button>
          </div>
          <div
            className="search-results"
            role="list"
            aria-label="Search results"
          >
            {searchHits.map((hit, index) => (
              <button
                role="listitem"
                key={`${hit.path}:${hit.line}:${index}`}
                onClick={() => {
                  void openFile(hit.path);
                  setSearchMode(false);
                }}
              >
                <b>
                  {hit.path}:{hit.line}
                </b>
                <span>{hit.preview}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
      {moveMode && selectedEntry && (
        <Modal title="Move or rename" onClose={() => setMoveMode(false)}>
          <p>Current path: {selectedEntry.path}</p>
          <label>
            New path
            <input
              autoFocus
              value={movePath}
              onChange={(e) => setMovePath(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void moveSelected();
              }}
            />
          </label>
          <div className="modal-actions">
            <button className="secondary" onClick={() => setMoveMode(false)}>
              Cancel
            </button>
            <button
              className="primary"
              disabled={
                !validatePath(movePath) || movePath === selectedEntry.path
              }
              onClick={moveSelected}
            >
              Move
            </button>
          </div>
        </Modal>
      )}
      {showSettings && (
        <Modal
          title="Settings"
          className="settings-dialog"
          onClose={() => setShowSettings(false)}
        >
          <div className="settings-layout">
            <nav className="settings-nav" aria-label="Settings sections">
              {(
                [
                  ["general", "General"],
                  ["appearance", "Appearance"],
                  ["agents", "Agents"],
                  ["layout", "Layout"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  className={settingsSection === id ? "active" : ""}
                  aria-current={settingsSection === id ? "page" : undefined}
                  onClick={() => setSettingsSection(id)}
                >
                  {label}
                </button>
              ))}
            </nav>
            <div className="settings-content">
              <div className="settings-breadcrumb">
                Settings / {settingsSection}
              </div>
              {settingsSection === "general" && (
                <>
                  <h3>General</h3>
                  <div className="settings-card">
                    <strong>Projects</strong>
                    <p>
                      Open a local folder or create a project inside a folder
                      you choose.
                    </p>
                    <div className="settings-actions">
                      <button
                        className="secondary"
                        onClick={() => {
                          setShowSettings(false);
                          void openWorkspace();
                        }}
                      >
                        Open folder…
                      </button>
                      <button
                        className="secondary"
                        disabled={!native}
                        onClick={() => {
                          setShowSettings(false);
                          setNewProjectName("");
                          setNewProjectMode(true);
                        }}
                      >
                        Create project…
                      </button>
                    </div>
                  </div>
                </>
              )}
              {settingsSection === "appearance" && (
                <>
                  <h3>Appearance</h3>
                  <div className="settings-card settings-row">
                    <div>
                      <strong>Theme</strong>
                      <p>Choose a look for this device.</p>
                    </div>
                    <label className="theme-picker">
                      <Palette size={14} aria-hidden="true" />
                      <select
                        aria-label="Appearance"
                        value={appearance.preference}
                        onChange={(event) =>
                          appearance.setPreference(
                            normalizeTheme(event.target.value),
                          )
                        }
                      >
                        <option value="system">System</option>
                        <option value="light">Light</option>
                        <option value="dark">Dark</option>
                      </select>
                    </label>
                  </div>
                  <div className="settings-card">
                    <strong>Color palette</strong>
                    <p>
                      Edit semantic colors for light and dark mode. Text colors
                      need readable contrast before applying.
                    </p>
                    <div className="settings-actions">
                      <label>
                        Palette mode{" "}
                        <select
                          aria-label="Palette mode"
                          value={paletteMode}
                          onChange={(e) =>
                            setPaletteMode(e.target.value as "light" | "dark")
                          }
                        >
                          <option value="light">Light</option>
                          <option value="dark">Dark</option>
                        </select>
                      </label>
                    </div>
                    <div className="palette-grid">
                      {colorKeys.map((key) => (
                        <label key={key}>
                          <span>{key}</span>
                          <input
                            aria-label={`${paletteMode} ${key} color`}
                            type="color"
                            value={paletteDraft[paletteMode][key]}
                            onChange={(e) =>
                              setPaletteDraft((p) => ({
                                ...p,
                                [paletteMode]: {
                                  ...p[paletteMode],
                                  [key]: e.target.value,
                                },
                              }))
                            }
                          />
                          <code>{paletteDraft[paletteMode][key]}</code>
                        </label>
                      ))}
                    </div>
                    {paletteError && (
                      <p className="error-text" role="alert">
                        {paletteError}
                      </p>
                    )}
                    <div className="settings-actions">
                      <button
                        className="secondary"
                        onClick={() => {
                          try {
                            appearance.setPalette(
                              validatePalette(paletteDraft),
                            );
                            setPaletteError("");
                            status("Palette applied");
                          } catch (e) {
                            setPaletteError(
                              String(e instanceof Error ? e.message : e),
                            );
                          }
                        }}
                      >
                        Apply palette
                      </button>
                      <button
                        className="secondary"
                        onClick={() => {
                          appearance.setPalette(null);
                          setPaletteDraft(defaultPalette);
                          setPaletteError("");
                        }}
                      >
                        Reset colors
                      </button>
                      <button
                        className="secondary"
                        onClick={() => void importPalette()}
                      >
                        Import JSON…
                      </button>
                      <button
                        className="secondary"
                        onClick={() => void exportPalette()}
                      >
                        Export JSON…
                      </button>
                      <input
                        ref={paletteInput}
                        className="visually-hidden"
                        type="file"
                        accept=".json,application/json"
                        aria-label="Palette JSON file"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            if (file.size > 16384)
                              setPaletteError("Palette is too large");
                            else importPaletteText(await file.text());
                          }
                          e.target.value = "";
                        }}
                      />
                    </div>
                  </div>
                </>
              )}
              {settingsSection === "agents" && (
                <>
                  <h3>Agents</h3>
                  <p>
                    Authentication stays inside official provider tools. Mate
                    does not read or store account tokens.
                  </p>
                  {providers.map((p) => (
                    <div className="settings-card settings-row" key={p.id}>
                      <strong>{providerNames[p.id]}</strong>
                      <span>
                        {p.installed ? "Detected" : "Not installed"} ·{" "}
                        {p.id === "claude"
                          ? "Official native PTY"
                          : p.runnable
                            ? "Local app-server"
                            : "Install official CLI"}
                      </span>
                    </div>
                  ))}
                  <button className="secondary" onClick={detect}>
                    <RefreshCw size={14} /> Recheck installed CLIs
                  </button>
                </>
              )}
              {settingsSection === "layout" && (
                <>
                  <h3>Layout</h3>
                  <div className="settings-card">
                    <strong>Panel order</strong>
                    <p>
                      Choose what appears on the left, in the middle and on the
                      right.
                    </p>
                    <div className="panel-order">
                      {panelOrder.map((role, index) => (
                        <label key={index}>
                          {["Left", "Middle", "Right"][index]}
                          <select
                            aria-label={`${["Left", "Middle", "Right"][index]} panel`}
                            value={role}
                            onChange={(e) => {
                              const target = e.target.value as Panel;
                              setPanelOrder((old) => {
                                const next = [...old];
                                const other = next.indexOf(target);
                                next[other] = role;
                                next[index] = target;
                                return next;
                              });
                            }}
                          >
                            <option value="sessions">Sessions</option>
                            <option value="content">Chat and files</option>
                            <option value="explorer">Explorer</option>
                          </select>
                        </label>
                      ))}
                    </div>
                    <div className="settings-actions">
                      <label>
                        <input
                          type="checkbox"
                          checked={sidebar}
                          onChange={(e) => setSidebar(e.target.checked)}
                        />{" "}
                        Show sessions
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={explorerVisible}
                          onChange={(e) => setExplorerVisible(e.target.checked)}
                        />{" "}
                        Show explorer
                      </label>
                    </div>
                  </div>
                  <div className="settings-card">
                    <strong>Adjust panels</strong>
                    <p>
                      Drag the separators between sessions, explorer and
                      content, or use the arrow keys while a separator is
                      focused.
                    </p>
                    <p>
                      Sessions: {Math.round(sidebarWidth)} px · Explorer:{" "}
                      {Math.round(editorWidth)} px
                    </p>
                    <button
                      className="secondary"
                      onClick={() => {
                        setSidebarWidth(226);
                        setEditorWidth(260);
                        setPanelOrder(defaultPanels);
                        setSidebar(true);
                        setExplorerVisible(true);
                      }}
                    >
                      Reset panel sizes
                    </button>
                  </div>
                  <div className="settings-card">
                    <strong>Keyboard shortcuts</strong>
                    <div className="shortcut-list">
                      <span>Toggle sessions</span>
                      <kbd>Ctrl/⌘ + Alt + 1</kbd>
                      <span>Toggle explorer</span>
                      <kbd>Ctrl/⌘ + Alt + 2</kbd>
                      <span>Find a file</span>
                      <kbd>Ctrl/⌘ + P</kbd>
                      <span>Close file tab</span>
                      <kbd>Ctrl/⌘ + W</kbd>
                      <span>Next file tab</span>
                      <kbd>Ctrl/⌘ + Tab</kbd>
                      <span>Save file</span>
                      <kbd>Ctrl/⌘ + S</kbd>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </Modal>
      )}
      {renameSession && selectedSessionInfo && (
        <Modal title="Rename session" onClose={() => setRenameSession(false)}>
          <label>
            Session title
            <input
              autoFocus
              maxLength={80}
              value={sessionTitle}
              onChange={(e) => setSessionTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter")
                  void updateSelectedSession({ title: sessionTitle });
              }}
            />
          </label>
          <div className="modal-actions">
            <button
              className="secondary"
              onClick={() => setRenameSession(false)}
            >
              Cancel
            </button>
            <button
              className="primary"
              disabled={!sessionTitle.trim()}
              onClick={() =>
                void updateSelectedSession({ title: sessionTitle })
              }
            >
              Save title
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
function Modal({
  title,
  onClose,
  children,
  className = "",
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    return () => ref.current?.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={onClose} className={`modal ${className}`}>
      <h2>{title}</h2>
      {children}
      <button
        className="modal-close icon-button"
        aria-label="Close dialog"
        onClick={onClose}
      >
        ×
      </button>
    </dialog>
  );
}
if (native) {
  document.addEventListener(
    "keydown",
    (event) => {
      if (isBrowserShortcut(event)) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true,
  );
  document.addEventListener("contextmenu", (event) => event.preventDefault());
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
