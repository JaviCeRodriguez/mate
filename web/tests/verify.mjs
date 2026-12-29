import assert from "node:assert/strict";
import { access, readFile, readdir, stat } from "node:fs/promises";
import { join, dirname, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const base = process.env.SITE_BASE || (process.env.VERCEL === "1" ? "/" : "/mate/");
async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return (
    await Promise.all(
      entries.map((e) =>
        e.isDirectory() ? walk(join(dir, e.name)) : join(dir, e.name),
      ),
    )
  ).flat();
}
const files = (await walk(dist)).filter((file) => file.endsWith(".html"));
assert.equal(
  files.length,
  15,
  "Expected landing plus fourteen documentation routes",
);
let links = 0;
for (const file of files) {
  const html = await readFile(file, "utf8");
  assert.equal(
    (html.match(/<main id="main"/g) || []).length,
    1,
    "Main landmark in " + file,
  );
  assert.equal(
    (html.match(/<h1(?:\s|>)/g) || []).length,
    1,
    "Single H1 in " + file,
  );
  assert.ok(html.includes("Skip to content"), "Skip link in " + file);
  assert.ok(html.includes('name="description"'), "Metadata in " + file);
  assert.ok(html.includes('rel="canonical"'), "Canonical URL in " + file);
  assert.ok(!/src="https?:/i.test(html), "No third-party requests in " + file);
  const page = relative(dist, file)
    .split(sep)
    .join("/")
    .replace(/index\.html$/, "");
  for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const href = match[1].replaceAll("&amp;", "&");
    if (/^https?:/i.test(href)) continue;
    const [path, hash] = href.split("#", 2);
    assert.ok(
      !path || path.startsWith(base),
      "Base URL escaped in " + file + ": " + href,
    );
    let target = join(dist, path ? path.slice(base.length) : page);
    const info = await stat(target);
    if (info.isDirectory()) target = join(target, "index.html");
    await access(target);
    if (hash && target.endsWith(".html")) {
      const body = await readFile(target, "utf8");
      assert.ok(
        body.includes('id="' + hash + '"'),
        "Anchor not found: " + href,
      );
    }
    links++;
  }
}
const css = await readFile(join(dist, "styles.css"), "utf8");
assert.match(css, /prefers-reduced-motion:\s*reduce/);
const home = await readFile(join(dist, "index.html"), "utf8");
assert.ok(home.includes("Browser fixture"));
assert.ok(home.includes("Future exploration"));
assert.ok(home.includes("Open-source development alpha"));
assert.ok((await stat(join(dist, "mate-workspace-dark.png"))).size > 10000);
assert.ok((await stat(join(dist, "mate-workspace-light.png"))).size > 10000);
assert.match(home, /id="theme-choice"/);
const tokens = await readFile(join(dist, "tokens.css"), "utf8");
assert.match(tokens, /data-theme="light"/);
assert.match(tokens, /data-theme="dark"/);
assert.match(tokens, /prefers-color-scheme: dark/);
await access(join(dist, ".nojekyll"));
await access(join(dist, "sitemap.xml"));
const architecture = await readFile(join(dist, "docs", "architecture", "index.html"), "utf8");
const figure = architecture.match(/<figure class="mermaid-figure">([\s\S]+?)<\/figure>/)?.[1];
assert.ok(figure, "Mermaid is a rendered figure");
const diagram = figure.match(/<img class="mermaid-image" src="([^"]+\.svg)" alt="([^"]+)"/);
assert.ok(diagram, "Mermaid image has meaningful alt text");
assert.match(diagram[2], /Rust core/);
const svg = await readFile(join(dist, diagram[1].slice(base.length)), "utf8");
assert.match(svg, /<svg[\s>]/);
assert.match(svg, /<title[^>]*>Mate native architecture<\/title>/);
assert.match(svg, /<desc[^>]*>React shell/);
assert.doesNotMatch(svg, /<script\b|<foreignObject\b|(?:href|src)="https?:/i);
assert.match(figure, /<details class="mermaid-source"><summary>View Mermaid source<\/summary>/);
assert.doesNotMatch(architecture.replace(/<details class="mermaid-source">[\s\S]*?<\/details>/g, ""), /<pre><code>flowchart LR/);
console.log(
  "Verified " +
    files.length +
    " pages, " +
    links +
    " internal links/assets and anchors, local resources, factual status markers, and reduced motion styles.",
);
