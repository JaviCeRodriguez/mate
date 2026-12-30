# ADR 011: Compact session composer and selectable models

Status: Accepted for the current Windows layout. Date: 2026-12-30.

## Context

The first compositor exposed a free-form model ID and expanded configuration inside a large message card. The user supplied T3 Code screenshots and asked for a compact introductory chat with a visual model and reasoning selector. A live check also showed that closing a Herdr overlay or settings tab could discard an empty session draft.

## Decision

Keep the project-aware heading, message card, and footer controls compact. The selector expands to installed agent choices, a model list, and effort choices. Codex offers Provider default plus a short list of [published OpenAI model IDs](https://developers.openai.com/api/docs/models), verified on 2026-12-30. The visible names map to exact CLI IDs in `models.js`; the user does not type an ID. OpenCode, Copilot, and other agents remain on their CLI default until an official account-aware catalog is integrated. Display the catalog as suggestions, not an access guarantee. Use SVG assets for selector and action icons.

Mate Settings renders inside the sidebar, preserving the active draft while switching languages. Opening native Herdr appearance settings remains a separate action. The initial message still launches only after Send through the existing official CLI path.

## Boundaries and consequences

The model list is static public metadata, not a query against credentials or an entitlement check. No new process, network request, token access, file write, or inference is introduced by opening the selector. The existing `launchPlan` passes only the chosen published ID and supported effort to Codex. Model availability can vary by account; a provider rejection after Send remains possible. An account-aware model catalog would need an official auth and permission design, mock cancellation tests, and a separate ADR. Unimplemented T3 controls such as attachment, mentions, slash commands, and access modes are omitted.

`scripts/test-compose.mjs` checks the displayed Codex IDs and argument mapping; the installer test checks inclusion of the catalog and SVG assets. Live observation is recorded in [verification](../VERIFICATION.md).
