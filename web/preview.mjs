import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
const dir = fileURLToPath(new URL("./dist/", import.meta.url));
const root = resolve(dir);
const base = process.env.SITE_BASE || (process.env.VERCEL === "1" ? "/" : "/mate/");
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".txt": "text/plain; charset=utf-8",
};
createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    if (!pathname.startsWith(base)) {
      res.writeHead(302, { Location: base });
      res.end();
      return;
    }
    let target = resolve(root, pathname.slice(base.length));
    if (!target.startsWith(root + sep) && target !== root) {
      res.writeHead(403);
      res.end();
      return;
    }
    if ((await stat(target)).isDirectory()) {
      if (!pathname.endsWith("/")) {
        res.writeHead(308, { Location: pathname + "/" });
        res.end();
        return;
      }
      target = resolve(target, "index.html");
    }
    const body = await readFile(target);
    res.writeHead(200, {
      "Content-Type": types[extname(target)] || "application/octet-stream",
    });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
  }
}).listen(Number(process.env.PORT || 4180), "127.0.0.1", () =>
  console.log(
    "Mate site http://127.0.0.1:" + (process.env.PORT || 4180) + base,
  ),
);
