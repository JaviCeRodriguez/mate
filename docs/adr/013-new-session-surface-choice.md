# ADR 013: New-session entry and surface preference

Status: Accepted for the current Windows layout. Date: 2026-12-30.

## Context

The pencil button in the sidebar could leave a person looking at a plain terminal when no local space existed: `space.new` always starts a shell. The intended default is an introductory chat composer, with an explicit terminal path that asks for an agent. A person may also prefer the terminal or want to choose on every click.

## Decision

The pencil button defaults to **Chat**. Its adjacent chevron always opens a Chat/Terminal menu. Settings stores `mate.new-session-mode` as `chat`, `terminal`, or `ask`; missing and invalid values resolve to `chat`. The terminal path selects an open local project or No project and an installed agent returned by Herdr's `knownAgents()`. Clicking an agent starts its official CLI with the `run` argument vector supplied by Herdr. The user does not type a launch command. Terminal mode leaves model and permission controls to that CLI. No agent or inference starts while opening either picker.

The chat path opens `mate-compose`. With an existing local space, it opens a mod tab directly. With none, Mate must first create a local space because Herdr 0.1.21 rejects `tab.new` when no space exists. Mate waits for the new space, creates the composer tab, then closes the shell tab that Herdr created. Herdr can briefly show that shell during the transition. Adding a project through the header follows the same sequence. The composer still handles project, agent, model, effort, Codex permissions and first message.

## Boundaries and consequences

The chat option is an introductory composer, not a native transcript: after Send, the conversation continues in the official agent CLI. The menu says this explicitly. A native chat surface requires structured provider events, approval handling and mock cancellation tests under a separate ADR. The terminal path uses only installed agents and an argv array; it rejects recognized flags for approval or sandbox bypass. Authentication and runtime prompts remain with the provider. Choosing a terminal agent is the explicit process-start action, with no first task sent automatically.

`scripts/test-session-entry.mjs` covers preference normalization, installed-agent validation, bypass rejection, mock cancellation and the create-space/create-draft/close-shell command order. Live observations, including the empty-space transition and Settings modes, are in [verification](../VERIFICATION.md).
