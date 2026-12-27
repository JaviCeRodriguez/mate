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
  12,
  "Expected landing plus eleven documentation routes",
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
assert.ok((await stat(join(dist, "mate-workspace.png"))).size > 10000);
await access(join(dist, ".nojekyll"));
await access(join(dist, "sitemap.xml"));
console.log(
  "Verified " +
    files.length +
    " pages, " +
    links +
    " internal links/assets and anchors, local resources, factual status markers, and reduced motion styles.",
);
