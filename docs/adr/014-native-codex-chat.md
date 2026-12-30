# ADR 014: Persistent native Codex chat

Status: Accepted for the Windows preview. Date: 2026-12-30.

## Context

The introductory composer previously sent the first message to a CLI terminal. This broke the expected chat flow after Send. Herdr 0.1.21 has mod tabs but no structured agent transcript API. A new tab also requires a space, whose initial shell can briefly appear.

## Decision

The pencil action displays the composer in the layout stack when there is no space. No space or process is created until Send. After Send with Codex selected, Mate creates a `mate-chat` tab, then selects the tab stack. A new space's initial shell is closed while the composer remains visible. Other agents retain the explicit CLI terminal path until their structured protocol, authentication and approval behavior are documented and tested.

`mate-chat` uses the official `codex app-server` stdio protocol through a local Node bridge. It inherits Codex CLI authentication; Mate neither reads tokens nor implements login. The bridge initializes the server, starts or resumes a persisted thread, sends a turn and consumes structured message and approval events. Follow-up messages reuse the thread ID. The selected model and effort are sent as protocol fields. The bridge pins `on-request` approval and disables network in both sandbox choices. The default and Read-only choices start in `read-only`; Workspace write is offered only with a local project and sets that project as the sole writable root. The UI offers only one-time Accept and Decline, plus Stop via `turn/interrupt`. Unknown server requests fail closed.

Chat messages and thread IDs live in a Mate-owned JSON file under Herdr's app home, separate from the repository. The Node helper receives only local file paths in argv; prompts and responses are not command arguments. It checks file type and directory boundary, writes state atomically and caps the UI payload below Herdr's 1 MiB read limit. The app-server is a child process limited to one turn and killed afterward. This preview requires Node 22+ and an installed, authenticated Codex CLI. On restart, the mod reads its local state; the next message resumes the Codex thread. The `mate-chat` tab remains listed in the session inbox.

## Verification and limits

Pure tests cover request validation, explicit approvals, mock cancellation, and chat tab creation order. `herdr-app check` loaded the mods without an error; a no-inference chat tab rendered in the app. No paid inference or live approval was run. The helper needs a real authenticated turn test before the native path can be called release-ready. The UI currently shows message text and command activity, but does not yet render all structured tool items or rich Markdown. Local chat files are not pruned automatically when a tab closes; retention needs a separate design.
