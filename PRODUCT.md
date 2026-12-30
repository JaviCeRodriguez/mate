# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

The first release serves developers working across local projects and coding agents. In the longer term, Mate should also serve product, testing, and design roles in engineering teams. One person may have several roles; role adaptation remains a future product decision.

## Product Purpose

Mate is a local-first workspace for projects, agent sessions, terminals, files, changes, and review. A user should be able to start work, understand agent state, inspect changes, and return to a session without losing context.

## Operating Context

Mate currently runs as a Herdr layout with JavaScript mods on Windows. Herdr owns the application window, terminal processes, persistent spaces, and agent status. Mate supplies its own session list, initial composer, comparison, document, and history views. The new-session pencil defaults to the chat composer and can instead ask or open a terminal provider picker. The first chat message launches the selected official agent CLI only when the user sends it; subsequent interaction remains in that terminal. Selecting an agent in terminal mode starts that CLI without a first message.

## Capabilities and Constraints

- English is the default language. Users can choose Spanish in Mate Settings.
- Project choice for a new session includes a local project or no project.
- Provider authentication and permissions remain with each provider's official CLI. Mate does not read credentials or bypass approvals.
- A native agent transcript is a future capability that needs provider integration, cancellation tests, and a separate design decision.
- Mate must preserve fast local-first behavior and explicit file and process boundaries.
- Team workflows, role adaptation, and tools for product, testing, and design are future scope, including people with multiple roles.

## Brand Commitments

The name is Mate. The repository includes Mate and Albiceleste light and dark palettes. The user wants an attractive, intuitive IDE that feels ready for public use, with particular care in branch comparison and the first-session chat experience.

## Evidence on Hand

The working Herdr layout, themes, mods, verification notes, and screenshots in this repository are current implementation evidence. `docs/SESSION_UI_REVIEW.md` records inspected T3 Code and Orca interactions. There is no verified native chat transcript in Mate.

## Product Principles

1. Show the task and its context before configuration.
2. Make agent state, process effects, and pending decisions explicit.
3. Let users inspect changes by file and meaning, with code detail available on demand.
4. Keep provider and project choice visible and reversible until a session starts.
5. Use consistent language and interaction patterns across roles as they are introduced.

## Accessibility & Inclusion

State must be available in text as well as color. Interactive controls need accessible names and keyboard-visible focus. Both supported interface languages must fit without clipping at the supported window sizes.
