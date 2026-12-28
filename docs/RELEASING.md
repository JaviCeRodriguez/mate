# Installation and release process

Mate is MIT-licensed and does not bundle commercial coding agents. Download the matching installer from [GitHub releases](https://github.com/JaviCeRodriguez/mate/releases) when one is available. Releases are alpha until their acceptance gates are met.

## Install from a published prerelease

- Windows 10/11 x64: use the NSIS setup executable; the per-user installation needs WebView2 (normally preinstalled).
- macOS: choose arm64 for Apple Silicon and x64 for Intel. Open the DMG and drag Mate to Applications. Native GitHub builds use a macOS 12 deployment target; that minimum is not a tested compatibility guarantee.
- Linux x64: use the AppImage on a compatible distribution (`chmod +x` before running), or the `.deb` on a Debian-based distribution. The packages use an Ubuntu 22.04 build baseline; older glibc and WebKitGTK environments may not work. A native GUI install has not yet been validated on each distribution.
- Verify the corresponding SHA256 from SHA256SUMS.txt with Get-FileHash -Algorithm SHA256 on Windows or shasum -a 256 on macOS. Checksums do not replace code signing. Early Windows installers are unsigned, macOS apps ad-hoc signed but not notarized. SmartScreen/Gatekeeper or organizational policy may refuse them; do not defeat security protections. If blocked, wait for a signed release or build from reviewed source.

Install and sign into the [official Codex CLI](https://developers.openai.com/codex/cli/) separately using codex login. Mate detects installed executables in PATH and conventional non-Windows locations (/opt/homebrew/bin, /usr/local/bin, ~/.local/bin and ~/.npm-global/bin). GUI applications launched from Finder may not inherit shell-managed installations (e.g. nvm); install through a supported conventional location or launch Mate from a shell with the intended CLI on PATH. Never place an executable in an untrusted workspace or modify auth files. Claude Code remains experimental; review provider integration conditions first.

## Manual maintainer procedure

Packaging is a distinct, demand-only GitHub Actions workflow, never triggered by commits, pull requests or tags. Desktop CI is also manual, so source pushes do not consume native runner minutes. A maintainer explicitly requesting a new package should:

Before committing or pushing, run `npm run preflight:local` on the development machine. It checks the version, release asset gate, frontend and Rust tests, browser UI, website, production dependency audit and the native package for that machine's OS. The command stops at the first failure. Linux packages can also be checked in a local Linux environment; macOS DMGs still require a Mac. GitHub desktop CI runs only on manual dispatch, and the manual release workflow remains the final native matrix and publication gate. A Windows-only machine cannot guarantee a macOS package before that native run.

1. Verify HEAD and clean tree, set a new unique semantic alpha version in package.json, package-lock.json, Cargo.toml, Cargo.lock, tauri.conf.json, rendered status and release notes. macOS CFBundleVersion is a separate numeric build identifier. Run the version consistency script.
2. Review source, dependencies, CI, signing limitations, packaging and release notes; merge to main. Create and push an immutable v-prefixed tag pointing at that exact main commit. Do not retag a published or attempted release; new source means a new version.
3. On the exact tagged commit (or matching main HEAD), explicitly dispatch Desktop prerelease (manual only) in Actions with the tag input. For example: gh workflow run release.yml --ref main -f tag=v0.2.0-alpha.4. Workflow validates tag equals checkout HEAD; all package jobs use that SHA.
4. Native Windows x64, macOS arm64, macOS Intel x64 and Linux x64 jobs run formatting, frontend tests/build, locked Rust tests, production dependency audit with a moderate-severity failure threshold, and selected native packaging. Lower-severity findings are reported but do not block an alpha. Windows CI silently installs into a disposable runner folder, verifies native PE architecture, launches briefly; macOS CI verifies disk image, mounts read-only, checks Mach-O and ad-hoc signature; Linux CI checks AppImage architecture and Debian package metadata. No paid provider turn. These are not full usability tests.
5. Only after every build succeeds, a single least-privilege publish job checks the exact five packages, computes SHA256SUMS.txt and creates a draft prerelease. It validates the uploaded asset names and sizes before making the complete release public. If any upload/publish step fails, inspect the existing draft manually; never publish a partial set or overwrite existing assets.
6. Verify public GitHub release URL, artifact hashes, exact commit and runner results. Signed/notarized production distribution and secure auto-update require separately authorized signing identities and further testing.

References: [Tauri distribution](https://v2.tauri.app/distribute/), [Windows installer](https://v2.tauri.app/distribute/windows-installer/), [macOS signing](https://v2.tauri.app/distribute/sign/macos/), [manual GitHub workflows](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow).
