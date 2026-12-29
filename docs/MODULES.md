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
| Mobile companion | Planned after alpha/beta | Paired read-only access first, direct authenticated transport, revocation and later explicit messages/approvals. Herdr mobile terminal compatibility is separate from Mate chat. |

Light/dark themes and panel layout are current Mate UI features. Any future module setting must remain keyboard-accessible, describe its file/process/network access and avoid loading remote assets by default. Screenshots on the landing come from the checked-in browser fixture; they do not demonstrate an authenticated provider or the optional `hc` adapter.

Useful public implementations inform behavior and integration choices: [herdr-core protocol](https://github.com/herdrdev/herdr-core/blob/master/schema/README.md) (Apache-2.0) and the [Excalidraw React SDK](https://plus.excalidraw.com/docs/sdk/excalidraw/installation) (MIT source). Herdr-app mods are trusted code for its own UI and cannot be installed as Mate modules. Reuse of any third-party code requires a compatible license and review of that exact version.

## Community gallery observations

The [Herdr gallery](https://herdr.dev/gallery/) is useful as a set of workflow examples; its layouts and mods target Herdr App, not Mate's React client. [Herdr T3](https://herdr.dev/layouts/JinJieBeWater/herdr-t3/) puts agents needing attention in an inbox and separates running and finished work. [herdr-ide](https://herdr.dev/layouts/codexceed/herdr-ide/) combines file tabs, terminal panes and Markdown/Mermaid in a split workspace. These support Mate's session-first and configurable-panel direction without implying binary or mod compatibility.

[Git Changes](https://herdr.dev/mods/aBER0724/herdr-git-changes/) shows history, graph and diff tabs, but Mate still needs a real Git DAG and guarded writes. The [Excalidraw mod](https://herdr.dev/mods/coyaSONG/herdr-excalidraw/) reloads on external file changes, a useful case for Mate's conflict-aware editor; the React SDK remains Mate's planned canvas. [Usage Bar](https://herdr.dev/mods/berkeatac/herdr-usage-bar/) makes unavailable quota readings explicit. [brunna](https://herdr.dev/mods/imaknas/brunna--integrations--herdr/) presents schedules, project mail and decisions needing a person; Mate's bots remain opt-in with scoped permissions. No gallery mod or image was copied, installed or executed for this review; code reuse would require a separate exact-license audit.
