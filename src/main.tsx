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
  GitBranch,
  PanelLeft,
  Code2,
  MessageSquare,
  RefreshCw,
  Palette,
  Info,
  CheckCircle2,
  Settings2,
} from "lucide-react";
import {
  api,
  native,
  validatePath,
  type Entry,
  type Provider,
  type AgentEvent,
  type Approval,
  type SessionInfo,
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
  const [buffer, setBuffer] = useState<Buffer | null>(null);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [terminalVisible, setTerminalVisible] = useState(false);
  const [terminalActive, setTerminalActive] = useState(false);
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [selectedSession, setSelectedSession] = useState<string | null>(null);
  const [models, setModels] = useState<Model[]>([]);
  const [model, setModel] = useState<string | null>(null);
  const [discovering, setDiscovering] = useState(false);
  const [writable, setWritable] = useState(false);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const currentPrompt = useRef("");
  const eventQueue = useRef<AgentEvent[]>([]);
  const frame = useRef<number | null>(null);
  const [prompt, setPrompt] = useState("");
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState("Ready");
  const [error, setError] = useState(false);
  const [createMode, setCreateMode] = useState(false);
  const [newPath, setNewPath] = useState("");
  const [deleteMode, setDeleteMode] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [mobilePane, setMobilePane] = useState<"agent" | "editor">("agent");
  const [sidebar, setSidebar] = useState(true);
  const runId = useRef("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const dirty = !!buffer && buffer.text !== buffer.original;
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
  const selectSession = (id: string | null) => {
    if (running || discovering || terminalActive) return;
    setTerminalVisible(false);
    setSelectedSession(id);
    setMessages([]);
    setApprovals([]);
    setPrompt("");
    status(
      id
        ? "Saved thread selected; history loads on next turn"
        : "New thread ready",
    );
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
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);
  const openWorkspace = async () => {
    if (running || discovering || terminalActive)
      return status("Cancel agent first", true);
    if (dirty && !confirm("Discard unsaved edits?")) return;
    try {
      const w = await api.open();
      if (w) {
        setWorkspace(w.name);
        setSelectedSession(null);
        setSessions([]);
        setApprovals([]);
        setModels([]);
        setModel(null);
        setWritable(false);
        setTerminalVisible(false);
        void refreshSessions();
        setNodes({});
        setExpanded(new Set());
        setBuffer(null);
        setMessages([]);
        await refresh();
        status("Workspace opened");
      }
    } catch (e) {
      catchError(e);
    }
  };
  const openFile = async (path: string) => {
    if (buffer?.path === path) return;
    if (dirty && !confirm("Discard unsaved edits?")) return;
    try {
      const text = await api.read(path);
      setBuffer({ path, original: text, text });
      setMobilePane("editor");
      status("Opened " + path);
    } catch (e) {
      catchError(e);
    }
  };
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
      setBuffer((b) =>
        b && b.path === buffer.path ? { ...b, original: buffer.text } : b,
      );
      status("Saved " + buffer.path);
    } catch (e) {
      catchError(e);
    }
  }, [buffer]);
  const create = async () => {
    try {
      if (!validatePath(newPath)) throw Error("Use a valid relative path");
      if (dirty && !confirm("Discard unsaved edits?")) return;
      await api.create(newPath);
      const parent = newPath.split("/").slice(0, -1).join("/");
      if (parent) {
        setExpanded((s) => new Set(s).add(parent));
      }
      await refresh(parent);
      setBuffer({ path: newPath, original: "", text: "" });
      setMobilePane("editor");
      setCreateMode(false);
      setNewPath("");
      status("File created");
    } catch (e) {
      catchError(e);
    }
  };
  const deleteFile = async () => {
    if (!buffer) return;
    try {
      await api.delete(buffer.path, deleteConfirm);
      await refresh(buffer.path.split("/").slice(0, -1).join("/"));
      setBuffer(null);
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
      await api.start(value, id, selectedSession, model, writable);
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
          className={"tree-row " + (buffer?.path === e.path ? "selected" : "")}
          style={{ paddingLeft: 12 + depth * 15 }}
          onClick={() =>
            e.directory ? void toggleFolder(e.path) : void openFile(e.path)
          }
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
          <span>{workspace || "No workspace selected"}</span>
          <ChevronRight size={13} />
          <span className="dim">Working tree</span>
        </div>
        <div className="title-actions">
          <span className="local">
            <i /> Local-first
          </span>
          <label className="theme-picker">
            <Palette size={14} aria-hidden="true" />
            <select
              aria-label="Appearance"
              value={appearance.preference}
              onChange={(event) =>
                appearance.setPreference(normalizeTheme(event.target.value))
              }
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <button
            className="icon-button"
            aria-label="Settings"
            onClick={() => setShowSettings(true)}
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
      <div className="workspace-layout">
        {sidebar && (
          <aside className="sidebar">
            <div className="pane-heading">
              <span>WORKSPACES</span>
              <button
                className="icon-button"
                title="Open folder"
                onClick={openWorkspace}
              >
                <Plus size={16} />
              </button>
            </div>
            <button className="workspace-card" onClick={openWorkspace}>
              <div className="workspace-icon">
                <FolderOpen size={19} />
              </div>
              <span>
                <strong>{workspace || "Open a workspace"}</strong>
                <small>
                  {workspace ? "Local project" : "Select a folder on disk"}
                </small>
              </span>
              <ChevronDown size={14} />
            </button>
            <div className="sidebar-separator" />
            <div className="pane-heading">
              <span>SESSIONS</span>
              <button
                className="icon-button"
                title="New Codex thread"
                disabled={running || discovering || terminalActive}
                onClick={() => selectSession(null)}
              >
                <Plus size={15} />
              </button>
            </div>
            <div className="session-list">
              <button
                className={"thread " + (!selectedSession ? "active" : "")}
                disabled={running || discovering || terminalActive}
                onClick={() => selectSession(null)}
              >
                <MessageSquare size={16} />
                <span>
                  <strong>New thread</strong>
                  <small>Local · Codex</small>
                </span>
                {!selectedSession && <i className="thread-dot" />}
              </button>
              {sessions.map((s) => (
                <button
                  key={s.id}
                  className={
                    "thread " + (selectedSession === s.id ? "active" : "")
                  }
                  disabled={running || discovering || terminalActive}
                  onClick={() => selectSession(s.id)}
                >
                  <MessageSquare size={15} />
                  <span>
                    <strong>{s.title}</strong>
                    <small>
                      {new Date(s.created * 1000).toLocaleDateString()}
                    </small>
                  </span>
                  {selectedSession === s.id && <i className="thread-dot" />}
                </button>
              ))}
            </div>
            <div className="sidebar-bottom">
              <div className="argentina">
                <span className="flag" /> Made in Argentina <b>🧉</b>
              </div>
              <button className="secondary open-bottom" onClick={openWorkspace}>
                <FolderOpen size={15} />{" "}
                {workspace ? "Change workspace" : "Open folder"}
              </button>
            </div>
          </aside>
        )}
        <main
          className={
            "agent-pane " + (mobilePane === "editor" ? "mobile-hidden" : "")
          }
        >
          <div className="pane-top">
            <button
              className="icon-button"
              title="Toggle workspaces"
              onClick={() => setSidebar(!sidebar)}
            >
              <PanelLeft size={17} />
            </button>
            <div>
              <h2>{terminalVisible ? "Claude Code" : "Agent session"}</h2>
              <small>
                {selectedSession
                  ? "Resumable local thread"
                  : "One workspace, your own tools"}
              </small>
            </div>
            <span className="subtle-badge">
              <i /> {running || terminalActive ? "Running" : "Idle"}
            </span>
          </div>
          <div className="agent-mode">
            <button
              className={!terminalVisible ? "mode-selected" : ""}
              disabled={terminalActive}
              onClick={() => setTerminalVisible(false)}
            >
              Codex chat
            </button>
            <button
              className={terminalVisible ? "mode-selected" : ""}
              disabled={
                running ||
                discovering ||
                !native ||
                !workspace ||
                !providers.find((p) => p.id === "claude")?.installed
              }
              onClick={() => setTerminalVisible(true)}
            >
              Claude terminal
            </button>
          </div>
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
                    <div className="welcome-mark">
                      <img src={mateMark} alt="" />
                    </div>
                    <p className="overline">YOUR CODING COMPANION</p>
                    <h1>
                      Let's build
                      <br />
                      something<span>.</span>
                    </h1>
                    <p>
                      Ask Codex to explore your project, or take control
                      yourself in the editor. Mate has no cloud backend. Prompts
                      and workspace context can be sent to your chosen provider.
                    </p>
                    <div className="suggestions">
                      <button
                        onClick={() =>
                          setPrompt(
                            "Explain the structure of this project without changing files.",
                          )
                        }
                      >
                        <Code2 size={18} />
                        <span>
                          <strong>Explore this codebase</strong>
                          <small>Get familiar with a project</small>
                        </span>
                        <ChevronRight size={16} />
                      </button>
                      <button
                        onClick={() =>
                          setPrompt(
                            "Review this project for maintainability and suggest improvements without changing files.",
                          )
                        }
                      >
                        <Terminal size={18} />
                        <span>
                          <strong>Review the code</strong>
                          <small>Find improvements</small>
                        </span>
                        <ChevronRight size={16} />
                      </button>
                    </div>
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
                    aria-label="Agent prompt"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                        e.preventDefault();
                        void start();
                      }
                    }}
                    placeholder="Ask about your workspace…"
                    maxLength={30000}
                  />
                  <div className="composer-actions">
                    <div className="provider-chip">
                      <span className="provider-icon">C</span>
                      <b>Codex</b>
                      <select
                        aria-label="Agent access"
                        value={writable ? "write" : "read"}
                        disabled={running || discovering}
                        onChange={(e) =>
                          setWritable(e.target.value === "write")
                        }
                      >
                        <option value="read">Read-only</option>
                        <option value="write">Workspace write</option>
                      </select>
                      <select
                        aria-label="Codex model"
                        value={model ?? ""}
                        disabled={running || discovering}
                        onChange={(e) => setModel(e.target.value || null)}
                      >
                        <option value="">CLI default</option>
                        {models.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                      <button
                        className="icon-button"
                        title="Discover models"
                        onClick={listModels}
                        disabled={
                          !native ||
                          !workspace ||
                          !codex?.installed ||
                          running ||
                          discovering
                        }
                      >
                        <RefreshCw size={13} />
                      </button>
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
                <div className="composer-note">
                  {!native
                    ? "Native app required to run agents."
                    : !codex?.installed
                      ? "Install and sign in through the official Codex CLI."
                      : "Official Codex app-server CLI · Ctrl/⌘ + Enter to send · approvals by request."}
                </div>
              </div>
            </>
          )}
        </main>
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
                title="Refresh files"
                disabled={!workspace}
                onClick={refreshAll}
              >
                <RefreshCw size={15} />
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
          <div className="editor-body">
            <div className="file-tree">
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
            <div className="file-tab">
              {buffer ? (
                <>
                  <FileCode2 size={15} />
                  <span title={buffer.path}>{buffer.path}</span>
                  {dirty && <i className="dirty" />}
                  <div className="tab-actions">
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
                    setBuffer((b) => (b ? { ...b, text } : b))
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
          <GitBranch size={13} /> {workspace || "No workspace"}{" "}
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
      {showSettings && (
        <Modal title="Agent providers" onClose={() => setShowSettings(false)}>
          <p>
            Authentication stays inside the official provider tools. Mate never
            reads or stores your account tokens.
          </p>
          {providers.map((p) => (
            <div className="provider-setting" key={p.id}>
              <b>{providerNames[p.id]}</b>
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
          <div className="provider-setting">
            <b>Own models</b>
            <span>Ollama CLI / ACP · Roadmap</span>
          </div>
          <button className="secondary" onClick={detect}>
            <RefreshCw size={14} /> Recheck installed CLIs
          </button>
        </Modal>
      )}
    </div>
  );
}
function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    return () => ref.current?.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={onClose} className="modal">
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
