import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const version = "0.2.0-alpha.2";
const names = [
  `Mate-${version}-windows-x64-setup.exe`,
  `Mate-${version}-macos-arm64.dmg`,
  `Mate-${version}-macos-x64.dmg`,
  `Mate-${version}-linux-x64.deb`,
  `Mate-${version}-linux-x64.AppImage`,
  "SHA256SUMS.txt",
];
const folder = await mkdtemp(join(tmpdir(), "mate-release-check-"));
const script = fileURLToPath(new URL("./check-release-assets.mjs", import.meta.url));
function check() {
  return spawnSync(process.execPath, [script, version, "draft.json"], {
    cwd: folder,
    encoding: "utf8",
  });
}
try {
  for (const name of names) await writeFile(join(folder, name), "fixture");
  const assets = names.map((name) => ({ name, size: 7 }));
  await writeFile(join(folder, "draft.json"), JSON.stringify({ isDraft: true, assets }));
  assert.equal(check().status, 0, "complete draft must pass");
  await writeFile(join(folder, "draft.json"), JSON.stringify({ isDraft: true, assets: assets.slice(0, -2).concat(assets.at(-1)) }));
  assert.notEqual(check().status, 0, "missing Linux package must fail");
  await writeFile(join(folder, "draft.json"), JSON.stringify({ isDraft: false, assets }));
  assert.notEqual(check().status, 0, "published release must fail draft check");
} finally {
  assert.equal(dirname(resolve(folder)), resolve(tmpdir()));
  await rm(folder, { recursive: true, force: true });
}
console.log("Release asset gate accepts only the complete draft set.");
