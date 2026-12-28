# Proactive local bots: research and proposed roadmap

Status: research only, not implemented. Reviewed 2026-12-27. This document records observations from Focus and Orca public product documentation, followed by proposed requirements for Mate. The source products' behavior is not a claim about Mate. M4 remains future work; no bot, schedule, connector or background agent has been enabled.

## Focus: patterns worth borrowing, not defaults to copy

- **A specific job rather than a general assistant.** A bot is configured with a role, a chosen model, project access and any connected apps (including MCP). It can accept an immediate task or a scheduled routine. Focus recommends clear, verifiable requests and several specialized bots over one overloaded context. See [Focus 101](https://tryfocus.dev/guides/focus-101).
- **Templates reduce setup friction.** The [Focus catalog](https://tryfocus.dev/bots) listed 23 installable bots or teams on the review date. Relevant examples include PR review, daily engineering reporting, release-note preparation, QA walkthroughs, production monitoring and a Builder/Reviewer/Tester team. The catalog is evidence of useful job shapes, not of a permission policy. Mate should not inherit any template's ability to restart, publish, merge or change production.
- **The scheduler belongs to the host, not the model.** Focus documents daily, selected-weekday, one-shot and interval runs in the user's timezone, with limits/end times for group routines. A quiet successful check stays in history without interrupting the user; three consecutive failures pause the routine until addressed. See [Routines](https://tryfocus.dev/guides/routines).
- **Activity is a control surface.** Focus places completed, running and upcoming jobs in one timeline with filters, timing, history and task identifiers; it previews browser-resource collisions and lets users move routine times. See [Activity](https://tryfocus.dev/activity).
- **Handoffs are explicit, attributable and bounded.** Focus shows specialist roles passing work via mentions within one space, preserving the original task thread and visible outcomes. Pending decisions surface in an inbox or activity panel; six consecutive bot messages without the user stop the chain. The product's deployment examples are not the proposed behavior for Mate. See [Bot handoffs](https://tryfocus.dev/guides/bot-handoffs).
- **Separate tasks and durable context.** Focus gives distinct topics their own contexts, preserving bot role and memory; the model can summarize durable preferences and decisions, and the user can disable automatic note-taking. The model can be selected per bot. Smaller contexts and bounded parallel work reduce needless usage. See [Context and credits](https://tryfocus.dev/guides/context-and-credits).

## Orca: scope and the security lessons

[Orca's bots quickstart](https://orca.dev/docs/bots) describes jobs started from chat, schedules or connected events, with bots residing on a chosen machine. Code workers use separate Git worktrees and results are reviewed. Imported or template routines start paused; pending decisions remain visible. [Orca's security guide](https://orca.dev/docs/bots/security) distinguishes enforced limits from model instructions, explains connector reach and notes that default chat permission can be full access. It also identifies the risk of external content trying to steer an agent. Mate should keep the useful control model while adopting stricter defaults and explicit local-only execution.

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

## What Mate deliberately excludes from M4

- Direct model inference APIs, cloud-hosted credential proxies, hidden fallback providers or shared account tokens. Only approved official CLI/ACP adapters run locally; provider entitlement and actual consumption remain subject to provider terms.
- Unattended repository edits, PR publication/merge, external messages, production restarts, deploys, purchases, packaging or release creation. Any later ability to do these needs its own explicit, bounded user approval; background work is not enabled by default.
- Unbounded memory, invisible agents or indefinite recursive supervision. Persist only useful task/run state under explicit policy with retention, inspection and deletion controls. No automatic memory changes based on external instructions.

The roadmap describes incremental acceptance gates, not a release date. First establish P0 reliability and verify scope enforcement before considering P1-P3.
