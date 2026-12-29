# Verification log

## Runtime migration foundation (2026-12-29)

Base: `origin/main` at `5134e62`; migration is isolated from the open installer QA PR and its uncommitted source worktree. Windows local protocol tests validate bounded JSON-RPC response IDs/errors, generation-1 fail-closed behavior and 16 MiB framed-message shape. `cargo test --locked` passed 30 tests, with 2 existing intentional ignores. Frontend `npm test` passed 18 tests, `npm run format:check` and `npm run build` passed. `npm run tauri build -- --no-bundle` produced a Windows native executable. The site build and `npm --prefix web test` passed for 14 pages and 704 links/assets/anchors. Browser fixture E2E displayed 10 passing test bodies, then the runner did not exit and was interrupted; this is not a clean E2E pass. No native GUI click-through was performed. No `hc` binary was found on PATH, so no live `hc` stream, lifecycle, performance or cross-platform compatibility is verified. Mate still runs the native Claude PTY and Codex app-server; no provider inference was started. The current R0 work is protocol groundwork, not a default runtime switch. The target remains verified `hc` as primary terminal runtime per ADR-012.

The locked `npm ci --ignore-scripts` audit reported 5 advisories (2 low, 1 moderate, 2 critical) across installed dependencies; production impact has not been triaged in this increment. The first sandboxed install failed due to npm exit handling; a retry outside the sandbox completed. No dependency version or lockfile changed.

## Tabbed workspace and agent rendering (2026-12-28)

Windows local `npm run check:desktop` passed (15 frontend tests, 26 Rust tests, 2 intentionally ignored); all 9 Playwright tests passed. Browser tests cover the default layout and all six panel orders, visibility persistence, keyboard and pointer resizing, inset archive-search focus, Markdown and HTML file previews, five-second autosave, palette JSON import/export, and Markdown/Mermaid message formatting with an enlarged diagram. The existing native Mate window was inspected read-only on a saved project thread: formatted agent text, fixed project control, default panel arrangement and contained archive-search focus were visible. The archived search was closed afterward. No new paid provider turn, native file dialog operation, or live new-thread title flow was executed. Native GUI validation of new-session creation, file autosave, palette dialogs and other OSes remains pending. Production `npm audit --omit=dev` reported two low advisories in Mermaid's KaTeX dependency, with no moderate, high or critical production advisory.

## Session-first navigation increment (2026-12-28)

Windows local check: `npm run check:desktop` passed (8 frontend tests, 19 Rust tests; 2 Rust tests intentionally ignored), all 4 Playwright browser preview tests passed, and `npm run tauri build -- --no-bundle` produced the native executable. Native Mate window displayed the new session-first landing. Synthetic app-server replay covered `thread/read`; no paid provider turn, real CLI history read, Claude authentication or cross-provider handoff was executed. Native GUI session switching/status/archive and panel drag need user validation. See [manual test](M2-MANUAL-TEST.md) and [ADR-006](adr/006-session-first-navigation.md).

## M2 editor increment (2026-12-28)

Windows local core and browser preview: `npm run check:desktop` passed (8 Vitest, 17 Rust; 2 Rust tests ignored intentionally), all 3 Playwright tests passed, and `npm run tauri build -- --no-bundle` produced the Windows native executable. Native operations cover scoped folder create/remove and move, conflict-preserving save, bounded search, and blocked hidden/traversal paths. Browser preview test covers tabs, folder create, move and search. Native GUI click-through and cross-platform matrix for these changes remain pending. See [manual test](M2-MANUAL-TEST.md). No provider turn was run for this increment.

2026-12-27: Windows x64, Node 24.13.1, Rust 1.99.1 and MSVC Build Tools. Native Cargo tests: 4 passing (scope traversal, CRUD and conflict protection, no directory delete, fixed CLI arguments). Frontend Vitest: 3 passing. Windows Codex CLI 0.162.1 found; no inference or account credentials used. Client authentication and real provider turn are not verified. Claude Code absent on this test machine. macOS Intel / ARM and Linux rely on CI runners; no cross-platform certification or performance measurements yet.

Browser Playwright smoke tests: 2 passing (fixture file create/edit/save/reopen/delete; agent unavailable in browser and screenshot). Production npm audit: 0 known vulnerabilities. Preview is a fixture and not an authenticated native provider turn.

Windows Tauri optimized release compilation succeeded (no bundle/signing). After lazy-loading CodeMirror, Vite output initial JS 251.79 kB / gzip 77.99 kB, editor JS 528.26 kB / gzip 184.97 kB fetched only upon first file open. These are production output sizes, not real startup/RSS or keystroke results. Browser tests repeated and passed after code splitting.

Native Windows smoke: release mate.exe 9.16 MiB (unsigned binary, no installer), process alive after four seconds with main window title Mate - Workspace; closed only this smoke process. Core process working set sampled 35.59 MiB; excludes WebView children and is not an idle total-RSS benchmark. No GUI-native file-picker or real inference E2E performed; filesystem core and browser fixture editor tested separately. CI cross-platform is pending until runner results confirm.

## M1 — 0.2 alpha (2026-12-27)
- Codex CLI 0.162.1 official generated JSON schemas reviewed. Actual supervised Rust Wire isolated temp-home initialize/initialized test PASSED (0.29 s entire test); no account/read, model/list, thread/start, or turn/start against real provider. Mock Rust peer end-to-end wire: initialization, start, delta, declined approval, completed message, new process resume, interrupt all PASSED. At this stage the authenticated turn and provider approval remained unverified; see the subsequent smoke below.
- 14 Rust deterministic tests passed + two explicit ignored tests run separately (isolated official CLI handshake and release synthetic benchmark). Windows native mock PTY PASSED using cursor-position DSR response to ConPTY. Actual Claude Code absent; no credentials or inference; native terminal experimental.
- 5 Vitest + 2 Playwright browser fixture tests passed, format/TypeScript/Vite and Windows native release build succeeded. npm production audit 0 advisories. Windows native window-title launch smoke and performance measurements in PERFORMANCE.md. Native GUI tests pending; see the subsequent backend smoke.
- M0 CI https://github.com/JaviCeRodriguez/mate/actions/runs/52188322335: macOS ARM, Intel, Ubuntu passed; Windows failed Prettier from CRLF checkout. Explicit LF .gitattributes added; M1 matrix pending.

## Authorized live Codex backend smoke (2026-12-27)

- PASSED: one read-only authenticated turn using the actual Mate Rust backend and installed official Codex CLI, with subscription sign-in and no separate API key. Isolated synthetic workspace; seven streamed delta events; expected sentinel MATE-OK-2026 returned, turn completed and session metadata persisted. No account details or credentials recorded. This is a backend integration smoke, not a native GUI click-through. Live approval, authenticated resume, Claude Code and additional native platform flows remain unverified. No additional inference run was performed.


## Release preparation - 0.2.0-alpha.1

- M1 CI: Windows passed; macOS ARM/Intel and Linux failed compile because command-group kill_on_drop is Windows-only ([run](https://github.com/JaviCeRodriguez/mate/actions/runs/52191007219)). Corrected under platform cfg; Unix retains explicit process-group kill/reap in Wire::drop. Native release matrix rerun required before publication. Manual release pipeline added; no automatic packaging on push/tag.
