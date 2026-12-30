// The log framing and ref parsing are adapted from rabeeh-ta/herdr-git-graph (MIT).
export const READ = ["--no-optional-locks", "-c", "core.fsmonitor=false", "-c", "diff.autoRefreshIndex=false"];
const FORMAT = "%H%x00%P%x00%an%x00%aI%x00%D%x00%s";
const hashOk = (value) => /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(value ?? "");

export function logArgs(limit = 100) {
  const count = Math.max(1, Math.min(300, Math.trunc(limit)));
  return [...READ, "log", "-z", "--branches", "--tags", "--remotes", "--ignore-missing", "HEAD", "--date-order", "--decorate=full", `-n${count}`, `--format=${FORMAT}`];
}

function parseRefs(text) {
  return text ? text.split(", ").map((ref) => ref.replace(/^HEAD -> /, "").replace(/^tag: /, "").replace(/^refs\/(heads|remotes|tags)\//, "")).filter(Boolean) : [];
}

export function parseLog(text) {
  if (!text) return [];
  const fields = text.split("\0");
  if (fields.pop() !== "" || fields.length % 6 !== 0) throw new Error("Historial Git con formato inválido");
  const commits = [];
  for (let i = 0; i < fields.length; i += 6) {
    const [hash, parentText, author, date, refs, subject] = fields.slice(i, i + 6);
    const parents = parentText ? parentText.split(" ") : [];
    if (!hashOk(hash) || !parents.every(hashOk) || !Number.isFinite(Date.parse(date))) throw new Error("Commit Git inválido");
    commits.push({ hash, parents, author, date, refs: parseRefs(refs), subject });
  }
  return commits;
}

export function commitUrl(remote, hash) {
  if (!hashOk(hash)) return null;
  const input = (remote ?? "").trim();
  const match = /^https:\/\/(github\.com|gitlab\.com|bitbucket\.org)\/([^?#]+)$/i.exec(input)
    ?? /^git@(github\.com|gitlab\.com|bitbucket\.org):([^?#]+)$/i.exec(input)
    ?? /^ssh:\/\/git@(github\.com|gitlab\.com|bitbucket\.org)\/([^?#]+)$/i.exec(input);
  if (!match) return null;
  const host = match[1].toLowerCase();
  const path = match[2].replace(/\.git\/?$/i, "").replace(/\/$/, "");
  const parts = path.split("/");
  if (parts.length < 2 || parts.some((part) => !/^[A-Za-z0-9._-]+$/.test(part) || part === "." || part === "..")) return null;
  const suffix = host === "gitlab.com" ? "/-/commit/" : host === "bitbucket.org" ? "/commits/" : "/commit/";
  return `https://${host}/${parts.join("/")}${suffix}${hash}`;
}
