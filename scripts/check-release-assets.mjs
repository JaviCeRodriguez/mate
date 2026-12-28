import assert from "node:assert/strict";
import { statSync, readFileSync } from "node:fs";
const [v, record] = process.argv.slice(2);
const expected = [
  "Mate-" + v + "-windows-x64-setup.exe",
  "Mate-" + v + "-macos-arm64.dmg",
  "Mate-" + v + "-macos-x64.dmg",
  "Mate-" + v + "-linux-x64.deb",
  "Mate-" + v + "-linux-x64.AppImage",
  "SHA256SUMS.txt",
].sort();
const release = JSON.parse(readFileSync(record, "utf8"));
assert.equal(release.isDraft, true);
assert.deepEqual(release.assets.map((a) => a.name).sort(), expected);
for (const a of release.assets) {
  assert.equal(a.size, statSync(a.name).size);
  assert(a.size > 0);
}
console.log("All six draft release assets match local sizes.");
