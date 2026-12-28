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
import "./styles.css";
import mateMark from "../design-system/mate.svg";
import { normalizeTheme, useTheme } from "./theme";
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
function App() {
  const appearance = useTheme();
  const [workspace, setWorkspace] = useState<string>(
    native ? "" : "mate-sample",
  );
  const [nodes, setNodes] = useState<Record<string, Entry[]>>({});
  const [expanded, setExpanded] = useState(new Set<string>());
  const [buffers, setBuffers] = useState<Buffer[]>([]);
  const [activePath, setActivePath] = useState<string | null>(null);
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
  const [newPath, setNewPath] = useState("");
  const [newDirectoryMode, setNewDirectoryMode] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<Entry | null>(null);
  const [moveMode, setMoveMode] = useState(false);
  const [movePath, setMovePath] = useState("");
  const [searchMode, setSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [deleteMode, setDeleteMode] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [settingsSection, setSettingsSection] = useState<
    "general" | "appearance" | "agents" | "layout"
  >("general");
  const [mobilePane, setMobilePane] = useState<"agent" | "editor">("agent");
  const [sidebar, setSidebar] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(() =>
    readSize("mate-sidebar-width", 226, 170, 420),
  );
  const [editorWidth, setEditorWidth] = useState(() =>
    readSize("mate-editor-width", 620, 320, 1400),
  );
  const [explorerHeight, setExplorerHeight] = useState(() =>
    readSize("mate-explorer-height", 185, 100, 600),
  );
  const layoutRef = useRef<HTMLDivElement>(null);
  const editorBodyRef = useRef<HTMLDivElement>(null);
  const runId = useRef("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const selectedSessionInfo = sessions.find((s) => s.id === selectedSession);
  const dirty = !!buffer && buffer.text !== buffer.original;
  const anyDirty = buffers.some((b) => b.text !== b.original);
  useEffect(() => {
    try {
      localStorage.setItem("mate-sidebar-width", String(sidebarWidth));
      localStorage.setItem("mate-editor-width", String(editorWidth));
      localStorage.setItem("mate-explorer-height", String(explorerHeight));
    } catch {
      /* layout still works without persistence */
    }
  }, [sidebarWidth, editorWidth, explorerHeight]);
  const resize = (
    part: "sidebar" | "editor" | "explorer",
    event: React.PointerEvent,
  ) => {
    event.preventDefault();
    const move = (e: PointerEvent) => {
      const layout = layoutRef.current?.getBoundingClientRect();
      const body = editorBodyRef.current?.getBoundingClientRect();
      if (part === "sidebar" && layout)
        setSidebarWidth(Math.max(170, Math.min(420, e.clientX - layout.left)));
      if (part === "editor" && layout)
        setEditorWidth(
          Math.max(
            320,
            Math.min(
              layout.width - (sidebar ? sidebarWidth : 0) - 340,
              layout.right - e.clientX,
            ),
          ),
        );
      if (part === "explorer" && body)
        setExplorerHeight(
          Math.max(100, Math.min(body.height - 160, e.clientY - body.top)),
        );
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
        setActivePath(null);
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
    setSelectedSession(id);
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
    if (activePath === path) setActivePath(remaining.at(-1)?.path ?? null);
  };
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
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
  const save = useCallback(async () => {
    if (!buffer) return;
    try {
      await api.save(buffer.path, buffer.original, buffer.text);
      setBuffers((all) =>
        all.map((b) =>
          b.path === buffer.path && b.text === buffer.text
            ? { ...b, original: buffer.text }
            : b,
        ),
      );
      status("Saved " + buffer.path);
    } catch (e) {
      catchError(e);
    }
  }, [buffer]);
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
  const moveSelected = async () => {
    if (!selectedEntry) return;
    try {
      if (!validatePath(movePath) || movePath === selectedEntry.path)
        throw Error("Choose a new valid path");
      if (
        buffers.some(
          (b) =>
            (b.path === selectedEntry.path ||
              b.path.startsWith(selectedEntry.path + "/")) &&
            b.text !== b.original,
        )
      )
        throw Error("Save or close unsaved files before moving");
      await api.move(selectedEntry.path, movePath);
      const relocate = (path: string) =>
        path === selectedEntry.path || path.startsWith(selectedEntry.path + "/")
          ? movePath + path.slice(selectedEntry.path.length)
          : path;
      setBuffers((all) => all.map((b) => ({ ...b, path: relocate(b.path) })));
      setActivePath((p) => (p ? relocate(p) : null));
      setExpanded(new Set());
      setNodes({});
      await refresh();
      setSelectedEntry(null);
      setMoveMode(false);
      status("Moved to " + movePath);
    } catch (e) {
      catchError(e);
    }
  };
  const removeSelectedDirectory = async () => {
    if (
      !selectedEntry?.directory ||
      !confirm(`Remove empty folder ${selectedEntry.path}?`)
    )
      return;
    try {
      await api.removeDirectory(selectedEntry.path);
      await refresh(selectedEntry.path.split("/").slice(0, -1).join("/"));
      setSelectedEntry(null);
      status("Empty folder removed");
    } catch (e) {
      catchError(e);
    }
  };
  const searchFiles = async () => {
    try {
      setSearchHits(await api.search(searchQuery));
    } catch (e) {
      catchError(e);
    }
  };
  const deleteFile = async () => {
    if (!buffer) return;
    try {
      const path = buffer.path;
      await api.delete(path, deleteConfirm);
      await refresh(path.split("/").slice(0, -1).join("/"));
      setBuffers((all) => all.filter((b) => b.path !== path));
      setActivePath((active) =>
        active === path
          ? (buffers.find((b) => b.path !== path)?.path ?? null)
          : active,
      );
      setDeleteMode(false);
      setDeleteConfirm("");
      status("File deleted");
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
        <button
          className={
            "tree-row " +
            (selectedEntry?.path === e.path || buffer?.path === e.path
              ? "selected"
              : "")
          }
          style={{ paddingLeft: 12 + depth * 15 }}
          onClick={() => {
            setSelectedEntry(e);
            e.directory ? void toggleFolder(e.path) : void openFile(e.path);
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
  return (
    <div className="app">
      <header className="title-bar">
        <div className="brand">
          <img className="logo" src={mateMark} alt="" />
          <b>
            mate<span className="brand-dot">.</span>
          </b>
          <span className="badge">ALPHA</span>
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
          <span className="local">
            <i /> Local-first
          </span>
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
        style={
          {
            "--sidebar-width": `${sidebarWidth}px`,
            "--editor-width": `${editorWidth}px`,
          } as React.CSSProperties
        }
      >
        {sidebar && (
          <aside className="sidebar">
            <div className="pane-heading">
              <span>SESSIONS</span>
              <button
                className="icon-button"
                title="New session"
                disabled={running || discovering || terminalActive}
                onClick={() => void selectSession(null)}
              >
                <Plus size={15} />
              </button>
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
            <div className="sidebar-bottom">
              <button
                className="sidebar-settings"
                onClick={() => {
                  setSettingsSection("general");
                  setShowSettings(true);
                }}
              >
                <Settings2 size={16} /> Settings
              </button>
              <div className="argentina">
                <span className="flag" /> Made in Argentina <b>🧉</b>
              </div>
              <button className="secondary open-bottom" onClick={openWorkspace}>
                <FolderOpen size={15} />{" "}
                {workspace ? `Project: ${workspace}` : "Choose project"}
              </button>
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
                setSidebarWidth(Math.max(170, sidebarWidth - 20));
              if (e.key === "ArrowRight")
                setSidebarWidth(Math.min(420, sidebarWidth + 20));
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
                          onToggle={() => toggleComposerMenu("project-heading")}
                          onClose={() => setComposerMenu(null)}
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
                      <div className={"message " + m.kind} key={m.itemId ?? i}>
                        <span className="message-label">
                          {m.kind === "user"
                            ? "You"
                            : m.kind === "message"
                              ? "Codex"
                              : m.kind === "error"
                                ? "Error"
                                : "Status"}
                        </span>
                        <p>{m.text}</p>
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
                                      <Check size={14} className="menu-check" />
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
                    label="Choose project"
                    open={composerMenu === "project-footer"}
                    onToggle={() => toggleComposerMenu("project-footer")}
                    onClose={() => setComposerMenu(null)}
                    disabled={
                      running || discovering || terminalActive || loadingSession
                    }
                    trigger={
                      <>
                        <FolderOpen size={14} /> {workspace || "Choose project"}{" "}
                        <ChevronDown size={13} />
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
                        {writable ? "Workspace write" : "Read-only"}{" "}
                        <ChevronDown size={13} />
                      </>
                    }
                  >
                    <div className="composer-menu-section">
                      <small>Codex permissions</small>
                      <button
                        className="composer-menu-item"
                        onClick={() => {
                          setWritable(false);
                          setComposerMenu(null);
                        }}
                      >
                        <LockKeyhole size={16} />
                        <span>
                          <strong>Read-only</strong>
                          <small>Review code; ask before actions.</small>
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
                            Allow scoped edits; approval requests remain.
                          </small>
                        </span>
                        {writable && <Check size={14} className="menu-check" />}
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
          aria-valuemin={320}
          aria-valuemax={1400}
          onPointerDown={(e) => resize("editor", e)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft")
              setEditorWidth(Math.min(1400, editorWidth + 20));
            if (e.key === "ArrowRight")
              setEditorWidth(Math.max(320, editorWidth - 20));
          }}
        />
        <section
          className={
            "editor-pane " + (mobilePane === "agent" ? "mobile-hidden" : "")
          }
        >
          <div className="pane-top editor-top">
            <div>
              <h2>Workspace</h2>
              <small>Manual editor</small>
            </div>
            <div className="pane-controls">
              <button
                className="icon-button"
                title="Search workspace"
                disabled={!workspace}
                onClick={() => {
                  setSearchQuery("");
                  setSearchHits([]);
                  setSearchMode(true);
                }}
              >
                <Search size={15} />
              </button>
              <button
                className="icon-button"
                title="Move or rename selected"
                aria-label="Move or rename selected"
                disabled={!selectedEntry}
                onClick={() => {
                  setMovePath(selectedEntry?.path ?? "");
                  setMoveMode(true);
                }}
              >
                Move
              </button>
              <button
                className="icon-button"
                title="Remove selected empty folder"
                disabled={!selectedEntry?.directory}
                onClick={removeSelectedDirectory}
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
          </div>
          <div className="editor-body" ref={editorBodyRef}>
            <div className="file-tree" style={{ height: explorerHeight }}>
              <div className="explorer-title">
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
            <div
              className="pane-resizer horizontal"
              role="separator"
              tabIndex={0}
              aria-label="Resize explorer"
              aria-orientation="horizontal"
              aria-valuenow={Math.round(explorerHeight)}
              aria-valuemin={100}
              aria-valuemax={600}
              onPointerDown={(e) => resize("explorer", e)}
              onKeyDown={(e) => {
                if (e.key === "ArrowUp")
                  setExplorerHeight(Math.max(100, explorerHeight - 20));
                if (e.key === "ArrowDown")
                  setExplorerHeight(Math.min(600, explorerHeight + 20));
              }}
            />
            <div className="file-tab">
              {buffers.length ? (
                <>
                  <div
                    className="open-tabs"
                    role="tablist"
                    aria-label="Open files"
                  >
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
                  <div className="tab-actions">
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
                        setDeleteConfirm("");
                        setDeleteMode(true);
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <Code2 size={15} />
                  <span>Editor</span>
                </>
              )}
            </div>
            {buffer ? (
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
        <span>
          {buffer ? (dirty ? "Unsaved" : "Saved") : "UTF-8"}{" "}
          <span className="status-divider" /> Mate 0.2.0-alpha.1
        </span>
      </footer>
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
      {deleteMode && buffer && (
        <Modal title="Delete file?" onClose={() => setDeleteMode(false)}>
          <p>
            This removes the file from disk permanently. Type{" "}
            <b>{buffer.path.split("/").at(-1)}</b> to confirm.
          </p>
          <input
            autoFocus
            aria-label="File name confirmation"
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
          />
          <div className="modal-actions">
            <button className="secondary" onClick={() => setDeleteMode(false)}>
              Cancel
            </button>
            <button
              className="delete-button"
              disabled={deleteConfirm !== buffer.path.split("/").at(-1)}
              onClick={deleteFile}
            >
              Delete file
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
                    <strong>Sessions by project</strong>
                    <p>
                      Start with a project and a task. Sessions remain available
                      in the sidebar across projects.
                    </p>
                  </div>
                  <div className="settings-card">
                    <strong>Review before changes</strong>
                    <p>
                      New Codex sessions start read-only. Workspace write
                      requires an explicit choice in the composer; provider
                      actions still ask for approval.
                    </p>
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
                    <strong>Adjust panels</strong>
                    <p>
                      Drag the separators between sessions, conversation and
                      editor, or use the arrow keys while a separator is
                      focused.
                    </p>
                    <p>
                      Sessions: {Math.round(sidebarWidth)} px · Editor:{" "}
                      {Math.round(editorWidth)} px · Explorer:{" "}
                      {Math.round(explorerHeight)} px
                    </p>
                    <button
                      className="secondary"
                      onClick={() => {
                        setSidebarWidth(226);
                        setEditorWidth(620);
                        setExplorerHeight(185);
                      }}
                    >
                      Reset panel sizes
                    </button>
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
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
