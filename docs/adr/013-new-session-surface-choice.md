# ADR 013: New-session entry and surface preference

Status: Accepted for the current Windows layout. Date: 2026-12-30.

## Context

The pencil button in the sidebar could leave a person looking at a plain terminal when no local space existed: `space.new` always starts a shell. The intended default is an introductory chat composer, with an explicit terminal path that asks for an agent. A person may also prefer the terminal or want to choose on every click.

## Decision

The pencil button defaults to **Chat**. Its adjacent chevron always opens a Chat/Terminal menu. Settings stores `mate.new-session-mode` as `chat`, `terminal`, or `ask`; missing and invalid values resolve to `chat`. The terminal path selects an open local project or No project and an installed agent returned by Herdr's `knownAgents()`. Clicking an agent starts its official CLI with the `run` argument vector supplied by Herdr. The user does not type a launch command. Terminal mode leaves model and permission controls to that CLI. No agent or inference starts while opening either picker.

The chat path opens `mate-compose`. With an existing local space, it opens a mod tab directly. With none, the composer is a standalone layout child; opening it creates no space or shell. On Send, a space is created behind the composer, its chat tab is selected and the initial shell is closed before switching the visible layout. Adding a project through the header still creates a space and draft tab. The composer handles project, agent, model, effort, Codex permissions and first message.

## Boundaries and consequences

Codex now continues in a native transcript through its official app-server protocol; see [ADR 014](014-native-codex-chat.md). Other agents still continue in their CLI terminal. The terminal path uses only installed agents and an argv array; it rejects recognized flags for approval or sandbox bypass. Authentication and runtime prompts remain with the provider. Choosing a terminal agent is the explicit process-start action, with no first task sent automatically.

`scripts/test-session-entry.mjs` covers preference normalization, installed-agent validation, bypass rejection, mock cancellation and the create-space/create-draft/close-shell command order. Live observations, including the empty-space transition and Settings modes, are in [verification](../VERIFICATION.md).
