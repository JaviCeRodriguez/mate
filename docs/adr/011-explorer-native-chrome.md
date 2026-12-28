# ADR 011 – Explorer interactions and embedded browser chrome

Status: Accepted for local alpha; native GUI validation pending

Date: 2026-12-28

Explorer search sits above the file actions. The toolbar keeps create file, create folder, refresh and delete selected. Double-click starts an inline rename, dragging an entry onto a folder or the workspace heading moves it, and right-click opens a context menu with open, rename, move, create within folder and delete actions. The context menu retains the path-based move dialog for moves that are hard to express by dragging. Deletion of folders remains empty-only.

The renderer keeps the dragged `Entry` in memory and computes only a relative destination. It never accepts an OS drag payload as authority. The existing typed `move_entry` Rust command validates both paths against the selected workspace root, rejects links, traversal, existing destinations and moving a directory into itself. Open dirty buffers block a move; successful moves update open tab paths. Delete confirmation remains explicit. No new filesystem or child-process capability is added.

The application shell disables text selection while editor content, session messages and form fields stay selectable. The native window disables browser accelerators and DevTools through Tauri configuration. The accelerator setting currently maps to WebView2 on Windows; a DOM keydown guard suppresses common browser navigation and DevTools chords on native windows on other platforms as a fallback. Neither mechanism is a security boundary against a user controlling their own WebView. The native default context menu is suppressed so explorer actions use Mate's menu. Browser preview keeps its normal browser controls for development.

Remaining work: validate actual native keyboard behavior on each target OS, improve full keyboard navigation and focus management in the tree and menu, and inspect native drag feedback and scaling.
