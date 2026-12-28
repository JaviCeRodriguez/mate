import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
async function markdownFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.map((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? markdownFiles(path) : entry.name.endsWith(".md") ? [path] : [];
  }))).flat();
}

await mkdir(join(here, "public", "diagrams"), { recursive: true });
const files = [
  ...await markdownFiles(join(root, "docs")),
  ...(await readdir(root)).filter((name) => name.endsWith(".md")).map((name) => join(root, name))
];
for (const path of files) {
  const source = (await readFile(path, "utf8")).replace(/\r\n/g, "\n");
  for (const [, diagram] of source.matchAll(/^```mermaid[ \t]*\n([\s\S]*?)\n^```[ \t]*$/gm)) {
    const hash = createHash("sha256").update(diagram).digest("hex");
    const output = "public/diagrams/" + hash + ".svg";
    const run = spawnSync(process.platform === "win32" ? "npm.cmd" : "npm", [
      "exec", "--yes", "--package=@mermaid-js/mermaid-cli@11.12.0", "--", "mmdc",
      "-i", "-", "-o", output, "-c", "mermaid.config.json", "-b", "transparent",
      "-I", "mate-" + hash.slice(0, 12)
    ], { cwd: here, input: diagram, encoding: "utf8", shell: process.platform === "win32" });
    if (run.status !== 0) throw new Error(run.error?.message || run.stderr || "Mermaid render failed");
    console.log("Rendered", output);
  }
}
