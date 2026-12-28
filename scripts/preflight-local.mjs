import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const version = JSON.parse(readFileSync("package.json", "utf8")).version;
const windows = process.platform === "win32";
function run(program, args) {
  console.log(`\n> ${program} ${args.join(" ")}`);
  const npmCli = program === "npm" ? process.env.npm_execpath : null;
  const result = spawnSync(npmCli ? process.execPath : program, npmCli ? [npmCli, ...args] : args, {
    stdio: "inherit",
    shell: windows && program === "npm" && !npmCli,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}

run(process.execPath, ["scripts/check-release-version.mjs", version]);
run(process.execPath, ["scripts/test-release-assets.mjs"]);
run("npm", ["run", "format:check"]);
run("npm", ["test"]);
run("npm", ["run", "build"]);
run("npm", ["run", "test:e2e"]);
run("cargo", ["fmt", "--manifest-path", "src-tauri/Cargo.toml", "--", "--check"]);
run("cargo", ["test", "--locked", "--manifest-path", "src-tauri/Cargo.toml"]);
run("npm", ["audit", "--omit=dev", "--audit-level=moderate"]);
run("npm", ["--prefix", "web", "run", "build"]);
run("npm", ["--prefix", "web", "test"]);
const bundle = windows ? "nsis" : process.platform === "darwin" ? "dmg" : "deb,appimage";
run("npm", ["run", "tauri", "build", "--", "--bundles", bundle]);
console.log(`\nLocal ${process.platform} preflight passed for ${version}. Other OS bundles require those OSes.`);
