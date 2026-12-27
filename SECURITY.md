# Security

Development alpha. Test on disposable workspaces until native integrations are validated with provider accounts.

Report issues privately through GitHub private vulnerability reporting if enabled, or contact maintainer privately. Do not post exploit details, tokens or logs in public issues.

- Mate has no required network listener, telemetry or direct inference API. Users install and authenticate through official provider tooling; Mate never reads vendor token files or offers third-party Claude OAuth.
- Codex app-server: fixed executable and stdio args, explicit Send confirmation, read-only default, optional user-selected workspace-write with network off, native on-request user reviewer. One-off approval only for command/diff with sufficient detail. Unsupported and broad permissions fail closed; no persistent grants. Approval IDs scoped to process/turn, expire after 120 seconds. A hostile local CLI executable, provider bugs or overridden config may still be dangerous; verify installed binary and use native approvals.
- Claude interactive PTY: explicit Launch CLI, official unmodified binary, native mode and permission decisions preserved. Output and input are forwarded transiently, not saved. This is not a secret manager; authenticate in vendor's native flow and avoid pasting secrets. No provider prompt/inference executed during tests. Native PTY integration is experimental, not a sandbox guaranteeing workspace confinement.
- JSON lines bounded 8 MiB, channel bounds, timeouts and process group termination. Native window-close interrupts before exiting. No automatic retry after unknown turn result. Detached process breakaway/forced termination and malicious local PATH require further work.
- Canonical root chosen by native dialog. Relative paths reject traversal, hidden/internal and links/reparse points; regular UTF-8 text only <= 2 MiB. File deletes require matching file name; no recursive delete. Existing file conflict checked; concurrent local modification race and non-atomic overwrites remain alpha limitations.
- Local app-data stores workspace paths and provider thread IDs/neutral titles, not prompts or Claude terminal contents. Official Codex CLI owns session transcript and its own retention/telemetry. Never open or paste private credentials. Prompts/context may leave machine to selected provider. Protect OS user account and local app data.
- No unsolicited proactive bots. M4 future: opt-in, read-only default, scope budgets, isolated worktrees, explicit side-effect approvals, external content untrusted, pause/kill.
- Further review: supply chain, executable trust, command output/rendering, native sandbox fidelity across OSes, file races, installer signing and safe updates.
