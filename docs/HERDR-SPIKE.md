# herdr-core integration record

Status: protocol groundwork only. No `hc` binary installed or launched in this Mate worktree as of 2026-12-29. This document pins the candidate for the next isolated runtime gate; it does not certify a live adapter.

## Candidate distribution

The [official distribution manifest](https://releases.herdr.dev/core/latest.json) returned version `0.1.23`, protocol generation `1`. Pin this version explicitly for the next spike; never use `latest` at runtime. The official installer script was read, not executed. It obtains a target archive, compares its SHA-256 to the manifest, and writes an installed binary under the user's profile. Mate must not run that script or modify the user's PATH. An isolated test should download only the chosen archive to an ignored test directory, verify SHA-256 again, inspect its `THIRD-PARTY-NOTICES`, and run with a unique `HC_SESSION` and disposable state/config. These sessions isolate tests from normal state, not from other processes under the same OS user.

| Target | 0.1.23 archive SHA-256 from official manifest |
| --- | --- |
| Windows x86_64 | `453e31fdb4827b087ae0e8e596e73882fe66be0d6c9e9d27afe4a90f8b31d723` |
| macOS aarch64 | `42627cb9328d181b80aaa82f64e4f404fd7df12f9f8c723269d7208d5ea76d09` |
| macOS x86_64 | `e0fb56a1ed6209bfff082ad78344e2b5847fbe3122db55df355d5bbb4c2a8e33` |
| Linux x86_64 | `c2779a183d8dae5183e08a3492b7fcb24e95d5da26386428365a884a9c02066d` |

Hashes have not been independently verified against downloaded archives. The manifest also lists Linux aarch64; Mate's current Linux release target is x86_64. Herdr core is [Apache-2.0](https://github.com/herdrdev/herdr-core/blob/master/LICENSE); the archive's third-party notices and any redistribution obligations must be checked before bundling. Do not treat GitHub `master` schema as a substitute for the schema emitted by the pinned binary.

## Protocol and lifecycle risks

- `hc connect` starts with line-delimited JSON-RPC 2.0. `hello` reports generation, version, methods, features and framed support. Framed streams use a nine-byte header and a 16 MiB maximum payload; attach needs explicit feature negotiation. Events can be missed and require snapshot reconciliation. The current Rust tests cover only response identity, error/generation fail-closed behavior and frame shape.
- The [security model](https://herdr.dev/security/) says `hc` is neither sandbox nor permission broker. Local socket/pipe access grants OS-user capabilities. Mate must maintain provider approvals and scoped file commands; `hc` status must not set permission.
- Official 0.1.23 notes describe kept terminals resuming a program after reboot when the program reports a resume instruction via OSC 7577. Mate must disable or avoid any automatic re-execution for its provider sessions until that behavior can be tested and placed behind explicit user intent. Reattachment to an actually running terminal is separate from provider resume after OS restart.
- `hc` can keep a program alive when the Mate window exits. Define detach, explicit stop/kill, output retention, stale mapping and cancellation semantics before any production switch. Measure the resident core even after the UI closes.
- The [mobile client](https://herdr.dev/mobile/) uses SSH to view terminal streams. It does not establish interoperability with Mate's structured Codex conversation.

Next gate: isolated pinned binary test with no authenticated agents; mock framing, subscription, cancellation and lifecycle first, then measured one/many terminal runs on each target OS. After passing, make `hc` Mate's default terminal runtime and remove equivalent duplicate lifetime code. Codex app-server remains a separate structured adapter.
