# Installer QA known issues

Read before building or testing. Add a dated entry only after diagnosing and correcting a failure. Keep the exact observed error text when possible; preventive examples below are baseline risks, not claims of failures observed on this branch.

## Entry template

### YYYY-MM-DD — Platform — Short title

- **Error exacto:** `...`
- **Causa raíz:** ...
- **Regla preventiva:** ...

## Baseline preventive cases

### 2026-12-28 — Windows — Stale NSIS installers in bundle directory

- **Fecha:** 2026-12-28
- **Plataforma:** Windows
- **Error exacto:** `Expected exactly one NSIS installer in D:\proyectos\mate\src-tauri\target\release\bundle\nsis; found 2.`
- **Causa raíz:** Tauri kept an older alpha installer beside the newly built installer, so a directory-wide count rejected a valid current build.
- **Regla preventiva:** Select the exact `Mate_<package.json version>_x64-setup.exe` on the host and pass that filename to the Sandbox; do not assume bundle output directories contain only one historical artifact.

### 2026-12-28 — Linux — Conflicting appindicator development packages

- **Fecha:** 2026-12-28
- **Plataforma:** Linux
- **Error exacto:** `libayatana-appindicator3-dev : Conflicts: libappindicator3-dev` (Ubuntu 24.04 Docker image build)
- **Causa raíz:** The two alternative appindicator development packages cannot be installed together on Ubuntu 24.04.
- **Regla preventiva:** Use `libayatana-appindicator3-dev` alone for Mate's Ubuntu 24.04 QA image, matching the existing Linux workflow prerequisite; do not add `libappindicator3-dev` to the same install transaction.

### Windows — Missing WebView2 in a clean Sandbox

- **Fecha:** Baseline, 2026-12-28
- **Plataforma:** Windows
- **Error exacto:** `Microsoft Edge WebView2 Runtime is missing in Windows Sandbox.` (expected diagnostic, not an observed failure)
- **Causa raíz:** A disposable Windows image may not include the runtime required by Tauri's Windows webview.
- **Regla preventiva:** Check the WebView2 Runtime registry key before installing; report absence explicitly and do not count a failed launch as an application regression.

### Linux — Missing WebKitGTK dynamic libraries

- **Fecha:** Baseline, 2026-12-28
- **Plataforma:** Linux
- **Error exacto:** `libwebkit2gtk-4.1.so.0 => not found` (illustrative loader output, not an observed failure)
- **Causa raíz:** The installed `.deb` or host image may lack a required WebKitGTK runtime library.
- **Regla preventiva:** Install the `.deb` with `apt-get install -y ./path.deb`, inspect `ldd` for `not found`, and run a short `xvfb-run` smoke test in Ubuntu 24.04.

### macOS — dyld or ad-hoc signature failure after DMG copy

- **Fecha:** Baseline, 2026-12-28
- **Plataforma:** macOS
- **Error exacto:** `Library not loaded` or `code object is not signed at all` (illustrative output, not an observed failure)
- **Causa raíz:** A DMG can mount successfully while the copied app has unresolved libraries or an invalid ad-hoc signature.
- **Regla preventiva:** Mount the DMG, copy `Mate.app`, run `codesign --verify --deep --strict` on the copy, launch its internal binary for six seconds, inspect dyld output, terminate it, and detach the image.
