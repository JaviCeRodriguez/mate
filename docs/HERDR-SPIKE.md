# herdr-core integration record

Status: Windows x64 opt-in adapter and isolated no-agent smoke passed on 2026-12-29. It is not the default release runtime; macOS/Linux, authenticated Claude, multi-terminal UI and performance gates remain open.

## Candidate distribution

The [official distribution manifest](https://releases.herdr.dev/core/latest.json) returned version `0.1.23`, protocol generation `1`. Mate pins this version; it never uses `latest` at runtime. The official installer script was read, not executed. The Windows archive was downloaded to ignored `src-tauri/target`, its SHA-256 matched the manifest, and the extracted executable reported `hc 0.1.23`. The executable SHA-256 is `8694237ae5e205e4c625aa1dbb8d3eb232f4d14e8b718ef7015f276c53d0a50a`, also pinned in the Rust opt-in path. No global install, PATH modification, provider login or inference occurred. The archive includes `LICENSE` and `THIRD-PARTY-NOTICES`; redistribution review remains open. Test `HC_SESSION` and XDG state/config live under ignored directories and do not use the user's default Herdr session. Same-account processes remain in the trust boundary.

| Target | 0.1.23 archive SHA-256 from official manifest |
| --- | --- |
| Windows x86_64 | `453e31fdb4827b087ae0e8e596e73882fe66be0d6c9e9d27afe4a90f8b31d723` |
| macOS aarch64 | `42627cb9328d181b80aaa82f64e4f404fd7df12f9f8c723269d7208d5ea76d09` |
| macOS x86_64 | `e0fb56a1ed6209bfff082ad78344e2b5847fbe3122db55df355d5bbb4c2a8e33` |
| Linux x86_64 | `c2779a183d8dae5183e08a3492b7fcb24e95d5da26386428365a884a9c02066d` |

Only the Windows archive hash has been checked against downloaded bytes. The manifest also lists Linux aarch64; Mate's current Linux release target is x86_64. Herdr core is [Apache-2.0](https://github.com/herdrdev/herdr-core/blob/master/LICENSE); third-party notices and any redistribution obligations still need a formal review before bundling. Checksums come from the same HTTPS release service and are not independent signatures. The adapter checks the live pinned binary's hello, not GitHub `master` schema.

## Protocol and lifecycle risks

- `hc connect` starts with line-delimited JSON-RPC 2.0. The adapter checks hello generation 1, version 0.1.23, required methods and framed support. Framed streams use a nine-byte header and a 16 MiB maximum payload. The Rust decoder rejects an oversized length before buffering the payload. Windows isolated tests passed live run, attach, terminal output, input, resize, explicit kill, detach and reattach. A second bounded `hc connect` stream now subscribes before launch, uses its initial snapshot, handles event frames arriving ahead of RPC replies, and resubscribes for a fresh snapshot after event-stream loss. Unit tests apply `missed` snapshots and discard stale sequence numbers. Core crash, window-level recovery, actual `missed` injection and cross-machine reconnect remain unverified.
- The [security model](https://herdr.dev/security/) says `hc` is neither sandbox nor permission broker. Local socket/pipe access grants OS-user capabilities. Mate must maintain provider approvals and scoped file commands; `hc` status must not set permission.
- Official 0.1.23 notes describe kept terminals resuming a program after reboot when the program reports a resume instruction via OSC 7577. Mate must disable or avoid any automatic re-execution for its provider sessions until that behavior can be tested and placed behind explicit user intent. Reattachment to an actually running terminal is separate from provider resume after OS restart.
- An opt-in terminal persists after Mate window close or component unmount and is reattached only after explicit user action in the same canonical workspace and CLI. Explicit Stop kills it. A deterministic label/name permits reconciliation if the run reply is lost; Mate does not blindly kill by name because another window may own the process. A failed attach to a reused terminal leaves that terminal available for explicit retry. Mate's current UI supports one active terminal per workspace/window; crash recovery, stale mapping, process descendants, retained output policy and multi-terminal/session coordination still need validation. Measure the resident core even after the UI closes.
- The [mobile client](https://herdr.dev/mobile/) uses SSH to view terminal streams. It does not establish interoperability with Mate's structured Codex conversation.

To repeat the Windows smoke, place the official archive/executable in ignored `src-tauri/target` and run `scripts/spike-herdr.ps1 -Archive <zip> -Executable <exe>`. Set `MATE_HC_BINARY` and `MATE_HC_SHA256` to the verified executable to run the four ignored `herdr::tests::isolated_` tests. The Mate desktop uses the same two environment variables for explicit opt-in; prelaunch hash/hello failure falls back visibly to native PTY. The adapter never installs or updates `hc`.

Next gate: fault-injected event loss and window recovery, cancellation at each launch boundary, private-memory/RSS/CPU/input comparisons with Mate native PTY and one/several terminals, native GUI Claude flow with consent, then macOS ARM/Intel and Linux archive/license/protocol tests. A separate event `hc connect` process must be included in the comparison. After passing, choose the better verified terminal runtime as default and remove equivalent duplicate lifetime code. Codex app-server remains a separate structured adapter.
