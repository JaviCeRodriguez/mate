# ADR 010 – Thread titles and rendered agent content

Status: Accepted for local alpha; native GUI validation pending

Date: 2026-12-28

Pressing New thread selects the permanent draft tab. Sending its first prompt creates a new official Codex thread and a separate Mate session card even when another thread uses the same project. The saved thread's workspace remains fixed; its project picker is disabled. A draft may select another local folder or a Mate-created empty app-data workspace before Send. Switching threads resets write permission and model overrides as in ADR 006.

The first nonempty prompt line produces a short local title (at most eight words and 64 bytes of display text); prompts with obvious URL, email, assignment or long-token patterns fall back to a neutral thread ID. This does not call a model, consume account quota or read any provider token. It does persist a short prompt-derived phrase in session metadata, so users should avoid sensitive first lines. The rest of the prompt and transcript remain owned by the official CLI. Existing titles are not silently rewritten; user renaming remains available. This replaces the neutral-title default described in ADR 006 for newly created threads. A later model-generated title would require a separate inference policy and opt-in.

Agent messages render Markdown and GFM tables while raw HTML is escaped. Mermaid fenced blocks load the renderer on demand and show an expandable diagram. Generated SVG is displayed only in an iframe with no sandbox permissions and a restrictive CSP, with a 10,000-character input cap and text fallback on render failure. This does not add a provider process or request. OS WebView behavior and large live transcripts still require native GUI validation. This boundary protects the main renderer from untrusted agent formatting; it is not a substitute for native process sandboxing.

Mate continues to expose two Codex sandbox settings: `read-only` and `workspace-write`. Both send `approvalPolicy: on-request`, `approvalsReviewer: user` and network-off policy. Read-only can inspect files and requires an approval request for commands or edits. Workspace-write permits edits in the selected root and still requests approval for eligible actions outside its sandbox. The UI describes sandbox and approval separately. Codex also documents a `danger-full-access` mode, but Mate does not expose it under SECURITY.md's no-bypass contract. See the [official Codex sandbox documentation](https://developers.openai.com/pt-BR/docs/sandboxing) and ADR 004.

The archived-session search uses an inset focus indicator so it stays visible when the panel is narrow. The resizer for a side panel sits on its edge nearest the content and reverses arrow/drag direction when that panel moves to the other side. Layout permutations are covered in the browser preview; target OS native GUI checks remain open.
