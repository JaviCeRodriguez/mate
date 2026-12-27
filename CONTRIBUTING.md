# Contributing to Mate

Create an issue describing the problem and expected behavior. Keep PRs scoped; include tests, screenshots for UI and measurements for performance claims. Use conventional commits. Work in branches, verify CI, avoid private paths/secrets in fixtures, and update roadmap, architecture, and ADR when changing a decision.

Native filesystem and process changes need explicit threat analysis, path-boundary and cancellation tests. Never disable provider approval or authentication protections.

`npm ci && npm test && npm run build`; `cargo fmt --manifest-path src-tauri/Cargo.toml -- --check`; native tests as documented. Document unverified platforms and don't mark a feature complete without evidence.

All contributions are MIT-licensed; only submit code you have the right to share.
