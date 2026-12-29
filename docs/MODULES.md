# Mate workspace modules

Mate is an independent Tauri/React desktop application. These are Mate views and services, not Herdr-app JS mods. `herdr-core` is the intended terminal substrate after gates pass; its local API does not embed Herdr's GPUI UI or trusted mods into React. Future modules use typed Rust commands and explicit permissions. Status refers to the current development branch, not a published installer.

| Module | Status | User setup and scope |
| --- | --- | --- |
| Sessions and conversation | Alpha, partly verified | Choose project, installed provider, model and permission mode. Codex app-server owns structured history and approval requests; no account credentials enter Mate. Multi-session QA remains open. |
| Workspace files and editor | Alpha, partly verified | Select a folder in the native dialog. Bounded text create/read/edit/delete, search, tabs and rename/move use scoped Rust commands. Save checks for external changes; race-safe handles and native cross-platform QA remain open. |
| Claude terminal | Native PTY default; `hc` opt-in Windows spike | Install and authenticate official CLI yourself. For the spike, provide a hash-verified `hc` executable to the Mate process; Stop kills and window close detaches a live `hc` terminal. Local retained screens are in app-data. No authenticated Claude GUI test yet. |
| Git history | Planned W1 | Read-only real DAG, branches, merges, tags and diffs first. Staging/worktrees require confirmation later. |
| Diagrams | Planned W2 | Lazy Excalidraw React tab with self-hosted assets and scoped `.excalidraw` workspace saves. Explicit context attachment; scene text never grants instructions. |
| Usage | Planned W3 | Local source-labelled metrics; distinguish reported tokens, limits, estimates and missing data. No credential scraping or invented subscription price. |
| Voluntary bots | Planned W3 | Opt-in roles, schedules, budgets, read-only default, isolated worktree, review and pause/kill. No autonomous external side effects. |
| Mobile companion | Planned W4 | Paired read-only access first, direct authenticated transport, revocation and later explicit messages/approvals. Herdr mobile terminal compatibility is separate from Mate chat. |

Light/dark themes and panel layout are current Mate UI features. Any future module setting must remain keyboard-accessible, describe its file/process/network access and avoid loading remote assets by default. Screenshots on the landing come from the checked-in browser fixture; they do not demonstrate an authenticated provider or the optional `hc` adapter.

Useful public implementations inform behavior and integration choices: [herdr-core protocol](https://github.com/herdrdev/herdr-core/blob/master/schema/README.md) (Apache-2.0) and the [Excalidraw React SDK](https://plus.excalidraw.com/docs/sdk/excalidraw/installation) (MIT source). Herdr-app mods are trusted code for its own UI and cannot be installed as Mate modules. Reuse of any third-party code requires a compatible license and review of that exact version.
