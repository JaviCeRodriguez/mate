# Roadmap

Milestones represent acceptance gates, not promises or dates.

## M0 – Desktop foundation (0.1 alpha)
- [x] Original Mate shell: threads / agent / explorer / editor.
- [x] Native scoped workspace text CRUD and safe deletion confirmation.
- [x] Document technical choices, threat model, contributor rules, provider boundaries.
- [x] Cross-platform build/test workflow.
- [ ] Validate native GUI on Windows, macOS arm64/x86_64 and Linux; publish signed installers only after passing.
- [ ] Establish repeatable baseline measurements from PERFORMANCE.md.

## M1 – Agent session engine (0.2)
- [ ] Codex app-server JSON-RPC stdio: initialize, thread/start/resume, turn start/interrupt, deltas, user approvals, model list, child cleanup.
- [ ] Claude Code official unmodified binary interactive PTY; review commercial terms first, all native auth methods remain available; no token interception or custom OAuth.
- [ ] Version/capability negotiation, explicit provider sign-in status, real integration smoke on consenting test accounts.
- [ ] Persist local threads, reload sessions, explicit permission scopes, logs with secret redaction.

## M2 – Full IDE (0.3)
- [ ] Tabs, rename/move/directories, search, file watchers and external-change conflicts.
- [ ] Git diffs and staging, isolated worktrees, selectable command terminal, language server support.
- [ ] Accessible shortcuts and keyboard-only workflows; update & undo flows.
- [ ] Installer packaging & app signing, per-OS UX.

## M3 – Own models (0.4)
- [ ] Internal provider interface with locally installed compatible CLIs / ACP and Ollama CLI. No mandatory REST inference or API key.
- [ ] Streaming, context selection, tool approval, capability and model discovery; no credentials in logs.
- [ ] No in-app OAuth planned. Only review official OS/native CLI auth updates if needed.
- [ ] Offline default, no telemetry; optional opt-in diagnostics.
