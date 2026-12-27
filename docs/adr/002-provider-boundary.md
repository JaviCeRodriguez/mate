# ADR 002 – Provider adapters
Status: Accepted (prototype)
Date: 2026-12-27

Keep vendor credentials in vendor-native tools. Use fixed argument arrays and no shell interpolation. Codex read-only exec baseline; a full app-server adapter will support JSON-RPC threads and approvals. Claude Code integration remains gated on official policy and tested interactive PTY; third-party Claude login/token proxy is prohibited. Custom endpoints are future explicit adapters. No API credentials in repositories, prompts, logs or analytics. See PROVIDERS.md.

Reference implementation comparison: [RESEARCH](../RESEARCH.md). No direct REST inference integration in Mate's initial roadmap.

Superseded for M1 implementation by ADR-004 (app-server stdio + interactive Claude PTY). CLI-only boundary remains accepted.
