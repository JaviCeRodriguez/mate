# Architecture

```mermaid
flowchart LR
  U[React / CodeMirror] -->|typed Tauri IPC| R[Rust core]
  R --> F[Selected workspace]
  R --> P[Provider process adapter]
  P --> C[Installed official Codex CLI]
  P -.future.-> A[Official Claude Code binary]
  P -.future.-> O[Local model endpoint]
```

The WebView never receives broad filesystem access. Native selection sets one workspace root. Commands list only direct children, so large trees expand lazily, read/write only UTF-8 files <= 2 MiB, and protect system/hidden folders. Root state and child-process management reside in Rust. Relative paths crossing link boundaries are denied. File mutation and agent activity are separated; explicit editor saves are independent of provider sessions.

The design uses three panes: project/threads, agent and file editor. Browser preview is a fixture, not real filesystem; native uses Tauri invoke. No network server, cloud DB or telemetry. The MVP process adapter uses only the official locally installed CLI, and the agent session model remains future work. Platform abstraction uses native WebView2, WKWebView and WebKitGTK.

## Decisions
- [ADR-001](adr/001-desktop-stack.md) – native shell.
- [ADR-002](adr/002-provider-boundary.md) – official CLI, auth and approval boundary.
- [ADR-003](adr/003-filesystem.md) – scoped native workspace.
- [Performance budget](PERFORMANCE.md).
