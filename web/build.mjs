import { copyFile, cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { dirname, join, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repoDir = resolve(here, "..");
const appVersion = JSON.parse(
  await readFile(join(repoDir, "package.json"), "utf8"),
).version;
const sessionAlpha = Number(appVersion.split(".")[1]) >= 2;
const out = join(here, "dist");
const base = process.env.SITE_BASE || (process.env.VERCEL === "1" ? "/" : "/mate/");
if (!/^\/(?:[a-zA-Z0-9_-]+\/)*$/.test(base))
  throw new Error("SITE_BASE must be a path beginning and ending in /");
const canonicalOrigin =
  process.env.SITE_ORIGIN || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL : process.env.VERCEL === "1" ? "https://mate-ide.vercel.app" : "https://javicerodriguez.github.io");
const origin = new URL(canonicalOrigin);
if (origin.protocol !== "https:" || origin.pathname !== "/")
  throw new Error("SITE_ORIGIN must be a valid HTTPS origin");
const absolute = (path) => new URL(base + path, origin).href;
const url = (path) => base + path;
const repo = "https://github.com/JaviCeRodriguez/mate";
const run = repo + "/actions/runs/52188322335";
const github = (path) => repo + "/blob/main/" + path;
const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const icon = (name) => {
  const paths = {
    arrow: '<path d="M5 12h14m-7-7 7 7-7 7"/>',
    code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18"/>',
    terminal: '<path d="m4 6 6 6-6 6m8 0h8"/>',
    files:
      '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>',
    shield:
      '<path d="M12 22s8-3 8-11V5l-8-3-8 3v6c0 8 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
    speed: '<path d="M4 19a9 9 0 1 1 16 0M12 12l5-5M10 19h4"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    calendar:
      '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    github:
      '<path d="M9 21v-4a4 4 0 0 0-1-3c-4-.5-5-2-5-5a6 6 0 0 1 1.5-4V2s2.5 0 4 2a13 13 0 0 1 7 0c1.5-2 4-2 4-2v3A6 6 0 0 1 21 9c0 3-1 4.5-5 5a4 4 0 0 0-1 3v4M9 18c-4 1-5-1-6-2"/>',
  };
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    paths[name] +
    "</svg>"
  );
};
const flag =
  '<svg class="flag" viewBox="0 0 24 16" role="img" aria-label="Argentina"><rect width="24" height="16" rx="2" fill="#f4f7f4"/><path d="M0 2a2 2 0 0 1 2-2h20a2 2 0 0 1 2 2v3H0zm0 9h24v3a2 2 0 0 1-2 2H2a2 2 0 0 1-2-2z" fill="#a1cee9"/><circle cx="12" cy="8" r="1.8" fill="#b88d31"/></svg>';
const sections = [
  {
    slug: "",
    title: "Overview",
    group: "Get started",
    desc: "What Mate is and how the alpha works.",
  },
  {
    slug: "getting-started",
    title: "Getting started",
    group: "Get started",
    desc: "Build the native app or explore a browser fixture.",
  },
  {
    slug: "editing",
    title: "Working with files",
    group: "Use Mate",
    desc: "Open a workspace and edit, create, save or delete text files.",
  },
  {
    slug: "providers",
    title: "Agent providers",
    group: "Use Mate",
    desc: "Local CLI integration, authentication and permissions.",
    source: "docs/PROVIDERS.md",
  },
  {
    slug: "architecture",
    title: "Architecture",
    group: "Develop",
    desc: "The native core, WebView and provider boundaries.",
    source: "docs/ARCHITECTURE.md",
  },
  {
    slug: "performance",
    title: "Performance",
    group: "Develop",
    desc: "Measurement methodology and targets, not promises.",
    source: "docs/PERFORMANCE.md",
  },
  {
    slug: "verification",
    title: "Verification",
    group: "Develop",
    desc: "Actual test, build and smoke results.",
    source: "docs/VERIFICATION.md",
  },
  {
    slug: "roadmap",
    title: "Roadmap",
    group: "Project",
    desc: "Milestones, acceptance gates and future bots.",
    source: "ROADMAP.md",
  },
  {
    slug: "design-system",
    title: "Design system",
    group: "Project",
    desc: "Shared brand, colors, typography and local theme contract.",
    source: "design-system/README.md",
  },
  {
    slug: "proactive-bots",
    title: "Future proactive bots",
    group: "Project",
    desc: "Mate's planned local routines, roles and review controls.",
    source: "docs/PROACTIVE-BOTS-RESEARCH.md",
  },
  {
    slug: "contributing",
    title: "Contributing",
    group: "Project",
    desc: "How to submit tested changes to Mate.",
    source: "CONTRIBUTING.md",
  },
  {
    slug: "security",
    title: "Security",
    group: "Project",
    desc: "The alpha security model and reporting guidance.",
    source: "SECURITY.md",
  },
  {
    slug: "es",
    title: "Inicio rápido (ES)",
    group: "Español",
    desc: "Una guía para arrancar con Mate desde el código fuente.",
  },
];
const docPath = (slug) => "docs/" + (slug ? slug + "/" : "");
function logo() {
  return (
    '<a class="brand" href="' +
    url("") +
    '" aria-label="Mate home"><img src="' +
    url("favicon.svg") +
    '" alt="" width="34" height="34"><span>mate<span class="brand-point">.</span></span></a>'
  );
}
function header(current) {
  const docState = current === "docs" ? ' aria-current="page"' : "";
  const links =
    '<a href="' +
    url("docs/") +
    '"' +
    docState +
    '>Docs</a><a href="' +
    url("docs/roadmap/") +
    '">Roadmap</a><a href="' +
    url("docs/contributing/") +
    '">Contribute</a>';
  return (
    '<a class="skip-link" href="#main">Skip to content</a><header class="topbar"><div class="shell header-row">' +
    logo() +
    '<span class="alpha">Alpha</span><nav class="topnav" aria-label="Main">' +
    links +
    '</nav><a class="github-link" href="' +
    repo +
    '">' +
    icon("github") +
    ' GitHub</a><label class="theme-control"><span class="sr-only">Color theme</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19"/></svg><select id="theme-choice" aria-label="Color theme"><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label><details class="mobile-nav"><summary>Menu</summary><nav class="links" aria-label="Mobile">' +
    links +
    '<a href="' +
    repo +
    '">GitHub</a></nav></details></div></header>'
  );
}
function footer() {
  return (
    '<footer class="footer"><div class="shell"><div class="foot-row"><div>' +
    logo() +
    "<div>" +
    flag +
    'Hecho en Argentina. Built in the open.</div></div><nav aria-label="Footer"><ul><li><a href="' +
    url("docs/") +
    '">Documentation</a></li><li><a href="' +
    url("docs/es/") +
    '">Inicio en español</a></li><li><a href="' +
    github("LICENSE") +
    '">MIT License</a></li><li><a href="' +
    repo +
    '">GitHub</a></li></ul></nav></div><p class="legal">Mate is an independent project, not affiliated with OpenAI, Anthropic, Orca or T3 Code. Provider terms and availability apply. The software is in development alpha.</p></div></footer>'
  );
}
function render({ title, description, path, main, current }) {
  return (
    '<!doctype html>\n<html lang="' +
    (path === "docs/es/" ? "es" : "en") +
    '"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
    escape(title) +
    '</title><meta name="description" content="' +
    escape(description) +
    '"><meta name="color-scheme" content="light dark"><script>(function(){try{var t=localStorage.getItem("mate-theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}})();</script><link rel="icon" href="' +
    url("favicon.svg") +
    '" type="image/svg+xml"><link rel="canonical" href="' +
    escape(absolute(path)) +
    '"><meta property="og:type" content="website"><meta property="og:site_name" content="Mate"><meta property="og:title" content="' +
    escape(title) +
    '"><meta property="og:description" content="' +
    escape(description) +
    '"><meta property="og:url" content="' +
    escape(absolute(path)) +
    '"><meta property="og:image" content="' +
    escape(absolute("mate-workspace.png")) +
    '"><meta property="og:image:alt" content="Mate browser fixture: workspace explorer, coding agent panel and manual code editor."><meta name="twitter:card" content="summary_large_image"><link rel="stylesheet" href="' +
    url("tokens.css") + '"><link rel="stylesheet" href="' + url("styles.css") +
    '"></head><body>' +
    header(current) +
    main +
    footer() +
    '<script src="' +
    url("main.js") +
    '" defer></script></body></html>\n'
  );
}
function button(path, label, style = "") {
  return (
    '<a class="button ' +
    style +
    '" href="' +
    path +
    '">' +
    escape(label) +
    icon("arrow") +
    "</a>"
  );
}
function home() {
  const steps = [
    [
      "M0 · Desktop foundation",
      "Native workspace editor, early provider adapter and build workflow.",
      sessionAlpha ? "Foundation" : "Current alpha",
    ],
    [
      "M1 · Agent sessions",
      "Structured CLI chat, resumable threads and native approval controls.",
      sessionAlpha ? "0.2 alpha" : "In development",
    ],
    [
      "M2 · Full IDE",
      "Tabs, Git worktrees, terminal, file search and language-server support.",
      "Planned",
    ],
    [
      "M3 · Your own models",
      "Local compatible CLIs and explicit capability discovery.",
      "Planned",
    ],
  ];
  return (
    '<main id="main"><div class="shell"><section class="hero"><div class="hero-intro"><div><img class="hero-mark" src="' + url("favicon.svg") + '" width="82" height="82" alt=""><h1>Good code.<br>Better <span>company.</span></h1><p>A local-first Agent IDE, made in Argentina. Develop with your coding agents, manage sessions and edit files manually. Your machine, your subscription, your call.</p><div class="actions">' +
    button(url("docs/getting-started/"), "Build from source") +
    button(repo, "View on GitHub", "secondary") +
    '</div></div><div class="hero-side"><div class="status"><i class="dot"></i> Open-source development alpha &middot; ' +
    escape(appVersion.replace("-alpha", " alpha")) +
    '</div><p>Tauri + Rust core, native WebView, React and CodeMirror. Built to stay lean. No Mate-hosted backend.</p><div class="command"><span>$</span> npm run tauri dev</div></div></div><div class="studio"><div class="studio-bar"><span><i class="dot"></i><strong>Mate workspace</strong></span><span class="sample-label">Browser fixture · public preview</span></div><img class="hero-fixture-dark" src="' + url("mate-workspace.png") + '" alt="Mate browser fixture in dark theme showing workspace and code editor" width="1440" height="900" decoding="async"><img class="hero-fixture-light" src="' +
    url("mate-workspace-light.png") +
    '" alt="Mate alpha browser fixture showing workspaces on the left, an agent session in the center, and file explorer plus TypeScript editor on the right." width="1440" height="900" fetchpriority="high" decoding="async"></div><div class="studio-caption"><span>Unreleased main-branch design, captured from the real browser fixture with sample files. Native Mate is required for filesystem and CLI access. The existing prerelease does not include this redesign.</span><span class="preview-links"><a href="' + url("mate-workspace-light.png") + '">Light preview</a><a href="' +
    url("mate-workspace.png") +
    '">Dark preview</a></span></div></section><div class="platform-strip"><strong>Desktop-first · cross-platform targets</strong><span class="platform ok">' +
    icon("check") +
    ' Windows native smoke</span><span class="platform">' +
    icon("check") +
    ' macOS ARM / Intel M0 CI</span><span class="platform">' +
    icon("check") +
    ' Linux M0 CI</span><a href="' +
    run +
    '" class="platform pending">See build evidence</a></div><section class="section reveal"><h2>Work in one place. <span>Stay in control.</span></h2><p class="lead">Mate brings the agent session and the editor together without trying to take ownership of your source code or your provider account.</p><div class="feature-layout"><article class="feature-main"><h3>Agents are tools. You are the developer.</h3><p>' +
    (sessionAlpha
      ? "Use installed official CLI tools through structured Codex sessions, streamed messages and native approvals. A read-only authenticated Codex turn passed through the Rust backend. Native GUI approval/resume and Claude Code interactive terminal support remain unverified."
      : "Start from an installed official CLI. The first alpha includes a read-only Codex adapter. Structured sessions and Claude Code integration are being developed, not yet production-ready.") +
    '</p><div class="code-card"><span class="comment"># Authenticate yourself, outside Mate</span><br><span>$</span> codex login<br><span class="comment"># Open Mate after installing the official CLI</span><br><span>$</span> npm run tauri dev</div><a class="inline-link" href="' +
    url("docs/providers/") +
    '">Understand provider boundaries ' +
    icon("arrow") +
    '</a></article><div class="feature-list"><article class="feature-copy">' +
    icon("files") +
    '<div><h3>Edit directly</h3><p>Browse a selected project, create text files, edit and save them, or delete with confirmation. CodeMirror loads when a file is opened.</p></div></article><article class="feature-copy">' +
    icon("shield") +
    '<div><h3>Explicit local boundaries</h3><p>The Rust core checks paths against the selected workspace. Login stays with the provider, and Mate does not copy session tokens.</p></div></article><article class="feature-copy">' +
    icon("speed") +
    '<div><h3>Performance, with evidence</h3><p>Native WebView and a small frontend shell. Performance goals are tracked separately from provider inference. See the published measurement methodology and recorded evidence.</p></div></article></div></div><a class="inline-link" href="' +
    url("docs/architecture/") +
    '">Explore the architecture ' +
    icon("arrow") +
    '</a></section><section class="section reveal"><h2>Build in the open.</h2><p class="lead">Milestones are acceptance gates, not promises or launch dates. Every new capability should be reviewable, testable and explicit about what it can do.</p><div class="roadmap-grid"><ol class="roadmap-steps">' +
    steps
      .map(
        ([name, desc, tag], i) =>
          '<li class="' +
          (i === (sessionAlpha ? 1 : 0) ? "current" : "") +
          '"><i class="step-dot" aria-hidden="true"></i><div><h3>' +
          escape(name) +
          "</h3><p>" +
          escape(desc) +
          '</p></div><span class="step-tag">' +
          escape(tag) +
          "</span></li>",
      )
      .join("") +
    '</ol><article class="bot-panel"><span class="future-label">Future exploration</span><h3>Agents that know when to help.</h3><p>Mate could offer local bots with defined roles and routines you choose to enable. See each task\'s scope and activity, review suggestions and proposed changes, and pause or stop a routine at any time. This is planned for M4.</p><div class="bot-flow"><div class="bot-flow-row">' +
    icon("calendar") +
    '<span>Scheduled task or local event</span><span>Opt in</span></div><div class="bot-flow-row">' +
    icon("activity") +
    '<span>Read-only check and suggestion</span><span>Observable</span></div><div class="bot-flow-row">' +
    icon("shield") +
    '<span>Approve a proposed change</span><span>Human review</span></div></div><a class="inline-link" href="' +
    url("docs/proactive-bots/") +
    '">Explore the plan ' +
    icon("arrow") +
    '</a></article></div></section><section class="cta"><div><h2>Make this Agent IDE yours.</h2><p>Read the code, try the alpha in a disposable workspace, or help shape the roadmap. MIT licensed, made in Argentina.</p></div><div class="actions">' +
    button(url("docs/getting-started/"), "Get started") +
    button(url("docs/contributing/"), "Contribute", "secondary") +
    "</div></section></div></main>"
  );
}

// Small, intentionally constrained Markdown renderer for the committed engineering docs.
// All text and attributes are escaped. Raw HTML is not interpreted.
const sourceToDoc = Object.fromEntries(
  sections.filter((s) => s.source).map((s) => [s.source, docPath(s.slug)]),
);
function linkTarget(target, filename) {
  if (/^https?:\/\//i.test(target)) return target;
  if (/^[a-z]+:/i.test(target)) return "#";
  if (target.startsWith("#")) return target;
  const [path, fragment] = target.split("#", 2);
  const full = posix.normalize(
    posix.join(posix.dirname(filename || "README.md"), path),
  );
  if (full.startsWith("../")) return repo;
  return (
    (sourceToDoc[full] ? url(sourceToDoc[full]) : github(full)) +
    (fragment ? "#" + fragment : "")
  );
}
function inline(value, filename) {
  const re = /`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let text = "",
    last = 0;
  for (const match of value.matchAll(re)) {
    text += escape(value.slice(last, match.index));
    if (match[1]) text += "<code>" + escape(match[1]) + "</code>";
    else if (match[2])
      text +=
        '<a href="' +
        escape(linkTarget(match[3], filename)) +
        '">' +
        escape(match[2]) +
        "</a>";
    else if (match[4]) text += "<strong>" + escape(match[4]) + "</strong>";
    else text += "<em>" + escape(match[5]) + "</em>";
    last = match.index + match[0].length;
  }
  return text + escape(value.slice(last));
}
function mermaidFigure(source, filename) {
  const hash = createHash("sha256").update(source).digest("hex");
  const asset = "diagrams/" + hash + ".svg";
  if (!existsSync(join(here, "public", asset))) {
    throw new Error("Missing or stale Mermaid SVG in " + filename + "; run npm --prefix web run diagrams and commit generated assets");
  }
  const title = source.match(/^\s*accTitle:\s*(.+)$/m)?.[1] || "Mermaid diagram";
  const description = source.match(/^\s*accDescr:\s*(.+)$/m)?.[1] || "Diagram from " + filename + ". Expand the Mermaid source for the full definition.";
  return '<figure class="mermaid-figure"><div class="mermaid-scroll" role="region" aria-label="' + escape(title) + '" tabindex="0"><img class="mermaid-image" src="' + url(asset) + '" alt="' + escape(description) + '" decoding="async"></div><figcaption><strong>' + escape(title) + '</strong><span>Zoom or scroll to explore · <a href="' + url(asset) + '" target="_blank" rel="noopener">Open full-size SVG</a></span></figcaption><details class="mermaid-source"><summary>View Mermaid source</summary><pre><code>' + escape(source) + '</code></pre></details></figure>';
}
function markdown(input, filename) {
  const lines = input.replace(/^\uFEFF/, "").split(/\r?\n/);
  let html = "",
    paragraph = [],
    list = "",
    fence = null,
    block = [],
    headingSeen = false;
  const headings = [],
    ids = new Map();
  const flush = () => {
    if (paragraph.length) {
      html += "<p>" + inline(paragraph.join(" "), filename) + "</p>\n";
      paragraph = [];
    }
  };
  const closeList = () => {
    if (list) {
      html += "</" + (list === "checks" ? "ul" : list) + ">\n";
      list = "";
    }
  };
  for (const line of lines) {
    if (fence !== null) {
      if (line.startsWith("```")) {
        html += fence.trim().toLowerCase() === "mermaid"
          ? mermaidFigure(block.join("\n"), filename)
          : "<pre><code>" + escape(block.join("\n")) + "</code></pre>\n";
        fence = null;
        block = [];
      } else block.push(line);
      continue;
    }
    if (line.startsWith("```")) {
      flush();
      closeList();
      fence = line.slice(3);
      continue;
    }
    const head = line.match(/^(#{1,6})\s+(.+)$/);
    if (head) {
      flush();
      closeList();
      if (!headingSeen && head[1] === "#") {
        headingSeen = true;
        continue;
      }
      headingSeen = true;
      const level = Math.max(2, Math.min(6, head[1].length));
      let slug =
        head[2]
          .toLowerCase()
          .replace(/[^a-z0-9\s-]/g, "")
          .trim()
          .replace(/\s+/g, "-") || "section";
      const count = (ids.get(slug) || 0) + 1;
      ids.set(slug, count);
      if (count > 1) slug += "-" + count;
      headings.push({ id: slug, title: head[2], level });
      html +=
        "<h" +
        level +
        ' id="' +
        slug +
        '">' +
        inline(head[2], filename) +
        "</h" +
        level +
        ">\n";
      continue;
    }
    if (!line.trim()) {
      flush();
      closeList();
      continue;
    }
    const item = line.match(/^\s*([-*]|\d+\.)\s+(.+)$/);
    if (item) {
      flush();
      const check = item[2].match(/^\[([ xX])\]\s+(.+)$/);
      const current = check ? "checks" : /\d/.test(item[1]) ? "ol" : "ul";
      if (current !== list) {
        closeList();
        list = current;
        html +=
          current === "checks" ? '<ul class="checks">' : "<" + current + ">";
      }
      html +=
        "<li>" +
        (check
          ? '<input type="checkbox" disabled ' +
            (check[1].toLowerCase() === "x" ? "checked" : "") +
            ' aria-label="' +
            (check[1].toLowerCase() === "x" ? "Complete" : "Incomplete") +
            '">'
          : "") +
        inline(check ? check[2] : item[2], filename) +
        "</li>";
      continue;
    }
    closeList();
    if (line.startsWith("> ")) {
      flush();
      html +=
        "<blockquote><p>" +
        inline(line.slice(2), filename) +
        "</p></blockquote>";
      continue;
    }
    paragraph.push(line.trim());
  }
  flush();
  closeList();
  if (fence !== null)
    html += "<pre><code>" + escape(block.join("\n")) + "</code></pre>";
  return { html, headings };
}
const gettingStarted = `# Getting started

## Before you start

Mate is an unsigned development alpha. Work with a disposable clone or sample repository first, and review the [security model](SECURITY.md). There is no signed installer or stable release yet.

## Install prerequisites

- Node.js 22 or later and Rust stable.
- Windows: Microsoft C++ Build Tools and WebView2.
- macOS: Xcode Command Line Tools.
- Linux: WebKitGTK and the required native libraries.

Follow the [official Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for the exact setup on your operating system.

## Clone and run

\`\`\`sh
git clone https://github.com/JaviCeRodriguez/mate.git
cd mate
npm ci
npm run tauri dev
\`\`\`

The app opens a native workspace picker. Select a directory you own and can safely experiment in. The native app is required for real files and installed CLI agents.

## Explore without native access

\`\`\`sh
npm run dev
\`\`\`

The browser preview uses sample data and cannot access your filesystem or run an agent. This is also the UI shown in the landing-page screenshot.

## Optional provider setup

Install a provider using its official documentation and sign in through its documented CLI flow in your terminal. Mate never requests your OAuth token. Check [agent providers](docs/PROVIDERS.md) before using paid inference or private source.

## Check your build

\`\`\`sh
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri build -- --no-bundle
\`\`\`

Refer to [verification](docs/VERIFICATION.md) for the results actually recorded and unresolved platform tests.
`;
const editing = `# Working with files

## Select a workspace

Launch the native app and choose a folder in the workspace picker. Mate scopes manual file operations to this root. In browser preview, the workspace contains sample files only.

## Explore and edit

- Expand folders in the Explorer; direct children are listed lazily.
- Select a regular UTF-8 text file to open it in the CodeMirror editor.
- Edit the document, then use the Save action. Changes are explicit rather than hidden provider mutations.
- Create text files using the explorer's add action. Use a valid relative path within your workspace.

## Delete carefully

The editor offers a delete action with a confirmation. Directory removal and recursive deletion are intentionally unsupported. Use version control or a disposable workspace so you can recover important changes.

## Know the boundaries

The current alpha limits file sizes to 2 MiB. Traversal, link escapes, hidden/internal path components and invalid names are rejected. The Rust path checks are not an operating-system security sandbox, and concurrent external modification remains an alpha concern.

Mate's file editor and provider sessions are separate capabilities. The permission model for agents is documented in [provider integration](docs/PROVIDERS.md) and the [security model](SECURITY.md).

## Coming later

Git diffs, worktrees, rename/move, editor tabs, file watching, search and language-server support are part of the Full IDE milestone, not current feature claims.
`;
const spanish = `# Inicio rápido

Mate nace en Argentina: un Agent IDE local-first de código abierto para desarrollar con tus agentes, gestionar sesiones y editar archivos manualmente, sin servidores de Mate. No busca reemplazar todavía a un IDE tradicional completo.

## Antes de probarlo

Es una versión alpha de desarrollo, no un IDE estable. Probalo con un proyecto descartable. Revisá los [requisitos oficiales de Tauri](https://v2.tauri.app/start/prerequisites/) para tu sistema operativo.

## Descargar el código y ejecutarlo

\`\`\`sh
git clone https://github.com/JaviCeRodriguez/mate.git
cd mate
npm ci
npm run tauri dev
\`\`\`

Necesitás Node.js 22 o superior, Rust estable y los requisitos nativos de tu sistema operativo. La aplicación de escritorio permite seleccionar una carpeta, editar y guardar archivos de texto.

## Agentes

La autenticación corresponde a la CLI oficial que instales. Mate no te pide tokens privados ni incluye binarios propietarios. ${sessionAlpha ? "Codex incorpora sesiones estructuradas sobre su CLI, permisos explícitos y seguimiento de mensajes. El terminal interactivo de Claude Code es experimental; una prueba de Codex autenticado de solo lectura pasó por el backend Rust. Aún faltan pruebas de la interfaz nativa, permisos reales y reanudación de sesiones; Claude Code sigue sin validación autenticada." : "Codex tiene un adaptador inicial de solo lectura; las sesiones estructuradas y la integración de Claude Code siguen en desarrollo."}

## Participar

El repositorio es público y la licencia es MIT. Podés seguir el [roadmap](ROADMAP.md), leer el [modelo de seguridad](SECURITY.md) o revisar la [guía para contribuir](CONTRIBUTING.md).

Los bots proactivos son una idea futura: deberían activarse de manera explícita, operar dentro de un alcance local definido y requerir revisión humana para realizar cambios.
`;
const overview = `<p>Mate is a local-first desktop Agent IDE, not yet a full traditional IDE. It brings the agent session and manual editing into the same native window, while leaving the provider login with you. Its alpha is being built in public.</p><div class="note"><h3>Development alpha</h3><p>Start with disposable workspaces. A native Windows build and smoke test are recorded; CI also targets macOS and Linux. Provider entitlement, native UI on every platform and production-ready releases are not claims this site makes.</p></div><h2 id="choose-your-path">Choose your path</h2><div class="docs-index-grid">${sections
  .filter((s) => s.slug && s.slug !== "es")
  .map(
    (s) =>
      '<a href="' +
      url(docPath(s.slug)) +
      '"><strong>' +
      escape(s.title) +
      "</strong><span>" +
      escape(s.desc) +
      "</span></a>",
  )
  .join(
    "",
  )}</div><h2 id="en-espanol">En español</h2><p>Mate es un proyecto argentino de código abierto. <a href="${url("docs/es/")}">Leé el inicio rápido en español.</a></p>`;
function docsNav(current) {
  let out = "",
    last = "";
  for (const section of sections) {
    if (section.group !== last) {
      out += '<li class="group">' + escape(section.group) + "</li>";
      last = section.group;
    }
    out +=
      '<li><a href="' +
      url(docPath(section.slug)) +
      '"' +
      (current === section.slug ? ' aria-current="page"' : "") +
      ">" +
      escape(section.title) +
      "</a></li>";
  }
  return out;
}
async function doc(section) {
  const current = section.slug;
  const nav = docsNav(current);
  let body, headings;
  if (current === "") {
    body = overview;
    headings = [
      { id: "choose-your-path", title: "Choose your path", level: 2 },
      { id: "en-espanol", title: "En español", level: 2 },
    ];
  } else {
    const source = section.source
      ? await readFile(join(repoDir, section.source), "utf8")
      : current === "getting-started"
        ? gettingStarted
        : current === "editing"
          ? editing
          : spanish;
    ({ html: body, headings } = markdown(
      source,
      section.source || "README.md",
    ));
    if (current === "design-system") {
      body = '<h2 id="semantic-colors">Semantic colors</h2><p>Change the theme above to inspect the same palette used by Mate. Each color names its role instead of a fixed light/dark value.</p><div class="token-grid">' +
        [["bg","Canvas"],["surface","Surface"],["accent","Primary"],["link","Links / info"],["warning","Warning"],["danger","Danger"],["accent-soft","Selection / soft"],["line","Border"]].map(([token,label]) => '<div class="token-swatch"><i aria-hidden="true" style="background:var(--mate-' + token + ')"></i><div><strong>' + label + '</strong><code>--mate-' + token + '</code></div></div>').join("") +
        '</div>' + body;
      headings.unshift({id:"semantic-colors",title:"Semantic colors",level:2});
    }
    if (current === "architecture") {
      body =
        '<ol class="arch-flow" aria-label="Architecture flow"><li><strong>React / CodeMirror</strong><p>Native WebView interface, manually edit and view files.</p></li><li><strong>Typed Tauri IPC</strong><p>Explicit native command boundary.</p></li><li><strong>Rust core</strong><p>Selected workspace operations and provider process management.</p></li><li><strong>Installed CLI</strong><p>Official provider controls its own authentication and permissions.</p></li></ol>' +
        body;
    }
    if (
      current === "roadmap" &&
      !source.includes("M4 - Proactive local bots")
    ) {
      body +=
        '<h2 id="future-bots">Future · Proactive bots</h2><p>Possible local opt-in checks triggered by a schedule or local event. Start from a defined read-only scope, surface findings and proposed changes, require explicit human review for writes, and offer pause and stop controls. No auto-spending or automatic external actions. This is an exploration, not a shipped feature.</p>';
      headings.push({
        id: "future-bots",
        title: "Future · Proactive bots",
        level: 2,
      });
    }
    if (current === "verification")
      body +=
        '<p>Live CI: <a href="' +
        repo +
        '/actions">GitHub Actions</a>. The <a href="' +
        run +
        '">initial recorded run</a> passed the macOS (ARM/Intel) and Linux jobs; Windows local native build passed while the Windows CI job had a format-check failure. Consult the latest CI before treating results as current.</p>';
  }
  if (section.source)
    body +=
      '<p class="doc-source">Source: <a href="' +
      github(section.source) +
      '">' +
      escape(section.source) +
      "</a>. This page is generated from the committed repository document.</p>";
  const toc = headings
    .filter((h) => h.level === 2)
    .map(
      (h) =>
        '<li><a href="#' + escape(h.id) + '">' + escape(h.title) + "</a></li>",
    )
    .join("");
  const index = sections.indexOf(section),
    previous = sections[index - 1],
    next = sections[index + 1];
  const pager =
    '<nav class="doc-pager" aria-label="Documentation pagination">' +
    (previous
      ? '<a href="' +
        url(docPath(previous.slug)) +
        '"><small>Previous</small>' +
        escape(previous.title) +
        "</a>"
      : "") +
    (next
      ? '<a href="' +
        url(docPath(next.slug)) +
        '"><small>Next</small>' +
        escape(next.title) +
        "</a>"
      : "") +
    "</nav>";
  const main =
    '<main id="main" class="shell docs-layout"><aside class="docs-nav"><h2>Documentation</h2><nav aria-label="Documentation"><ul>' +
    nav +
    '</ul></nav></aside><details class="doc-mobile"><summary>Documentation · ' +
    escape(section.title) +
    '</summary><nav aria-label="Documentation mobile"><ul>' +
    nav +
    '</ul></nav></details><article class="doc-article"><p class="crumb"><a href="' +
    url("") +
    '">Home</a> / <a href="' +
    url("docs/") +
    '">Docs</a> / ' +
    escape(section.title) +
    "</p><h1>" +
    escape(section.title) +
    '</h1><p class="intro">' +
    escape(section.desc) +
    "</p>" +
    body +
    pager +
    "</article>" +
    (toc
      ? '<aside class="doc-toc"><nav aria-label="On this page"><strong>On this page</strong><ul>' +
        toc +
        "</ul></nav></aside>"
      : "") +
    "</main>";
  const path = docPath(current);
  await output(
    path,
    render({
      title: section.title + " — Mate Docs",
      description: section.desc,
      path,
      main,
      current: "docs",
    }),
  );
}
async function output(path, content) {
  const target = join(out, path, "index.html");
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, content, "utf8");
}

await mkdir(out, { recursive: true });
await cp(join(here, "public"), out, { recursive: true });
await copyFile(join(repoDir, "design-system", "tokens.css"), join(out, "tokens.css"));
await copyFile(join(repoDir, "design-system", "mate.svg"), join(out, "favicon.svg"));
await copyFile(join(repoDir, "screenshots", "mate-workspace-light.png"), join(out, "mate-workspace-light.png"));
await copyFile(
  join(repoDir, "screenshots", "mate-workspace.png"),
  join(out, "mate-workspace.png"),
);
await output(
  "",
  render({
    title: "Mate — Your code. Your Mate.",
    description:
      "Open-source local-first Agent IDE made in Argentina. Coding-agent sessions and manual file editing in one desktop workspace. Tauri, Rust, React and CodeMirror.",
    path: "",
    main: home(),
  }),
);
for (const section of sections) await doc(section);
await writeFile(join(out, ".nojekyll"), "");
await writeFile(
  join(out, "robots.txt"),
  "User-agent: *\nAllow: /\nSitemap: " + absolute("sitemap.xml") + "\n",
);
const paths = ["", ...sections.map((s) => docPath(s.slug))];
await writeFile(
  join(out, "sitemap.xml"),
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    paths
      .map((path) => "<url><loc>" + escape(absolute(path)) + "</loc></url>")
      .join("") +
    "</urlset>",
);
console.log(
  "Mate: generated " +
    paths.length +
    " pages at " +
    base +
    " (static HTML/CSS, no dependencies).",
);
