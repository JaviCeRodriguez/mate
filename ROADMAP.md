# Roadmap

Milestones are acceptance gates, not dates or claims of completeness. Reviewed 2026-12-28.

## M0 – Desktop foundation
- [x] Original three-pane Mate shell and lazy CodeMirror editor.
- [x] Native scoped workspace text CRUD and explicit deletion confirmation.
- [x] MIT, threat model, contribution rules, technical ADRs, provider boundary.
- [x] Windows native release compilation and process launch smoke; macOS ARM/Intel and Linux M0 CI passed (see verification). Windows M0 CI format failed on CRLF; fix included in M1, pending new matrix.
- [x] Build output size evidence; repeatable synthetic performance benchmark.
- [ ] Real startup-to-first-paint and end-to-end p95 input / IPC profiling; compare OS total RSS against targets; validate all native GUIs and package signed installers.

## M1 – Agent session engine (0.2 alpha, in progress)
- [x] Real official Codex app-server JSON-RPC stdio protocol: initialize, thread/start/resume, turn/start, turn/interrupt, deltas + completed items.
- [x] Workspace-bound provider thread metadata on disk, restore recent history from official CLI on resume; no Mate prompt log.
- [x] Native one-time command/file approvals with exact request ID, explicit approve once / decline / cancel, expiry, deny unsupported permission categories and incomplete details. Read-only default, optional explicit workspace-write. No bypass or persistent grant.
- [x] CLI model/list on explicit demand; detection is passive; version/catalog are not subscription entitlement checks.
- [x] Supervised process group, bounded JSON frames/output, graceful interrupt timeout, no silent retry. Synthetic full wire replay and isolated installed CLI handshake.
- [x] Unmodified installed Claude Code interactive local PTY + lazy xterm panel; official login and native permissions preserved; no embedded OAuth/API inference.
- [x] One authorized authenticated Codex read-only backend turn with the official CLI subscription login, synthetic workspace, streamed deltas and persistent session metadata (no separate API key).
- [ ] Validate authenticated Claude flow on a consenting account (CLI absent on tested machine) and native Codex GUI turn, live approvals and authenticated resume.
- [ ] Native app-server approvals across actual provider versions and full thread paging, read-only resume history hydration before turn, multiple concurrent workspace sessions, OS force-kill cleanup and process/version compatibility testing.

- [x] First on-demand alpha GitHub prerelease: Windows x64 installer and separate macOS Apple Silicon / Intel DMGs with verified checksums. Signed/notarized production releases remain future work.

## M2 – Full IDE
- [x] Session-first landing and project picker, cross-project Codex sidebar with status/archive/search, user title edit, limited on-demand history read, catalog-based effort selection and resizable panels. Native GUI and provider-version checks still pending. See [ADR-006](docs/adr/006-session-first-navigation.md).
- [x] Navigable Settings dialog with a persistent sidebar entry, local theme control, passive provider status and layout reset. Windows native Mate GUI inspected; other platforms and user testing pending. T3 Code component study and scope limits in [ADR-007](docs/adr/007-settings-surface.md).
- [x] Task-first composer with searchable recent projects, native folder picker, provider/model/effort/permission menus, and local project registry with opaque IDs. Windows native GUI verified, including reopening a project with no session after a page reload; user and other-platform validation pending. See [ADR-008](docs/adr/008-composer-project-picker.md).
- [x] Default sessions/content/explorer layout with movable and hideable side panels, shared session/file tabs, five-second editor autosave, isolated Markdown/HTML previews, palette JSON controls and native chosen-location project creation. Browser preview and core tests passed; native GUI flow on target OSes pending. See [ADR-009](docs/adr/009-tabbed-workspace-customization.md).
- [x] Prompt-derived local titles for new Codex threads, fixed project after thread creation, rendered agent Markdown/GFM and isolated expandable Mermaid diagrams; inset archive-search focus and side-aware panel resizing. Core and browser preview tests passed; live provider and native GUI validation pending. See [ADR-010](docs/adr/010-thread-titles-and-agent-content.md).
- [x] Explorer search and action rows, inline double-click rename, internal drag-to-folder move, contextual file actions, shell selection limits and native browser accelerator suppression. Core and browser preview tests passed; native OS shortcut and drag behavior pending. See [ADR-011](docs/adr/011-explorer-native-chrome.md).
- [x] Matched light/dark IDE fixture captures on the landing, selected with the site theme, plus a reduced-motion-aware pointer highlight. Website build and desktop/mobile browser review passed.
- [ ] Revisit an interactive in-page replica of the IDE once the desktop UI has settled; current landing uses actual screenshots.
- [ ] Model-generated titles with explicit inference policy; reviewed Codex-to-Claude conversation handoff; structured Claude chat support; richer permission modes without bypassing approvals.
- [x] Multiple open text tabs, single-directory create and empty-directory removal, file/folder move and rename, bounded text search, explicit external-change reload and temporary-file replacement save. Core tests and browser preview passed; native GUI validation pending. See [ADR-005](docs/adr/005-m2-workspace-editor.md).
- [ ] Validate editor changes in native GUI and across target OSes; add real file watchers, conflict resolution, stronger race-safe filesystem handles and explorer truncation reporting.
- [ ] Validate native palette dialogs, scratch sessions and panel layout on target OSes; design cleanup for unsent scratch roots, provider update controls and pull-request integration.
- [ ] Git diffs/staging, isolated worktrees, selectable terminal, language servers.
- [ ] Complete keyboard-only workflows and accessible explorer navigation, expansion limits/virtualized explorer, configurable locale and UI. Initial tab and search shortcuts are present.
- [ ] Signed installers and safe update/undo workflows.
- [x] Local Windows Sandbox and Ubuntu Docker installer QA entry points, plus desktop PR skill and macOS post-build smoke coverage in manual workflows. Native Sandbox, Docker and macOS runner results still require execution before claiming platform validation.
- [ ] User-defined themes with constrained semantic token overrides and contrast validation, based on the [shared design system](design-system/README.md).

## M3 – Own models, CLI first
- [ ] Internal provider interface and ACP; locally installed compatible agents and Ollama CLI; no mandatory REST inference or API keys.
- [ ] Model capabilities, context selection, streamed events, explicit tool approval and safe cancellation. No hidden cloud fallback.
- [ ] Native auth only; no third-party OAuth/credential intermediation.

## M4 – Proactive local bots (future, not implemented)
- [ ] Explore defined roles and voluntary local routines within the Agent IDE; keep each project's scope and provider visible before enablement.
- [ ] Explicit opt-in per bot, user-defined schedule/event triggers, budgets and concurrency limits.
- [ ] Default read-only suggestions, isolated Git worktree per worker, allowlisted projects/connectors; external content is untrusted input.
- [ ] Human approval for side effects, transparent activity log with scope/results/errors, pause and kill switches; no unsolicited external action.
- [ ] Local execution and official CLI or ACP adapters only; no shared remote credentials, direct inference API or implicit privilege escalation.
- [ ] Validate the staged [Mate proactive bots plan](docs/PROACTIVE-BOTS-RESEARCH.md) (P0-P3) before implementation, including file/process boundaries, mock cancellation and scope enforcement. Focus and Orca are product inspirations, not Mate behavior or permission defaults.
