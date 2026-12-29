# Roadmap

Milestones are dependency gates, not dates. Reviewed 2026-12-29. `[x]` means implementation evidence exists; it does not imply all platforms or real provider flows have passed. The [prior detailed M0/M1/M2 checklist](docs/ROADMAP-BASELINE-2026-12-28.md) remains available as historical evidence; the [verification log](docs/VERIFICATION.md) records test limits. See [architecture](docs/ARCHITECTURE.md) and [ADR-012](docs/adr/012-replaceable-terminal-runtime.md).

## Existing foundation (M0/M1/M2, partial validation)

- [x] Mate Tauri 2/Rust + React/TS shell, light/dark themes, resizable panels, session and file tabs, session-first project navigation and composer with provider/model/permission selection.
- [x] Scoped workspace explorer: navigation/search, create/edit/save/delete, rename/move, compare-before-save conflict detection, bounded previews and Markdown/Mermaid chat rendering. Native behavior and stronger race-safe file handles need further QA.
- [x] Official Codex app-server structured turns, streaming, local session metadata, recent provider history, explicit one-time approvals and cancellation; installed Claude CLI in native PTY. One authorized Codex read-only backend turn passed. Native GUI approvals/resume, Claude authenticated flow and multi-platform M1/M2 checks remain open.
- [ ] Accessibility audit, complete keyboard navigation, conflict resolution, file watchers, full history paging and multiple simultaneous project sessions.

## R0 — Runtime inventory and contract (in progress)

- [x] Preserve native PTY and Codex app-server while documenting runtime ownership and `hc` preview protocol. Add bounded JSON-RPC and framed transport tests; live no-agent Windows smoke is recorded separately.
- [ ] Capture current clean startup, private bytes and aggregate RSS, CPU and input p95 for one/several native terminals, without authenticated agents. Record machine and versions; existing Windows working-set measurements are not equivalent.
- [x] Add a Rust opt-in `hc` terminal boundary and TS backend/status event, with a visible prelaunch fallback to native PTY. One live terminal per canonical workspace can be found by core label and reattached after window close; general session persistence remains open.

## R1 — `hc` integration and default migration, gated

- [x] Record official `hc` 0.1.23 manifest and target hashes in [spike record](docs/HERDR-SPIKE.md), without executing the installer.
- [x] Verify Windows x64, Linux x64 and macOS ARM/Intel archive hashes, pin their extracted executable digests and inspect included LICENSE/NOTICE files without bundling. Windows live protocol passed; formal redistribution and other-platform live review remain open. No install script execution or automatic updates.
- [x] Negotiate pinned local `hc connect` generation/version/methods/framed mode. Isolated Windows no-agent tests passed attach, input, resize, detach, reattach and kill.
- [ ] Finish event and lifecycle recovery. Windows `hc` 0.1.23 now has a bounded event subscription, a fresh snapshot on reconnect, missed-snapshot and stale-sequence unit tests, plus a live no-agent ordering/reconnect test. Core crash, end-to-end window recovery, mock failures/cancellation at every launch boundary, and observer/credit stress remain open.
- [x] Feature-flag a Windows x64 terminal by explicit path and SHA-256; prelaunch failure falls back to native PTY. Window close detaches and explicit Stop kills; `keep:false` prevents automatic resume instructions.
- [ ] Verify native GUI, process crash, app/OS restart and multiple Mate terminal/session tabs; test macOS arm64/x86_64 and Linux live with pinned binaries. Windows no-agent core tests passed two concurrent workspaces with independent cancellation, abrupt client disconnect, graceful core restart and a verified isolated core-process kill that preserved the shell PID. Full Mate/UI crash and OS restart remain open. Mate's UI still permits one active run. Provider resume must be explicit; no silent turn replay.
- [ ] Compare private memory and aggregate RSS, startup, CPU and input latency for one/several terminals against R0. Confirm local IPC permissions, stored output and telemetry opt-in-only policy. Record any blocking regression with a reproducible test.
- [ ] Make verified `hc` the default terminal/execution/coordination runtime, migrate Claude and general terminal sessions, then remove equivalent duplicate native lifetime code. Keep Codex app-server as a complementary structured conversation/approval adapter. Compare alternatives on the same gates; if another runtime performs better for a required path, record the evidence in ADR-012 and use it.

## R2 — Session and provider evolution

- [ ] Maintain project sessions, visible lifecycle, structured Markdown/Mermaid, configurable panels and tabs while supporting multiple active sessions. Codex app-server remains the structured chat and approval source; `hc` carries terminal bytes only.
- [ ] Provider-neutral local CLI/ACP adapter, Claude native integration and later own models through a local CLI such as Ollama. Each provider documents official authentication and permissions and passes mock cancellation tests. No default API keys, token extraction or paid inference.
- [ ] Persist intent separately from process state. On restart reconcile runtime/provider state, offer reattach or explicit provider resume and display unknown results honestly.

## W1 — Git workspace (after runtime/file boundaries)

- [ ] Read-only, paginated real Git DAG with branches, merges, commits, tags, filters and diffs; verify against Git in mock repositories, never invent edges.
- [ ] Then guarded staging and isolated worktrees with explicit confirmation, safe path checks and cancellation.

## W2 — Diagrams (after scoped workspace save)

- [ ] Lazy-load the official [Excalidraw React package](https://plus.excalidraw.com/docs/sdk/excalidraw/installation) in a tab. Self-host fonts/assets; edit `.excalidraw` JSON and workspace assets through typed, conflict-aware commands. Import/export PNG/SVG, Mermaid-to-scene conversion and round-trip tests.
- [ ] Version a Mate diagram skill that turns wireframes and diagrams into reviewable requirements and edits scenes. Attach only explicit text/JSON context; diagrams are untrusted content and never authorize external instructions.

## W3 — Usage and voluntary bots (after session identity and permissions)

- [ ] Local usage dashboard by provider/agent/project/session, today/yesterday/7/30 days in the chosen timezone. Label official tokens, subscription limits, estimates and unavailable data separately. No invented subscription cost or credential inspection.
- [ ] Opt-in bot roles and schedules/events with next run, history, budget, read-only default, minimum scopes, isolated worktree, audit log, pause/kill and human review before side effects. No unauthorized external actions or default telemetry.

## W4 — Remote companion and visual workspaces (after alpha/beta)

- [ ] Research direct SSH/VPN/Tailscale or authenticated encrypted channel, pairing/revocation and approvals. Begin Mate Android/iOS companion read-only; messages only after explicit consent. Never expose public local IPC. Test Herdr mobile only for compatible terminal streams, not Mate structured chat.
- [ ] Discover visual work views inspired by Javier's workflow. “Inquway” reference is unconfirmed; do not import private code or employment data.

## Release gates

Keep desktop CI selective/manual and local checks. Do not publish installers or releases automatically. Every gate records tested OS, binary version, measurements, failures and fallback. A large runtime replacement is reviewed in PR and is not auto-merged.
