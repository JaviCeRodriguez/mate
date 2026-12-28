# M2 editor manual test

Use the ignored local folder `manual-test-project` beside this document's parent directory. It contains only disposable sample text. Do not test on a valuable workspace yet.

1. From the repository root run `npm install` if needed, then `npm run tauri dev`. In Mate, choose **Open folder** and select `D:\proyectos\mate\manual-test-project` on this Windows checkout.
2. Open `src/main.ts` and `docs/notes.md`. Both tabs should remain open; switch between them. Edit `src/main.ts`, press Ctrl+S and confirm Saved. Ctrl+Tab changes tabs; Ctrl+W closes the current tab (asks before discarding an unsaved edit). Ctrl+P opens workspace search.
3. Create `docs/extra`, create `docs/extra/test.txt`, then select the file in the explorer and use **Move** to rename it to `docs/extra/renamed.txt`. Open it, edit and save. Move it to `docs/renamed.txt`, then select `docs/extra` and remove the empty folder. Attempting to remove a nonempty folder or move onto an existing target should fail.
4. Search for `mate`; open the `docs/notes.md` result. Search is bounded and may omit matches in large workspaces.
5. Open `src/main.ts` in Mate, make a local unsaved change. In another editor, change that same file on disk. After about three seconds the reload icon should appear. Press Save in Mate: it should report a conflict and keep the external version on disk. Use the reload icon and confirm discard; the external version should appear. Restore the sample file after the test if desired.
6. If you already have the official Codex CLI installed and signed in, optionally select read-only access and send: `Describe the files in this disposable workspace without changing anything.` Confirm the response streams. This sends the prompt and project context to the selected provider and may use your account quota. The native GUI approval and authenticated resume flows still need explicit observation; use only this disposable project and record the CLI version and outcome without credentials or transcript.

Report the OS, Mate branch/commit, which steps passed, and any visible error. This test does not authorize a release. Packaging and publishing follow a later explicit request.

## Session navigation increment

1. Restart `npm run tauri dev` on `feat/session-first-ui`. The initial view should show **New session**, a project button in the composer, Codex/model/effort/permission controls, and a composer that grows with text up to a maximum height.
2. Choose `manual-test-project` from the composer. Existing sessions from other previously selected projects should appear in the sidebar with their project names. Open an existing disposable Codex session and confirm the project and recent messages load. The history read may report incompatibility on an older CLI; record that exact outcome.
3. On a disposable session, rename the title, change its status among **In progress**, **Waiting for you**, and **Completed**, archive it, search under **Archived sessions**, then restore it. No extra model turn should run for these metadata changes.
4. Drag the separators beside Sessions and the editor, and above the file tabs. Use arrow keys while each separator has focus. Close and reopen the app to check that widths and explorer height persist.
5. The provider control can open Claude Code's separate terminal when its official CLI is installed. It does not transfer the Codex conversation. Read-only and workspace-write still require Mate's one-off native approvals; full access is not available in this increment.

## Settings surface increment

1. Open **Settings** at the bottom of the sessions sidebar. Visit General, Appearance, Agents, and Layout with mouse and keyboard. Escape and the close button should dismiss the dialog.
2. Change Appearance to Light, Dark, then System. Confirm each changes the app immediately and the final preference survives restart.
3. Agents should report installed CLIs without opening account or token files. **Recheck installed CLIs** should refresh detection without starting a model turn.
4. Resize the three panels, then choose **Reset panel sizes** in Layout. Confirm the dimensions return to their starting values and persist after restart.

## Session composer increment

1. Start a new session. Click the project name in the heading or the project control beneath the composer. Search the recent list, select a project, and use **Open local folder…** for a new one. After reopening Mate, the selected folder should still appear in Recent projects even if it has no agent session.
2. Type an unsent draft, change between two disposable projects, and confirm the draft survives. Clear it before continuing.
3. Open **Codex model and reasoning**, load the installed CLI catalog, choose an advertised model and one of its advertised effort levels. No turn should start. Switch sessions and verify model overrides and workspace-write permission reset to defaults.
4. Open **Agent provider** and **Agent access**. Claude Code should be unavailable when its official CLI is absent. Access offers only read-only and workspace-write; the latter still uses native one-off approval requests. Press Escape or click outside each menu to dismiss it.
