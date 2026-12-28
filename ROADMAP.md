# Roadmap

Milestones are acceptance gates, not dates or claims of completeness. Reviewed 2026-12-27.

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

- [ ] First on-demand alpha GitHub prerelease: Windows x64 installer and separate macOS Apple Silicon / Intel DMGs with verified checksums. Signed/notarized production releases remain future work.

## M2 – Full IDE
- [ ] Tabs, rename/move/directories, search, file watchers, external-change conflicts and atomic save.
- [ ] Git diffs/staging, isolated worktrees, selectable terminal, language servers.
- [ ] Keyboard-only workflows, expansion limits/virtualized explorer, configurable locale and UI.
- [ ] Signed installers and safe update/undo workflows.
- [ ] User-defined themes with constrained semantic token overrides and contrast validation, based on the [shared design system](design-system/README.md).

## M3 – Own models, CLI first
- [ ] Internal provider interface and ACP; locally installed compatible agents and Ollama CLI; no mandatory REST inference or API keys.
- [ ] Model capabilities, context selection, streamed events, explicit tool approval and safe cancellation. No hidden cloud fallback.
- [ ] Native auth only; no third-party OAuth/credential intermediation.

## M4 – Proactive local bots (future, not implemented)
- [ ] Explicit opt-in per bot, user-defined schedule/event triggers, budgets and concurrency limits.
- [ ] Default read-only suggestions, isolated Git worktree per worker, allowlisted projects/connectors; external content is untrusted input.
- [ ] Human approval for side effects, transparent activity log with scope/results/errors, pause and kill switches; no unsolicited external action.
- [ ] Local execution and official CLI or ACP adapters only; no shared remote credentials, direct inference API or implicit privilege escalation.
- [ ] Review and validate against [Orca bots](https://orca.dev/docs/bots), [automations](https://orca.dev/docs/cli/automations) and [security](https://orca.dev/docs/bots/security). Do not inherit unsafe defaults.

- [ ] Evaluate the staged [Focus and Orca proactive-bot research](docs/PROACTIVE-BOTS-RESEARCH.md) (P0-P3) before implementation; all scheduled execution remains opt-in, local-first and read-only by default.
