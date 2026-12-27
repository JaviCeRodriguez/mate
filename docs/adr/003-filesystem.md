# ADR 003 – Workspace capability
Status: Accepted (prototype)
Date: 2026-12-27

A native dialog grants a single canonical workspace. IPC operations accept only relative path strings; validate components and links, cap depth and sizes, reject hidden and internal paths and delete files only with explicit confirmation. Lazy listing avoids scanning the entire tree. Existing text file changes are explicit; external change detection and atomic replacement remain follow-ups. Native application is not an OS sandbox; concurrent hostile modifications are beyond this alpha boundary. Test path traversal and symlinks on all platforms.
