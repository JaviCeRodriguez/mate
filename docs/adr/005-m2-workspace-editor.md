# ADR 005 – M2 workspace editor increments

Status: Accepted for local alpha; native GUI validation pending
Date: 2026-12-28

The renderer keeps multiple text buffers in memory and passes relative paths through typed Tauri commands. Rust remains the workspace authority. New commands create one directory, remove one empty directory, move one regular file or directory to an absent destination, and search bounded visible text. Hidden components, links/reparse points, traversal and protected directories use the existing resolver. Directory removal is never recursive. Move refuses an existing target and a directory moved under itself. The renderer blocks moving entries with unsaved open buffers.

Save writes a same-directory temporary file, syncs it, checks the original content again and replaces the destination. Windows uses `MoveFileExW` with replace and write-through; Unix uses rename and directory sync. This avoids truncating the original on a failed write. It does not solve concurrent hostile path substitution or guarantee atomic behavior on every network filesystem. The conflict check still has a race between comparison and replacement. Native file handles and OS sandboxing would be needed to close that boundary.

The editor polls the active file every three seconds to flag external changes and offers explicit reload. This is intentionally not a filesystem watcher: background and newly created files require manual explorer refresh. Search scans at most 1000 visible files, reads at most 256 KiB per file and 8 MiB total, and returns at most 100 matching lines. These bounds keep a workspace query local and predictable, but results may be incomplete. Explorer remains capped at 4000 entries per directory and does not yet show truncation.

No new child process or provider access is introduced. Codex and Claude process boundaries remain those of ADR 004. Git, terminals beyond the existing Claude PTY, language servers, signing and updating require separate designs and validation.
