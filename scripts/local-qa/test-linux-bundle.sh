#!/usr/bin/env bash
set -euo pipefail

# Copy only the files needed for the build; never copy host credentials or .git.
tar -C /source --exclude='src-tauri/target' --exclude='.env*' \
  --exclude='.npmrc' --exclude='*.pem' --exclude='*.key' -cf - \
  package.json package-lock.json index.html tsconfig.json vite.config.ts src src-tauri \
  | tar -C /work -xf -
cd /work
lock_hash=$(sha256sum package-lock.json | cut -d' ' -f1)
if [[ ! -f node_modules/.mate-qa-lock-hash || $(cat node_modules/.mate-qa-lock-hash) != "$lock_hash" ]]; then
  npm ci --cache /root/.npm
  printf '%s' "$lock_hash" > node_modules/.mate-qa-lock-hash
fi
npm run tauri build -- --target x86_64-unknown-linux-gnu --bundles deb
shopt -s nullglob
debs=(src-tauri/target/x86_64-unknown-linux-gnu/release/bundle/deb/*.deb)
if [[ ${#debs[@]} -ne 1 ]]; then echo "Expected one .deb, found ${#debs[@]}." >&2; exit 1; fi
deb=${debs[0]}
apt-get update
apt-get install -y "./$deb"
package=$(dpkg-deb -f "$deb" Package)
exe=$(dpkg -L "$package" | grep -E '/(bin|lib)/mate$' | head -n 1)
if [[ -z "$exe" || ! -x "$exe" ]]; then echo "Installed Mate executable missing." >&2; exit 1; fi
loader_output=$(ldd "$exe")
if grep -F 'not found' <<<"$loader_output"; then echo 'Unresolved dynamic library dependency.' >&2; exit 1; fi
status=0
timeout --signal=TERM --kill-after=3s 6s xvfb-run -a "$exe" >/tmp/mate-gui-smoke.log 2>&1 || status=$?
if [[ $status -ne 124 ]]; then
  cat /tmp/mate-gui-smoke.log >&2
  echo "Mate GUI smoke exited before six seconds (status $status)." >&2
  exit 1
fi
if grep -E 'error while loading shared libraries|symbol lookup error' /tmp/mate-gui-smoke.log; then
  echo 'Dynamic loader error during GUI smoke.' >&2
  exit 1
fi
apt-get remove -y "$package"
if dpkg-query -W -f='${db:Status-Abbrev}' "$package" 2>/dev/null | grep -q '^ii'; then
  echo "Package remains installed: $package" >&2
  exit 1
fi
echo 'Linux Docker .deb build, install, ldd, GUI smoke and remove: PASS'
