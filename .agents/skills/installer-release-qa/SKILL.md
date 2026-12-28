---
name: installer-release-qa
description: Validate Mate desktop installer changes before a PR or release, including changes to src-tauri/, package.json, dependencies, build configuration, and packaging scripts.
---

# Installer release QA

Run this gate before closing any PR or release affecting Mate desktop. Do not start a provider turn, read provider credentials, or trigger paid inference. GitHub workflows remain manual unless a separately reviewed policy changes them.

## Step 0 — read persistent memory

Read [references/known-issues.md](references/known-issues.md) **before any build or test**. Apply its preventive rules to the current change.

## Step 1 — detect impact

Run `git diff --name-only origin/main...HEAD` (or `main...HEAD` when the remote ref is unavailable), then include unstaged and untracked files in the impact review. If all changes are confined to `docs/` or `web/`, report installer QA as not applicable. If desktop code, `src-tauri/`, `package.json`, lockfiles, dependencies, `scripts/`, or build/workflow configuration changed, continue. Review file and process boundaries explicitly.

## Step 2 — Windows local checks

From the repository root on Windows, run `npm run check:desktop:full`, `npm run tauri build -- --bundles nsis`, `npm run qa:win-installer`, and `npm run qa:linux-bundle`. The Windows command opens an interactive disposable Windows Sandbox; read its PASS/FAIL result before closing it. Docker runs Ubuntu 24.04 locally. Do not claim a pass if a command could not run. If Windows Sandbox or Docker Desktop is unavailable, report the blocking condition and give the exact command to run on a suitable Windows host (`npm run qa:win-installer` or `npm run qa:linux-bundle`) after installing/enabling the missing feature. Do not trigger a cloud job as an implicit fallback.

## Step 3 — macOS static check

Inspect `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, and packaging scripts for hardcoded Windows/Linux paths, broken macOS configuration, version/architecture mismatch, ad-hoc signing and DMG mount/copy/launch/detach coverage. Record the result separately from a native macOS smoke result. Recommend the manual `ci.yml` `workflow_dispatch` with `macos_arch` (`aarch64-apple-darwin`, `x86_64-apple-darwin`, or `both`) when native evidence is needed. Release publication still requires both architectures.

## Step 4 — learn from failures

When a failed validation or build has a diagnosed **and corrected** root cause, update [references/known-issues.md](references/known-issues.md) before closing the PR. Add the date, platform (`Windows`, `Linux`, or `macOS`), exact error, root cause, and preventive rule. Keep unresolved failures in the PR report without inventing a cause.

## Step 5 — PR report

Provide a paste-ready Markdown block with rows for Local Win Sandbox, Local Linux Docker, macOS Static Check, and macOS Manual Workflow. Mark each as PASS, FAIL, BLOCKED, NOT RUN, or N/A with the exact command/run evidence. Mention `check:desktop:full` and NSIS build outcomes separately. Never equate static inspection with a native macOS test.
