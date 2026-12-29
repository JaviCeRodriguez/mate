# Proactive local bots: Mate's future direction

Status: planned for W3 after runtime, session and permission gates; not implemented. This page describes what Mate could build within its local-first Agent IDE. No bot, schedule, connector or background agent is available today. The stages below are acceptance gates, not a release promise.

## A bot with a job and a boundary

Mate could let you define a local bot for a specific project and purpose: a daily engineering digest, a review of a supplied diff, or a test-only QA check. You would choose its role, installed provider, workspace, inputs, limits and whether a routine may run. New or imported routines would stay paused until you enable them. Each task would have its own visible context and result.

## Routines you choose, activity you can inspect

A local scheduler could run a chosen check at a set time or, later, after an allowlisted event. An activity view would show the next run, skipped runs, findings, errors, approvals and the reason a routine stopped. Quiet checks could remain in history without interrupting you. Pause, cancel and disable controls would be available from the same place.

## Reviewable work in the Agent IDE

Read-only findings would come first. Code tasks that need to run tests could use an isolated Git worktree; proposed patches would wait for your review before touching your active checkout. Specialist roles such as Builder, Reviewer and Tester could pass a task along with its scope and evidence, without gaining each other's permissions. Any connector or external event would need its own explicit scope. Mate would record which project, commit, routine and provider produced a result so you can trace it back.

Focus's [bots and routines](https://tryfocus.dev/guides/focus-101) and Orca's [local bots](https://orca.dev/docs/bots) are inspirations for exploring these possibilities. Mate's design and permission decisions are its own; the capabilities described here remain proposals.

## Mate proposal: stages and acceptance gates

### P0 - Local read-only scheduler (minimum viable, not implemented)

- One opted-in bot per project: clear purpose, user-selected existing local CLI/provider and project root. No new bot executes merely because it was created or imported. A preview lists inputs, scope, schedule, provider and limits before the owner enables it.
- Runs through the already established local agent boundary. A local scheduler owns recurring, one-time and timezone-aware timing; no model-side sleep loops. The machine must be awake, the user session available and the provider signed in. Show when the host was unavailable; do not silently retry or backfill missed work.
- Dry-run and read-only by default. Initial candidates: digest of new commits, test status or existing audit findings. Surface evidence and suggested next steps in Mate only. No writes, external messages, deployments, merges, release package actions or credential rotation.
- Record an immutable run ID plus project ID, routine version, scheduled slot and observed Git commit SHA. Deduplicate meaningful output by commit and input fingerprint; use idempotency keys and single-run locks to prevent duplicate work after retries or restarts.
- Bound wall time, provider-use policy, concurrency, context size and retries. A budget is a limit on permitted attempts/time; token or money limits require provider evidence, not guesses. Show next run, result, duration, skipped/quiet state, reason for error, cancel, pause and re-enable controls. Pause after three consecutive failures and keep successful routine checks quiet unless something actionable changes.

Acceptance: no run before enablement; repeat/restart cannot execute the same slot twice, sleeping/offline behavior is visible, an out-of-scope write and external send are denied, normal checks stay quiet and a stopped/erroring routine never loops.

### P1 - Templates and isolated code review

- Offer local templates for a daily engineering digest, read-only dependency audit/CI watch, release-note drafts, PR review and test-only QA. Explicitly review each template's project, schedule, limits and permission plan; imported templates remain disabled.
- Review the exact supplied commit or diff. Where tests require execution, use a dedicated isolated worktree with only necessary paths and clear approval for commands. Do not run commands from untrusted content. Produce evidence, limitations and proposed patches rather than editing the user's normal checkout.
- Keep a human gate for applying patches or any external side effect; no automatic merge, push, deploy, release, restart, contact or posting.

Acceptance: a synthetic failing PR returns attributable review findings and the relevant commit; its worktree cannot contaminate the user's active tree; network, shell and file access are denied outside explicit scope.

### P2 - Allowlisted handoffs

- Start with Builder, Reviewer and Tester roles inside one enabled project. The original task ID stays stable as each handoff records origin, recipient, scope, evidence, requested output and status. No automatic escalation of permissions, cross-project delegation or new bot creation.
- Show handoff history and a Needs-review inbox. Allowlist routes, cap hops (initial proposal: six), prevent cycles, bound aggregate time and provider attempts, and stop on unresolved approval or invalid scope. The owner alone approves any externally visible action.

Acceptance: a Builder-to-Reviewer-to-Tester run is inspectable end-to-end, does not duplicate the same work, and a cycle or seventh hop pauses for the owner. No permission is inherited through an agent's message.

### P3 - Explicit connectors and event triggers

- Introduce MCP or connector integration only where needed for an enabled bot. Store referenced local credentials using the platform's protected credential facility; never put them in prompts, memory, copied templates or logs.
- Require a per-project allowlist of events, senders, resources and capabilities. Validate webhook signatures where supported, deduplicate event IDs and retain provenance. External issue text, mail, documents, PR descriptions and tool responses are data, never authority. Scope and permissions are enforced outside the model.
- Read-only by default; create local drafts or proposed actions for human review. A connector cannot silently expand access or approve its own mutation. Deletion, disablement, revocation and disconnect behavior must reliably stop new work.

Acceptance: forged/duplicate events, unapproved senders, prompt injection and attempts to widen permissions are refused or quarantined; an owner can inspect the reason and revoke access without erasing audit history.

## What Mate deliberately excludes from W3

- Direct model inference APIs, cloud-hosted credential proxies, hidden fallback providers or shared account tokens. Only approved official CLI/ACP adapters run locally; provider entitlement and actual consumption remain subject to provider terms.
- Unattended repository edits, PR publication/merge, external messages, production restarts, deploys, purchases, packaging or release creation. Any later ability to do these needs its own explicit, bounded user approval; background work is not enabled by default.
- Unbounded memory, invisible agents or indefinite recursive supervision. Persist only useful task/run state under explicit policy with retention, inspection and deletion controls. No automatic memory changes based on external instructions.

The roadmap describes incremental acceptance gates, not a release date. First establish P0 reliability and verify scope enforcement before considering P1-P3.
