# Mate 🧉

**An independent, local-first coding workspace made in Argentina.**

Mate is a fast, open-source desktop IDE for developers who want agent sessions and manual editing in the same window. It is inspired by agent workspaces such as Orca and T3 Code, but is independently implemented, designed and branded.

> Early foundation (0.1.0-alpha). Not a production IDE yet. See the [roadmap](ROADMAP.md), [architecture](docs/ARCHITECTURE.md), and [security model](SECURITY.md).

## What works / what is next

- Native desktop shell built on Tauri 2, Rust, React, TypeScript and Vite.
- Open a workspace, browse folders, edit, create, save and delete text files through scoped native commands.
- Agent panel with installed CLI detection and a local read-only Codex run adapter.
- Claude Code and Codex official CLI login are owned by the user; Mate never extracts credentials. Interactive Claude Code launch is planned pending integration review. No claims of completed authentication or inference validation.
- Windows, macOS and Linux are first-class **targets**, tested by a CI matrix. See current CI results before treating a target as verified.

## Develop

Install Node.js 22+ and Rust stable. Follow [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for each OS (WebView2 + MSVC on Windows; Xcode Command Line Tools on macOS; WebKitGTK and native libraries on Linux).

```sh
npm ci
npm run dev         # UI-only sample workspace, no host filesystem
npm run tauri dev   # native application, real workspace
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
```

To install a provider CLI, follow its official installation instructions. Run its own sign-in in your terminal (e.g. `codex login` or official `claude auth login`). Mate does not redistribute proprietary binaries or implement third-party Claude OAuth. Commercial terms and usage limits remain the user's responsibility. Subscription eligibility and billing are provider-dependent. See [provider policy](docs/PROVIDERS.md).

## Argentina 🇦🇷

Mate nace en Argentina: un espacio liviano para programar con tus agentes y editar archivos a mano. Código abierto, sin servidores propios ni telemetría por defecto. ¡Sumate!

## License

[MIT](LICENSE). See [contribution guide](CONTRIBUTING.md). No affiliation with OpenAI, Anthropic, Orca, or T3 Code.

## Preview

![Mate UI preview using a sample workspace](screenshots/mate-workspace.png)

Browser fixture E2E: npm run test:e2e (after build; local Chrome or CI Chromium). Refer to docs/VERIFICATION.md for evidence and gaps.
