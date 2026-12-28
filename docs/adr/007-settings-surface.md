# ADR 007 – Settings surface from T3 Code study

Status: Accepted for local alpha

Date: 2026-12-28

T3 Code's installed desktop UI was explored with three disposable local projects. Its persistent sidebar Settings entry opens a large dialog with section navigation, short descriptions, and controls grouped by task. A thread composer keeps project, model and permissions near the prompt. Its sidebar groups active and settled threads and generates a thread title after the first turn. These are interaction references, not a dependency on T3 Code code, assets, colors, account data, or permissions.

Mate keeps its own session-first composer and adds a persistent sidebar Settings entry. Settings uses a navigable dialog for General, Appearance, Agents, and Layout. Appearance retains the existing local theme preference. Agents shows passive CLI detection and an explicit recheck. Layout resets the three existing locally stored panel sizes. General explains the current session and approval behavior. No new filesystem, process, provider, network, or transcript access is introduced.

T3 Code was observed defaulting new drafts to Full access even after one draft was changed to Supervised. Mate retains read-only as its default and one-off native approvals. Mate does not offer Full access or infer account entitlement from CLI detection. Agent-generated titles, cross-provider conversation handoff, and any additional permission mode remain separate roadmap work with explicit inference and approval design. See [ADR 002](002-provider-boundary.md), [ADR 004](004-agent-session-engine.md), and [ADR 006](006-session-first-navigation.md).

The three toy projects under `manual-t3-projects/` are local, ignored nested Git repositories. T3 Code initially resolved `calculadora` to Mate's parent Git repository because it was imported before its own repository was initialized. Do not run agent tasks in a project until its displayed Git root and branch match the intended toy project. The other two projects were imported after initialization and displayed clean `main` checkouts before Codex read-only tasks were sent in Supervised mode.
