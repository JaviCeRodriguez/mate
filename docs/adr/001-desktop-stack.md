# ADR 001 – Tauri and a lightweight editor
Status: Accepted (prototype)
Date: 2026-12-27

Alternatives: Electron bundles Chromium and Node, offers strong tooling and mature cross-platform rendering but increases distribution size and process memory. A fully native UI would increase cross-platform maintenance and editor integration effort. Tauri 2 uses native webviews and Rust, React/Vite/TS handles familiar UI development and CodeMirror 6 is modular rather than a full VS Code-derived Monaco bundle. Prefer lazy tree and single editor instance. Native webview differences and Rust build prerequisites require real platform CI; benchmark before claiming lower RSS.
