export function diffArgs(branch, allowed) {
  if (!allowed.includes(branch) || !branch || branch.startsWith("-") || branch.includes("..")) throw new Error("Choose a listed local branch.");
  return ["diff", "--no-ext-diff", "--no-textconv", "--unified=3", branch, "--"];
}

export function listArgs(branch, allowed, format) {
  const base = diffArgs(branch, allowed);
  if (format !== "name-status" && format !== "numstat") throw new Error("Invalid diff format.");
  return ["diff", "--no-ext-diff", "--no-textconv", `--${format}`, "-z", ...base.slice(4)];
}

export function fileDiffArgs(branch, path, allowedBranches, allowedPaths) {
  if (!allowedPaths.includes(path) || !path || path.includes("\0")) throw new Error("Choose a listed file.");
  return [...diffArgs(branch, allowedBranches), path];
}
