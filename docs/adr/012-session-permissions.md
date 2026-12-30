# ADR 012: Permission choice before starting a session

Status: Accepted for the current Windows layout. Date: 2026-12-30.

## Context

The new-session composer already selects a project, installed agent, model and reasoning effort. The user asked to select permissions at the same point. Codex documents separate sandbox and approval settings in its [CLI reference](https://developers.openai.com/codex/cli/reference) and [sandbox guide](https://developers.openai.com/docs/sandboxing). Mate does not own provider authentication, the CLI process or its runtime permission prompts.

## Decision

For Codex, show three choices: **CLI default**, **Read-only**, and **Workspace write**. The default passes no permission arguments and leaves the user's CLI configuration in charge. The latter two append `--sandbox read-only|workspace-write` and `--ask-for-approval on-request` only when Send launches the official CLI. Workspace write requires a selected local project; choosing No project resets it to CLI default. The UI does not offer full access or automatic approval. Other agents show that their permissions remain in their CLI until an official provider-specific mapping is verified.

If Herdr's agent launch arguments already specify sandbox, approval or extra writable roots, Mate rejects a nondefault choice instead of combining potentially conflicting values. The selector is local state: opening it creates no process and does not inspect credentials. Switching agents resets the permission choice. The first message still requires an explicit Send.

## Boundaries and consequences

Herdr chooses the initial working directory from the selected space. Mate only passes separate CLI arguments and a task to `tab.new` or `space.new`; it does not write files, change Git state or grant permissions itself. The provider applies sandbox rules and handles escalation prompts. An existing Codex configuration can affect details such as additional writable roots or approval reviewer; Mate does not audit private configuration. Accordingly the UI describes the selected CLI mode, not a guarantee about every runtime action.

`scripts/test-compose.mjs` was extended before implementation. It checks argument mapping, rejection of unsupported and conflicting modes, required project context and mock cancellation without a launch. Live observation and remaining manual checks are in [verification](../VERIFICATION.md). A native provider integration must receive its own auth and permission ADR and pass cancellation tests.
