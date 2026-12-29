# ADR-012: Replaceable terminal runtime, independent Mate client

Status: accepted migration direction; production default depends on verification gates. 2026-12-29.

## Context

Mate already has its own Tauri 2/Rust and React/TypeScript UI, scoped workspace commands, Codex app-server conversation and approval path, and an interactive Claude PTY. The product needs sessions that remain visible and recover after closing a window. `herdr-core` (`hc`) offers persistent terminal processes, JSON-RPC 2.0 over a local socket/named pipe or `hc connect` stdio, terminal attach streams, and event subscriptions. Its protocol is generation 1, version 0.x preview. Herdr's GPUI app and trusted JS mods do not provide Mate's DOM editor and session UI.

## Decision

```mermaid
flowchart LR
  accTitle: Mate runtime migration boundary
  accDescr: Mate's React client talks to Rust; Rust retains workspace and Codex structured protocol. A replaceable terminal interface may use the current PTY or a gated herdr-core adapter.
  UI[Mate React client] --> IPC[Typed Tauri commands]
  IPC --> FILES[Scoped workspace files]
  IPC --> SESS[Mate session metadata]
  IPC --> CODEX[Codex app-server and approvals]
  IPC --> TERM[Terminal runtime interface]
  TERM --> PTY[Current native PTY]
  TERM -. gated opt-in .-> HC[herdr-core local IPC]
```

Keep Mate's own application and frontend. Put terminal lifetime, execution and coordination behind a Rust runtime interface. **The target is for verified `hc` to become Mate's primary/default terminal runtime**, replacing duplicated native process lifetime code where behavior is equivalent. This is an evidence-gated choice: a different runtime may win a required path if the same compatibility, security, lifecycle and performance tests show a better result; record that change in this ADR. The current native PTY remains the default only during migration and then as a fallback for unsupported or failed prelaunch checks. A failed prelaunch capability check is shown to the user. Once a terminal has started, no automatic replay or migration of input is allowed. Codex app-server remains Mate's structured chat, history, streaming and approval channel. `hc` terminal status cannot authorize actions. Do not use OSC 7501 as universal agent detection.

The opt-in adapter currently derives a label from the canonical workspace, checks a matching live terminal and reattaches it after an explicit user action. Mate still needs durable per-session mapping and reconciliation for multiple terminals. Only `hc` owns a running `hc` terminal. Closing the Mate window detaches it; the Stop control explicitly kills it. Following an OS restart, no process is presumed alive: Mate must check the runtime and offer provider resume where supported, without silently rerunning a turn. The current adapter sets `keep:false` to avoid core-initiated program recovery.

## Boundary and gates

1. **Inventory (complete in part):** record current process/file ownership and protocol envelope tests. The native PTY and app-server remain active paths. Comparative UX and performance baseline remains open.
2. **Isolated adapter (Windows in progress):** pin an official `hc` release and SHA-256 for each tested OS/architecture, record Apache-2.0 NOTICE obligations and dependency provenance. Check `hello` generation, version and feature negotiation against the pinned OpenRPC schema. Windows no-agent tests passed live framed attach, input, resize, detach, reattach, kill and event ordering/reconnect. Unit tests cover a missed snapshot. Core crash, end-to-end recovery, mock faults and other-platform live binaries remain open. Never shell-interpolate commands or use `hc update` automatically. Use a selected canonical root and explicit executable path. Review local named pipe/socket permissions and state retention.
3. **Opt-in terminal switch:** launch one disposable non-agent terminal behind a local flag; compare native fallback. No authenticated provider or paid inference in automated tests. Confirm detach/re-attach, close vs kill, crash, core unavailable, unsupported version and multiple terminals on Windows x64, macOS arm64/x86_64 and Linux.
4. **Performance and security gate:** five cold launches, private memory and aggregate RSS by process tree, CPU idle/active, input p95 and cancellation latency with one and several terminals. Baseline without authenticated agents. Accept only if no material regression against documented budgets or explain/revise the choice. Review `hc` state/screens, access controls, updates and telemetry configuration. `hc` is not a sandbox or approval broker.
5. **Default migration:** move Claude terminal and compatible general terminal execution to verified `hc` by default, keep Codex structured app-server as a complementary adapter, and remove duplicated native process code only after equivalence tests pass. Require explicit provider auth/permission documentation and mock cancellation tests for each new adapter. Roll back to native PTY on prelaunch failure; never reexecute unknown work after a runtime failure. If a critical requirement cannot be met, document the failing test and keep that path separate.

## Consequences

Runtime state and process ownership move out of React. Herdr-core becomes the intended terminal substrate without changing Mate's editor, explorer, themes, tab model or diagrams. The extra local daemon and its retained terminal output increase memory and data-at-rest exposure; these need measurement and clear retention controls. Herdr mobile is a possible terminal interoperability test over SSH/VPN, not a Mate structured-chat client. A Mate companion remains a separate future product decision.

Sources: [core](https://herdr.dev/core/), [protocol](https://github.com/herdrdev/herdr-core/blob/master/schema/README.md), [OpenRPC schema](https://github.com/herdrdev/herdr-core/blob/master/schema/hc.openrpc.json), [security](https://herdr.dev/security/), [mobile](https://herdr.dev/mobile/).
