# Performance targets (not measured yet)

Measure release builds with typical laptop configurations on Windows, macOS arm64/x86_64 and Linux. Record version, hardware, OS, workspace size and process RSS separately (core, native webview, provider process), five cold starts and at least 30 interactions. Targets: median cold start < 1.5 s; idle app total RSS < 150 MiB without providers; p95 editor input latency < 16 ms; first level list < 200 ms for 1,000 entries; 2 MiB file open < 500 ms; 10,000-entry tree remains lazy and responsive. Do not claim perf gains until repeatable baseline exists. Include p95 and variance, not only minimum.

For ADR-012 runtime comparisons, record both private memory per process and aggregate RSS for the complete Mate/WebView/runtime tree; identify shared pages and process ownership to avoid double counting. Compare native PTY to pinned `hc` with one and several idle/active disposable terminals, no authenticated agents. Record CPU idle and during output, terminal input p95, launch-to-ready, cancellation latency, detach/re-attach and crash recovery. A terminal surviving Mate window close changes lifetime accounting: include the resident core after UI exit. Repeat on Windows x64, macOS ARM/Intel and Linux before a default switch.

Use performance.mark and browser devtools for input/IPC; OS process list for RSS. Record provider startup and inference separately, as they are vendor/network-dependent.

## Windows x64 baseline — 2026-12-27, 0.2 alpha

Release Rust core synthetic test: 30 cache-warm iterations, 1001 direct files and separate 2 MiB UTF-8 read. Listing median 43.06 ms / p95 46.02 ms; file read median 0.81 ms / p95 1.09 ms. Core-only (excludes IPC/rendering). Repeat:
cargo test --manifest-path src-tauri/Cargo.toml --release workspace::tests::workspace_baseline -- --ignored --nocapture

Five fresh Windows process launches, OS caches not cleared, no provider started. Main-window title median 64.49 ms (range 57.33–349.86 ms); this is title appearance, not first paint. Observed tree working-set median 392.64 MiB (387.05–394.86 MiB) after 2s, 7 processes; summed working set may double-count shared WebView pages; no private memory measurement yet. The <150 MiB total target is NOT met by this measurement. Actual input/render/first-paint target remains unverified. Repeat with scripts/benchmark-windows.ps1 after native release build. Unsigned binary 9.72 MiB. Initial JS gzip 79.80 kB, lazy CodeMirror 184.97 kB, lazy Claude terminal 86.04 kB, Vite output.
Next: profile private/shared memory and WebView process lifetime, editor typing & large directory IPC, cold OS boot; optimize without disabling sandbox, GPU security or other native protections. Re-run per OS. Host configuration anonymized; this is one machine, not comparison or promise.
