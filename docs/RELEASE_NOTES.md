## Mate desktop alpha - 0.2.0-alpha.4

**Early public evaluation build, not production-ready.** Independently developed in Argentina, MIT-licensed. Use a disposable project first.

### Installers

- Windows x64 (Windows 10/11, WebView2 runtime): NSIS per-user setup executable. **Unsigned**; Windows SmartScreen may warn or block installation.
- macOS Apple Silicon (arm64) and Intel (x64): separate DMG disk images. **Ad-hoc signed, not notarized by Apple**; Gatekeeper may block the downloaded application. No Developer ID signature. If your security policy blocks it, wait for a properly signed release or build from reviewed source.
- Linux x64: AppImage for distributions compatible with the Ubuntu 22.04 glibc baseline, and a `.deb` for Debian-based distributions. The packages are unsigned; Linux GUI behavior still needs real-user validation. No auto-update or bundled proprietary CLI.

Verify the downloaded file against SHA256SUMS.txt. Checksums detect corruption, but do not substitute for platform signing or prove publisher identity. See [installation and release process](https://github.com/JaviCeRodriguez/mate/blob/main/docs/RELEASING.md).

The production dependency audit reports two low-severity KaTeX advisories through Mermaid; no moderate, high or critical advisory was reported during release preparation.

### What's here

- Sessions on the left, file and session tabs in the center, and a configurable Explorer on the right. File edits autosave after five seconds; Markdown and HTML have isolated previews. The Explorer supports inline rename, drag-to-folder move and contextual actions.
- Settings now holds theme, color palette import/export and panel layout controls. Agent Markdown and Mermaid diagrams render inside the session. The website shows current light and dark captures of this UI.
- Native project folder picker, scoped file explorer, text editor, manual create/edit/save/delete with explicit confirmation.
- Official installed Codex CLI app-server, streamed chat, scoped read-only default, manual permissions/decline/cancel, session metadata, resumable threads.
- An authorized, small real Codex backend turn passed using ChatGPT subscription sign-in with no separate API key (Windows, fictional workspace, expected response and streaming). No additional inference during packaging.
- Experimental Claude Code terminal using the unmodified locally installed CLI; actual Claude sign-in/agent turn not validated. Official provider install and login are separate; usage follows your existing provider subscription and terms.
- Native GitHub runners build and test each package. Windows CI verifies installation and launch; Mac CI verifies DMG mount, native architecture and ad-hoc signature; Linux CI verifies package metadata and ELF architecture. These checks do not exercise full GUI use. Live GUI approval, authenticated resume, full cross-platform native GUI use and provider compatibility remain outstanding.

This prerelease is produced only on maintainer demand. No automatic package releases. See the [roadmap](https://github.com/JaviCeRodriguez/mate/blob/main/ROADMAP.md), [security](https://github.com/JaviCeRodriguez/mate/blob/main/SECURITY.md) and [verification log](https://github.com/JaviCeRodriguez/mate/blob/main/docs/VERIFICATION.md).
