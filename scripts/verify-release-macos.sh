#!/usr/bin/env bash
set -euo pipefail
shopt -s nullglob
images=(src-tauri/target/"$NATIVE_TARGET"/release/bundle/dmg/*.dmg)
test "${#images[@]}" = 1
image="${images[0]}"
test -s "$image"
[[ "$(basename "$image")" == *"$VERSION"* ]]
hdiutil verify "$image"
mnt=$(mktemp -d)
mounted=0
smoke_pid=
copy_dir=
cleanup() {
  if [[ -n "$smoke_pid" ]]; then
    kill "$smoke_pid" 2>/dev/null || true
    wait "$smoke_pid" 2>/dev/null || true
  fi
  if [[ "$mounted" = 1 ]]; then hdiutil detach "$mnt" -quiet || true; fi
  if [[ -n "$copy_dir" ]]; then rm -rf "$copy_dir"; fi
  rmdir "$mnt" || true
}
trap cleanup EXIT
hdiutil attach -readonly -nobrowse -mountpoint "$mnt" "$image"
mounted=1
app="$mnt/Mate.app"
test -d "$app"
exe="$app/Contents/MacOS/mate"
test -x "$exe"
expected="$ASSET_ARCH"
[[ "$expected" = "x64" ]] && expected=x86_64
test "$(lipo -archs "$exe")" = "$expected"
codesign --verify --deep --strict --verbose=2 "$app"
codesign -dv --verbose=4 "$app" 2>&1 | grep -F 'Signature=adhoc'
short=$(/usr/libexec/PlistBuddy -c 'Print CFBundleShortVersionString' "$app/Contents/Info.plist")
[[ "$short" = "$VERSION" || "$short" = "${VERSION%%-*}" ]]
test -z "$(find "$app" -type f \( -name codex -o -name claude -o -name '.env*' -o -name '*.pem' -o -name '*.key' \) -print)"
copy_dir=$(mktemp -d)
cp -R "$app" "$copy_dir/Mate.app"
copied_app="$copy_dir/Mate.app"
codesign --verify --deep --strict --verbose=2 "$copied_app"
copied_exe="$copied_app/Contents/MacOS/mate"
"$copied_exe" >"$copy_dir/smoke.log" 2>&1 &
smoke_pid=$!
sleep 6
if ! kill -0 "$smoke_pid" 2>/dev/null; then
  cat "$copy_dir/smoke.log" >&2
  echo 'Copied Mate.app exited before the six-second smoke window (check dyld output above).' >&2
  exit 1
fi
kill "$smoke_pid"
wait "$smoke_pid" 2>/dev/null || true
smoke_pid=
if grep -E 'dyld\[|Library not loaded|Symbol not found' "$copy_dir/smoke.log"; then
  echo 'dyld error in macOS smoke test.' >&2
  exit 1
fi
mkdir -p release-assets
cp "$image" "release-assets/Mate-$VERSION-macos-$ASSET_ARCH.dmg"
echo "Verified $expected Mach-O, ad-hoc signature, bundle version $short, mounted DMG and six-second copied-app launch."
