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
cleanup() {
  if [[ "$mounted" = 1 ]]; then hdiutil detach "$mnt" -quiet || true; fi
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
mkdir -p release-assets
cp "$image" "release-assets/Mate-$VERSION-macos-$ASSET_ARCH.dmg"
echo "Verified $expected Mach-O, ad-hoc signature, bundle version $short, readable DMG; GUI install not exercised."
