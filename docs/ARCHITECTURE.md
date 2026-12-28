# Architecture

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

## Decisions
- [ADR-001](adr/001-desktop-stack.md) – native shell.
- [ADR-002](adr/002-provider-boundary.md) – official CLI boundaries.
- [ADR-003](adr/003-filesystem.md) – scoped native workspace.
- [ADR-004](adr/004-agent-session-engine.md) – process lifecycle, approvals, and local metadata.
- [ADR-005](adr/005-m2-workspace-editor.md) – bounded editor operations and their file boundary.
- [ADR-006](adr/006-session-first-navigation.md) – project-scoped sessions, history read and panel sizing.
- [Performance budget](PERFORMANCE.md).
