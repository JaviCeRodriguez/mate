# Mate 🧉

**An independent, local-first Agent IDE made in Argentina.**

An open-source Agent IDE for developing with coding agents, managing sessions and manually editing workspace files in one desktop window. Mate is not yet a full traditional IDE. Inspired by Orca and T3 Code, independently implemented and branded.

Mate keeps its own Tauri/React interface and scoped editor. [herdr-core](https://herdr.dev/core/) is the planned primary terminal runtime after the [ADR-012 verification gates](docs/adr/012-replaceable-terminal-runtime.md). It is not enabled for sessions yet; the native PTY and structured Codex app-server remain the running paths during migration. The [dependency-gated roadmap](ROADMAP.md) covers Git history, local Excalidraw diagrams, usage, voluntary bots and a later secure mobile companion.

> **0.2 alpha** – Windows release compilation verified. M1 authenticated read-only Codex backend smoke passed; full native GUI and Claude integration tests remain pending. macOS ARM/Intel and Linux passed M0 CI; new M1 CI must pass before cross-platform verification. See [roadmap](ROADMAP.md), [architecture](docs/ARCHITECTURE.md) and [verification](docs/VERIFICATION.md).

[Website](https://mate-ide.vercel.app/) · [Documentation](https://mate-ide.vercel.app/docs/) · [GitHub Pages mirror](https://javicerodriguez.github.io/mate/)

![Mate UI preview using a sample workspace](screenshots/mate-workspace-light.png)

The main branch shares the [Mate design system](design-system/README.md) between IDE and website, including original icon and local system/light/dark themes. The refreshed preview represents unreleased main-branch UI, not the already-tagged prerelease. [Mate's proactive bots plan](docs/PROACTIVE-BOTS-RESEARCH.md) describes possible future local routines and reviewable work; M4 is not implemented.

## Features in this foundation

- Tauri 2, Rust, React/TypeScript, Vite, lazy CodeMirror and xterm. Native system webview, no required cloud server or telemetry in Mate.
- Native folder selection and scoped text file browse/create/edit/save/delete. Explicit deletion confirmation; no recursive deletion.
- Codex: official installed CLI app-server via stdio JSON-RPC, resumable threads per workspace, streamed agent messages, explicit model discovery, per-request approval and interrupt; defaults read-only with explicit workspace-write choice. No direct inference API calls or credential handling by Mate.
- Claude Code: official, unmodified installed CLI via interactive native PTY (experimental). CLI handles sign-in, commands and approval prompts; Mate does not persist terminal content or offer custom account login.
- Local workspace thread registry stores IDs, titles and paths, not conversation transcripts. Recent history hydrates from the CLI when sending the next turn. Provider may transmit prompts/context externally and persist its own session.
- Mock/replay and passive isolated handshake tested; one authorized authenticated Codex read-only backend turn passed using the official CLI subscription login, without a separate API key. Live GUI approvals, authenticated resume, Claude and additional platforms remain to be verified.

## Desktop downloads

[GitHub prereleases](https://github.com/JaviCeRodriguez/mate/releases) contain installers when explicitly published by the maintainer. Windows x64 NSIS and separate macOS Apple Silicon / Intel DMGs are planned for this first alpha. Early packages are unsigned on Windows and ad-hoc signed but unnotarized on macOS; platform security may block them. See [installation and manual release process](docs/RELEASING.md). Linux is source-only for now.

## Develop

Install Node.js 22+ and Rust stable. Follow [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for your OS (WebView2 + MSVC on Windows; Xcode Command Line Tools on macOS; WebKitGTK and native libraries on Linux).

```sh
npm ci
npm run dev         # sample workspace UI; no real files/agents
npm run tauri dev   # native app
npm run format:check
npm test
npm run build
npm run test:e2e    # Chrome locally, installed Chromium in CI
cargo test --manifest-path src-tauri/Cargo.toml
cargo test --manifest-path src-tauri/Cargo.toml provider::tests::passive_cli_handshake -- --ignored
```

Use official vendor installation and login (e.g. `codex login` / `claude auth login`). Mate does not redistribute proprietary binaries, accept their terms on your behalf or collect Claude OAuth tokens. Usage is directly billed/limited under your provider agreement. Before using Claude Code, review the provider's applicable terms and product-integration conditions in [provider policy](docs/PROVIDERS.md). Clicking Send or Launch CLI explicitly starts the provider; no paid inference is triggered by startup or tests. Keyboard: Ctrl/⌘+Enter sends, Ctrl/⌘+S saves editor file.

## Argentina 🇦🇷

Mate nace en Argentina: un espacio liviano para programar con tus agentes y editar archivos a mano. Código abierto, sin servidores propios ni telemetría por defecto. ¡Sumate!

## Checks without publishing

Run npm run check:desktop on the current OS for formatting, frontend tests/build, and locked Rust tests. npm run check:desktop:full additionally runs the fixture E2E and native build without packaging (install Chromium first). npm run check:web builds and tests only the website. GitHub desktop CI triggers only for desktop-relevant files or manual dispatch; docs and web-only changes do not use desktop runners. Set repository variable MATE_DESKTOP_CI_AUTORUN=false to pause automatic desktop jobs; manual CI remains available. The prerelease workflow is manual-only.

## License

[MIT](LICENSE). [Contribution guide](CONTRIBUTING.md) and [Security](SECURITY.md). No affiliation with OpenAI, Anthropic, Orca, or T3 Code.
