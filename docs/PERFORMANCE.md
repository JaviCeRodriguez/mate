# Performance targets (not measured yet)

Measure release builds with typical laptop configurations on Windows, macOS arm64/x86_64 and Linux. Record version, hardware, OS, workspace size and process RSS separately (core, native webview, provider process), five cold starts and at least 30 interactions. Targets: median cold start < 1.5 s; idle app total RSS < 150 MiB without providers; p95 editor input latency < 16 ms; first level list < 200 ms for 1,000 entries; 2 MiB file open < 500 ms; 10,000-entry tree remains lazy and responsive. Do not claim perf gains until repeatable baseline exists. Include p95 and variance, not only minimum.

Use performance.mark and browser devtools for input/IPC; OS process list for RSS. Record provider startup and inference separately, as they are vendor/network-dependent.
