# ADR-012 — Local installer QA and manual macOS gating

Status: accepted, 2026-12-28.

## Decision

Keep desktop CI and prerelease workflows manual. Add a `macos_arch` choice to manual CI so a maintainer can run one macOS architecture or both; prerelease publication continues to require both. No `push` or `pull_request` event launches macOS jobs, and `MATE_DESKTOP_CI_AUTORUN` does not enable a workflow.

On Windows, build the NSIS installer locally and test it inside a disposable Windows Sandbox. Only the NSIS output and QA script directory cross into the Sandbox as read-only folders. The test installs into a fixed Sandbox-only path, launches Mate without provider actions, then uninstalls. It reports its outcome inside the Sandbox window. The host launcher cannot infer the in-guest PASS/FAIL result, so a reviewer must read it.

For Linux, Docker uses an Ubuntu 24.04 image. The checkout is mounted read-only; only the build input files are copied to an ephemeral container workspace, while `node_modules`, Cargo target/registry and npm cache use named Docker volumes. The test builds and installs a `.deb`, checks dynamic libraries, launches under Xvfb for six seconds, and removes the package. No host credentials are mounted. Network access is needed for first-time image and dependency downloads; this does not run provider inference.

The manual macOS release job mounts each DMG, verifies the ad-hoc signature and Mach-O architecture, copies the app to a temporary directory, launches its internal binary for six seconds, then terminates it and detaches the image. The repository skill records static versus native evidence separately and learns diagnosed, corrected failures in its known-issues file.

## Consequences

Local Windows and Linux checks cost no GitHub runner minutes. They depend on Windows Sandbox and Docker Desktop being available, and the macOS smoke test still needs a real macOS runner. These smoke tests establish package launch behavior, not full GUI usability, notarization, or provider compatibility.
