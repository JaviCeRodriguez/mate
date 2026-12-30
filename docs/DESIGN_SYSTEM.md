# Mate design and interaction guide

Mate is a local-first workspace for a developer today and, later, people in product, testing, and design. A person may hold several roles. Keep the shared project, session, and review language stable as role-specific tools arrive. [Product context](../PRODUCT.md) and the [session UI review](SESSION_UI_REVIEW.md) record the current scope and references.

## Product hierarchy

1. **Work:** the active project, task, and next action should be readable before configuration.
2. **Context:** show agent, model, effort, branch, and process state near the work they affect.
3. **Evidence:** expose changed files and counts first, then the selected diff. Never replace a review with an unstructured Git dump.
4. **Control:** put reversible selection before Send; label process and file effects where they occur.

The sidebar is navigation and attention: search, state groups, session cards, and Settings. The tab bar holds open work surfaces, including terminal, chat draft, comparison, file, and document. Closing a tab and archiving a session are distinct actions. A terminal title uses its agent name when detected, otherwise `Terminal N`, followed by the project folder. Show the same identity in the sidebar and tab bar.

## New session

The sidebar pencil defaults to a chat composer; its chevron always offers Chat and Terminal. Settings can make the pencil open the terminal provider picker or ask every time. Terminal asks for project and installed agent before starting the provider CLI. Opening Chat shows a compact introductory composer, centered in the available canvas. The title names the current project and offers a direct route to work without one. The message field is primary; project, agent, model, and reasoning controls sit in its footer. An expanded selector shows installed agents, model choices, and reasoning effort in aligned columns. A choice remains editable until the first message is sent. The first message starts the provider's official CLI in the selected local context. The CLI terminal owns subsequent conversation for now; do not style it as a native chat transcript. Never imply that choosing a choice starts inference.

Choosing a model must not require typing an ID. Show **Provider default** and a short, labeled list of published model suggestions for Codex. Label these as suggestions because Herdr does not expose the current account's model entitlements. For agents without a verified catalog, show the provider default and let their CLI manage further model choice. Only offer installed agents. Preserve a clear draft state, disabled or explained invalid actions, and a discard confirmation when a draft contains work. Do not advertise `@files`, attachments, or slash commands until they work in Mate.

Codex permission choices appear below the card: CLI default, read-only, and workspace write. Workspace write needs a selected local project. For other agents, say clearly that permissions are controlled in their CLI. Use SVG assets for chevrons, checks, arrows, close actions, and other interactive icons. Keep a consistent 24 px viewBox, stroke weight, and semantic color across themes; avoid Unicode characters that vary by font and platform. Settings opens inside the sidebar so changing the language does not close a session draft.

When a native transcript becomes available, distinguish user messages, agent response, tool activity, pending approvals, and errors with consistent spacing and text labels. Collapse lengthy activity while leaving its status visible. Keep the composer anchored and preserve project and provider context through the conversation.

## Branch comparison

Choose a local base branch from an enumerated, filterable list. The header shows the comparison and totals. A separate file list shows status, path, additions, and removals. Selecting a file loads its detail on demand. The detail shows path, hunk headings, old/new line numbers, and semantic added/removed backgrounds. Long code lines scroll horizontally; indicate that affordance. Loading, empty, binary, truncated, and error states need plain language. A single file failure must leave the file list usable. The current comparison is read-only and includes tracked changes against the selected local branch.

Use green/red semantics only as a second signal: `+`, `−`, status letters, and line numbers carry the same information without color. Avoid treating all differences as one enormous text block or inferring a merge result from the diff. Future split/unified controls must preserve the same file navigation and status language.

## Visual language

| Element | Rule |
| --- | --- |
| Canvas and panels | `background` is the terminal; `canvas` is the workspace around panels; `surface` is readable content; `chrome` is navigation and headers. |
| Text | `foreground` for primary content, `muted` for supporting labels, `dim` for line numbers and tertiary detail. |
| Actions and focus | `accent` and `accent_foreground`; selected/hover states use their semantic tokens. Interactive controls need an accessible name and visible focus. |
| Status | `working`, `blocked`, `done`, `idle` always accompany text. `diff_added_bg` and `diff_removed_bg` pair with line markers. |
| Density | Sidebar 264 px by default; file/history panels 360 px; comparison file list 246 px. Use 11–12 px for dense secondary metadata, 15 px for empty-state titles, 20 px for main view headings. Let primary content take the remaining width. |
| Shape and rhythm | Prefer restrained 4–7 px corners, 8–14 px internal spacing, 18–20 px main view padding. Borders separate regions; color indicates selection and meaning. |

The four theme JSONs in [`themes/`](../themes/) are the color source: Mate and Albiceleste, light and dark. Do not hard-code palette colors in a mod. The layout follows system appearance until a person selects a theme in Herdr appearance settings. `scripts/test-themes.mjs` checks 4.5:1 contrast for the tested text roles, including diff backgrounds. Each new semantic color must be added to all four themes and checked in the app.

## Language and copy

English is the default for Mate-controlled UI; Settings offers Español. Store only `en` or `es` in `mate.locale`. Translate navigation, actions, placeholders, empty states, errors, and status labels together. Keep project names, paths, provider names, model IDs, Git refs, and code unchanged. Prefer short action labels: **Start session**, **Compare branches**, **Archive**, **Restore**. Tell the user what is happening during local process work and what completed afterward.

Mate cannot translate Herdr's native Files, Changes, terminal, or application Settings internals. Keep the language boundary explicit in product claims and revisit it when those surfaces become Mate-owned or the host exposes localization hooks. Review both languages at narrow widths for clipping, and test light and dark themes with real content before release.

## Review gate

For a visual change, inspect the result in Herdr with a real project, empty state, populated state, and both languages. Check hover, focus, clipping, long names, narrow windows, and screen reader labels. Record what was actually observed in [verification](VERIFICATION.md). A working screenshot is evidence for that state only, not proof of full accessibility or release readiness.
