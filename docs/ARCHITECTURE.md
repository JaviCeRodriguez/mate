# Architecture

The diagram below describes the **current** shipping paths. The [staged terminal runtime decision](adr/012-replaceable-terminal-runtime.md) includes the future boundary and gates. Mate retains its own Tauri/React application, workspace and structured Codex conversation. The `hc` experiment is limited to replaceable terminal infrastructure; it is not a UI fork, a permission broker or a chat protocol replacement.

The [pinned `hc` adapter and lifecycle evidence](HERDR-SPIKE.md) are recorded separately from platform-wide validation. The adapter is opt-in through a verified executable path and hash. It uses local `hc connect` JSON-RPC/framed streams, `keep:false`, a Mate app-data state/config and a workspace label. It can detach on window close and reattach a matching live terminal after an explicit user action. Explicit Stop kills that terminal. Once the remaining gates pass, `hc` is intended to become the default terminal execution and coordination path; equivalent native lifetime code can then be removed after parity tests.

```mermaid
flowchart LR
  accTitle: Mate native architecture
  accDescr: React shell sends typed Tauri IPC to the Rust core. Rust manages the selected workspace, local scoped thread IDs, the official Codex CLI process group over stdio JSON-RPC, and the installed Claude Code through native PTY. Own CLI or ACP models and local bots are future work.
  U[React shell / lazy CodeMirror and xterm] -->|typed Tauri IPC| R[Rust core]
  R --> F[Selected workspace]
  R --> L[Local scoped thread IDs]
  R --> P[Codex process group / stdio JSON-RPC]
  P --> C[Official installed Codex CLI]
  R --> T[Native PTY / ephemeral bytes]
  T --> A[Official installed Claude Code]
  R -.future.-> O[Own CLI / ACP models and local bots]
```

The UI receives only scoped native IPC. The root is selected through a native dialog or reopened from a locally saved session after canonical verification, not arbitrary renderer paths; files are lazy-listed and capped, UTF-8 only. Root state, thread metadata and process control stay in Rust. The sidebar lists sessions across projects. One active provider per window; switching project while active is refused.

Codex generates the provider thread ID; Mate stores the association with the canonical workspace in local app-data (short prompt-derived title, timestamp, ID, path; no transcript). Each explicit turn starts a supervised app-server process with stdio, performs initialize/initialized, creates or resumes the selected thread, verifies server-confirmed cwd and sandbox/approval settings, then sends turn/start with read-only or explicit workspace-write. Original CLI persists session. Recent history returned by resume is clipped; full pagination still needed. Server notifications are scoped to active thread and turn, messages streamed and replaced by completed item, approval IDs retained in backend only. Unsupported critical server requests fail closed; no retry after unknown failure. Kill group after bounded interrupt or completion. No credentials read by Mate.

Claude terminal opens an unmodified installed binary from PATH in selected root, with ConPTY/PTY and xterm; byte transport is ephemeral, not parsed into chat or stored. Native CLI controls authentication and permissions. Do not infer account eligibility from detection. Parent process cancellation, terminal close and resize are handled; arbitrary detached descendants remain an alpha limitation.

No network server, direct inference API, custom OAuth, credential proxy or telemetry in Mate. Frontend coalesces streaming events and bounds chat history; file editor and terminal chunks load only upon use.

## Module boundaries

| Module | Current owner | Planned boundary |
| --- | --- | --- |
| `runtime`, `provider`, `session` | Rust PTY default, opt-in pinned `hc` terminal adapter and Codex app-server; local scoped IDs | Pinned `hc` as default after gates, provider-neutral CLI/ACP contract, explicit recovery state |
| `workspace` | Typed Rust commands with canonical root and compare-before-save | Continue scoped file operations for editor and diagram assets |
| `git` | Not implemented | Read-only DAG/diffs first, later confirmed staging/worktrees |
| `diagrams` | Mermaid display for agent content | Lazy Excalidraw React tab with local assets and a versioned Mate diagram skill |
| `bots`, `usage`, `remote` | Not implemented | Opt-in routines, source-labelled local usage, and a paired read-only mobile companion |
| `web` | Separate static landing/docs | Publish only verified desktop capability and explicit future gates |

The React renderer never chooses an arbitrary executable path or host file path. Rust owns processes, local runtime IPC, scoped file access and cancellation. The selected provider owns its login and approval semantics; Mate never extracts tokens. `hc` runs with the OS user's permissions and retains terminal state, so adopting it requires a data-at-rest, update, telemetry and local socket review. Its OSC 7501 status is only an optional signal from programs that emit it, never an approval decision or proof that all agents are discoverable. Window close now detaches an opt-in `hc` terminal and stops the native PTY; explicit Stop kills either. Current Mate can reattach only one `hc` terminal for the same workspace and CLI. It does not silently resume provider work after OS restart.

## Decisions
- [ADR-001](adr/001-desktop-stack.md) – native shell.
- [ADR-002](adr/002-provider-boundary.md) – official CLI boundaries.
- [ADR-003](adr/003-filesystem.md) – scoped native workspace.
- [ADR-004](adr/004-agent-session-engine.md) – process lifecycle, approvals, and local metadata.
- [ADR-005](adr/005-m2-workspace-editor.md) – bounded editor operations and their file boundary.
- [ADR-006](adr/006-session-first-navigation.md) – project-scoped sessions, history read and panel sizing.
- [ADR-012](adr/012-replaceable-terminal-runtime.md) – independent client and gated terminal runtime experiment.
- [Performance budget](PERFORMANCE.md).
