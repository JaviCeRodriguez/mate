export function diffArgs(branch, allowed) {
  if (!allowed.includes(branch) || !branch || branch.startsWith("-") || branch.includes("..")) throw new Error("Elegí una rama local de la lista.");
  return ["diff", "--no-ext-diff", "--no-textconv", "--unified=3", branch, "--"];
}
