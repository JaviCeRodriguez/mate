# ADR 009 – Tabbed workspace and local customization

Status: Accepted for local alpha; native GUI validation pending

Date: 2026-12-28

The default layout places sessions on the left, the conversation and file tabs in the middle, and the explorer on the right. A permanent New session tab is a draft and creates no provider thread. A sent prompt creates the actual session tab. Multiple saved session tabs can be reopened; choosing one reads its bounded history through the official CLI as in ADR 006. File tabs share the middle surface with the conversation. Panel order, visibility and widths are local UI preferences; the content panel cannot be hidden. Keyboard shortcuts toggle either side panel. No provider call is made by opening a tab or Settings.

Dirty text buffers save after five seconds of inactivity, including buffers in background tabs. Each save uses the native original-content comparison and temporary replacement from ADR 005. A concurrent external edit therefore returns a conflict instead of being overwritten. Automatic retries stop after a failed save for the same text; a later edit or explicit Save retries. The UI still warns before discarding dirty buffers, because a pending or failed save can exist. Native cross-platform file race and GUI validation remains open.

Markdown and HTML previews use an iframe with no sandbox permissions and a restrictive in-document CSP. Scripts, forms and automatic external resource loads are blocked. Markdown rendering is local. Links are not required for preview navigation. Raw text remains editable in CodeMirror. WebView behavior on each target OS still needs native GUI validation; preview content is untrusted workspace data, not a trusted UI document.

Settings holds actions and persisted preferences rather than static descriptions. Palette JSON has an exact versioned schema of semantic hex colors for light and dark modes, a 16 KiB limit, and foreground contrast checks before application. Import and export use native file dialogs on desktop, and a user-selected file/download in browser preview. The native reader accepts only a regular, non-linked JSON file; export writes only the path selected in the save dialog, using a temporary file and replacement. No other host file is read. Imported JSON cannot inject CSS values because only six-digit hex colors are accepted. Theme and layout preferences stay in local storage.

Creating a project requires a name and a native parent-folder selection. Rust validates the single path component and creates one previously absent directory; the renderer cannot supply an absolute destination. Starting without a project creates a unique empty root under Mate app data, selected only by a typed native command. It is retained so an actual provider session can reopen. Draft roots without sessions may need future cleanup. Provider launch still needs explicit Send, keeps read-only as the default, and uses the same root and approval checks. No new child process or token access is introduced. Native folder-selection and app-data path races retain the alpha limitations in SECURITY.md.

Provider update controls and pull-request actions need separate capability and permission designs before they appear in the toolbar.
