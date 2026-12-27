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
  Command,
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
} from "./api";
const Editor = lazy(() =>
  import("./editor").then((module) => ({ default: module.Editor })),
);
import "./styles.css";
type Buffer = { path: string; original: string; text: string };
type Message = { kind: "user" | "message" | "status" | "error"; text: string };
const providerNames: Record<string, string> = {
  codex: "Codex",
  claude: "Claude Code",
};
function App() {
  const [workspace, setWorkspace] = useState<string>(
    native ? "" : "mate-sample",
  );
  const [nodes, setNodes] = useState<Record<string, Entry[]>>({});
  const [expanded, setExpanded] = useState(new Set<string>());
  const [buffer, setBuffer] = useState<Buffer | null>(null);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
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
        if (ev.kind === "end") {
          setRunning(false);
          return;
        }
        setMessages((m) => [
          ...m,
          { kind: ev.kind as Message["kind"], text: ev.text },
        ]);
      })
      .then((f) => {
        if (ended) f();
        else dispose = f;
      })
      .catch(catchError);
    return () => {
      ended = true;
      dispose?.();
    };
  }, []);
  useEffect(() => {
    if (scrollRef.current)
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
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
    if (running) return status("Cancel agent first", true);
    if (dirty && !confirm("Discard unsaved edits?")) return;
    try {
      const w = await api.open();
      if (w) {
        setWorkspace(w.name);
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
    if (running || !prompt.trim() || !workspace) return;
    if (!native) return status("Browser preview cannot invoke providers", true);
    if (
      !confirm(
        "Send this prompt to the installed Codex CLI? Your provider applies your account usage limits and billing. Prompt and selected context may leave your machine. The workspace is read-only for this run.",
      )
    )
      return;
    const id = crypto.randomUUID();
    runId.current = id;
    const value = prompt.trim();
    setMessages((m) => [...m, { kind: "user", text: value }]);
    setPrompt("");
    setRunning(true);
    try {
      await api.start(value, id);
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
          <div className="logo">
            <span>◒</span>
          </div>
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
              <span>SESSION</span>
              <button
                className="icon-button"
                title="Clear chat"
                disabled={running}
                onClick={() => {
                  if (messages.length && !confirm("Clear this local session?"))
                    return;
                  setMessages([]);
                }}
              >
                <Plus size={15} />
              </button>
            </div>
            <button className="thread active">
              <MessageSquare size={16} />
              <span>
                <strong>Current session</strong>
                <small>Local · read-only agent</small>
              </span>
              <i className="thread-dot" />
            </button>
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
              <h2>Agent session</h2>
              <small>One workspace, your own tools</small>
            </div>
            <span className="subtle-badge">
              <i /> {running ? "Running" : "Idle"}
            </span>
          </div>
          <div className="agent-content" ref={scrollRef}>
            {messages.length === 0 ? (
              <div className="welcome">
                <div className="welcome-mark">
                  <Command size={32} />
                </div>
                <p className="overline">YOUR CODING COMPANION</p>
                <h1>
                  Let's build
                  <br />
                  something<span>.</span>
                </h1>
                <p>
                  Ask Codex to explore your project, or take control yourself in
                  the editor. Mate has no cloud backend. Prompts and workspace
                  context can be sent to your chosen provider.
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
                  <div className={"message " + m.kind} key={i}>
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
          </div>
          <div className="composer-wrap">
            <div className="composer">
              <textarea
                aria-label="Agent prompt"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask about your workspace…"
                maxLength={30000}
              />
              <div className="composer-actions">
                <div className="provider-chip">
                  <span className="provider-icon">C</span>
                  <b>Codex</b>
                  <span className="read-only">Read-only</span>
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
                  : "Uses the official CLI. You control your account and billing."}
            </div>
          </div>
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
          <span className="status-divider" /> Mate 0.1 alpha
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
                {p.runnable ? "Read-only exec" : "Roadmap"}
              </span>
            </div>
          ))}
          <div className="provider-setting">
            <b>Own models</b>
            <span>Ollama / OpenAI-compatible · Roadmap</span>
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
