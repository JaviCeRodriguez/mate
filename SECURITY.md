# Security

Development alpha; use disposable workspaces. Do not use it on sensitive repos until reviewed.

Report security issues privately via GitHub's private vulnerability reporting if enabled, or contact the maintainer privately. Do not post exploit details or credentials in public issues. No guarantee of response SLA.

- No remote listener, telemetry, or token copying. Official provider login is separate.
- Native commands only; no unrestricted shell plugin. Provider process invoked with fixed args, read-only sandbox and approval policy; no paid call until the user explicitly sends a prompt.
- The root is selected through a native dialog, canonicalized and held in process memory. Each relative path is checked for traversal, symlinks/reparse points, hidden/internal components, invalid names, depth and size. Only regular UTF-8 files, no recursive deletion. UI confirmation before delete. Writes check existing metadata; external concurrent modification race remains an alpha limitation (not an OS security sandbox).
- Agents are external executables: provider controls are essential; system-level user permissions still apply. Treat prompts/files/outputs as untrusted. Use no secrets in prompts. Native WebView only, CSP, no remote URLs.
- Threats for next milestones: durable credential storage, local malicious filesystem race, executable trust/PATH hijacking, provider output, supply chain, signing and safe auto-updates. Review before enabling broader permissions.
