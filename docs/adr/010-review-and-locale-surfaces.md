# ADR 010: File-oriented comparison and Mate locale

Status: Accepted for the current local Windows layout. Date: 2026-12-30.

## Context

The first branch comparison rendered a large raw Git diff and could truncate the file list. The new-session entry and Mate-owned views also mixed English and Spanish copy. The user asked for a reviewable comparison, an introductory session composer, and English by default with Spanish in Settings.

## Decision

List changed paths and counts with `git diff --name-status -z` and `--numstat -z`, then request a bounded text diff for the selected, enumerated path. Keep the comparison read-only. Parse Git output into file, hunk, and line structures before rendering; a file-specific failure leaves the list available. Preserve explicit branch and path allowlists in the typed argument builders, with `--` before paths.

Store the Mate locale as `mate.locale` with only `en` and `es`. Mate-owned views render translated labels from that preference, with English as the fallback. Keep provider names, paths, model IDs, and code literal. The host still owns native Files, Changes, terminal, and application Settings; this ADR makes no claim to translate those surfaces.

The new-session composer remains a draft until Send. It exposes project, installed agent, optional model ID, and effort before launching the official CLI. It does not initiate inference on selection or fabricate a native agent transcript.

## Boundaries and consequences

Git runs only in a known local project folder, with an enumerated local branch and selected path. No command uses shell interpolation. The file diff is limited to 120,000 characters and 500 displayed lines per hunk; the UI signals truncation. Comparison reads tracked changes and does not write repository files. Locale persistence contains a language code, no user content. The on-demand approach avoids a full diff transfer for every file but may still hit host output limits for extremely large repositories.

`scripts/test-compare-parse.mjs` exercises parsing and argument boundaries. The four themes add semantic diff backgrounds, checked for contrast in `scripts/test-themes.mjs`. The live Windows check is recorded in [verification](../VERIFICATION.md). Future native chat, more locales, remote comparisons, and host-owned localization require separate decisions.
