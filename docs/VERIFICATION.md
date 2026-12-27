# Verification log

2026-12-27: Windows x64, Node 24.13.1, Rust 1.99.1 and MSVC Build Tools. Native Cargo tests: 4 passing (scope traversal, CRUD and conflict protection, no directory delete, fixed CLI arguments). Frontend Vitest: 3 passing. Windows Codex CLI 0.162.1 found; no inference or account credentials used. Client authentication and real provider turn are not verified. Claude Code absent on this test machine. macOS Intel / ARM and Linux rely on CI runners; no cross-platform certification or performance measurements yet.

Browser Playwright smoke tests: 2 passing (fixture file create/edit/save/reopen/delete; agent unavailable in browser and screenshot). Production npm audit: 0 known vulnerabilities. Preview is a fixture and not an authenticated native provider turn.

Windows Tauri optimized release compilation succeeded (no bundle/signing). After lazy-loading CodeMirror, Vite output initial JS 251.79 kB / gzip 77.99 kB, editor JS 528.26 kB / gzip 184.97 kB fetched only upon first file open. These are production output sizes, not real startup/RSS or keystroke results. Browser tests repeated and passed after code splitting.

Native Windows smoke: release mate.exe 9.16 MiB (unsigned binary, no installer), process alive after four seconds with main window title Mate - Workspace; closed only this smoke process. Core process working set sampled 35.59 MiB; excludes WebView children and is not an idle total-RSS benchmark. No GUI-native file-picker or real inference E2E performed; filesystem core and browser fixture editor tested separately. CI cross-platform is pending until runner results confirm.
