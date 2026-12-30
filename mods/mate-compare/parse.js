const pathFromHeader = (line, prefix) => line === "/dev/null" ? null : line.startsWith(prefix) ? line.slice(prefix.length) : line;

export function parseDiff(output) {
  const files = [];
  let file = null;
  let hunk = null;
  let oldLine = 0;
  let newLine = 0;
  for (const line of String(output ?? "").split(/\r?\n/u)) {
    if (line.startsWith("diff --git ")) {
      file = { path: line.slice(line.lastIndexOf(" b/") + 3), status: "modified", added: 0, removed: 0, hunks: [] };
      files.push(file);
      hunk = null;
      continue;
    }
    if (!file) continue;
    if (!hunk && line.startsWith("+++ ")) { file.path = pathFromHeader(line.slice(4), "b/") || file.path; continue; }
    if (!hunk && line.startsWith("new file mode ")) { file.status = "added"; continue; }
    if (!hunk && line.startsWith("deleted file mode ")) { file.status = "deleted"; continue; }
    if (!hunk && line.startsWith("rename from ")) { file.status = "renamed"; continue; }
    if (!hunk && line.startsWith("Binary files ")) { file.status = "binary"; file.hunks.push({ header: "Binary file", lines: [] }); continue; }
    if (line.startsWith("@@ ")) {
      const match = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/u.exec(line);
      if (!match) continue;
      oldLine = Number(match[1]);
      newLine = Number(match[2]);
      hunk = { header: line, lines: [] };
      file.hunks.push(hunk);
      continue;
    }
    if (!hunk) continue;
    if (line.startsWith("\\ No newline")) continue;
    if (line.startsWith("+")) { hunk.lines.push({ kind: "added", old: null, current: newLine++, text: line.slice(1) }); file.added++; }
    else if (line.startsWith("-")) { hunk.lines.push({ kind: "removed", old: oldLine++, current: null, text: line.slice(1) }); file.removed++; }
    else if (line.startsWith(" ")) hunk.lines.push({ kind: "context", old: oldLine++, current: newLine++, text: line.slice(1) });
  }
  return files;
}

export function diffSummary(files) {
  return { files: files.length, added: files.reduce((n, file) => n + file.added, 0),
    removed: files.reduce((n, file) => n + file.removed, 0) };
}

export function parseNameStatus(output) {
  const parts = String(output ?? "").split("\0");
  const files = [];
  for (let i = 0; i < parts.length - 1;) {
    const status = parts[i++];
    if (!/^[ACDMRTUXB][0-9]*$/u.test(status)) break;
    const first = parts[i++];
    const path = status.startsWith("R") || status.startsWith("C") ? parts[i++] : first;
    if (!path) break;
    files.push({ path, status: ({ A: "added", D: "deleted", R: "renamed", C: "copied" })[status[0]] || "modified",
      added: 0, removed: 0, hunks: [] });
  }
  return files;
}

export function applyNumstat(files, output) {
  const byPath = new Map(files.map((file) => [file.path, file]));
  const parts = String(output ?? "").split("\0");
  for (let i = 0; i < parts.length - 1;) {
    const [added, removed, firstPath] = parts[i++].split("\t");
    let path = firstPath;
    if (!path) { i++; path = parts[i++]; }
    const file = byPath.get(path);
    if (file) { file.added = Number(added) || 0; file.removed = Number(removed) || 0; }
  }
  return files;
}
