#!/usr/bin/env bash
set -euo pipefail
trap 'echo "Linux package verification failed at line $LINENO" >&2' ERR
shopt -s nullglob
debs=(src-tauri/target/"$NATIVE_TARGET"/release/bundle/deb/*.deb)
images=(src-tauri/target/"$NATIVE_TARGET"/release/bundle/appimage/*.AppImage)
test "${#debs[@]}" = 1
test "${#images[@]}" = 1
deb="${debs[0]}"
image="${images[0]}"
test -s "$deb"
test -s "$image"
test "$(dpkg-deb --field "$deb" Architecture)" = amd64
deb_version=$(dpkg-deb --field "$deb" Version)
echo "Debian version: $deb_version"
test "${deb_version//\~/-}" = "$VERSION"
dpkg-deb --contents "$deb" | grep -F '/usr/bin/' || true
dpkg-deb --contents "$deb" | grep -F '/usr/bin/mate' >/dev/null
file "$image"
file "$image" | grep -F 'x86-64' >/dev/null
native="src-tauri/target/$NATIVE_TARGET/release/mate"
test -x "$native"
file "$native"
file "$native" | grep -F 'x86-64' >/dev/null
mkdir -p release-assets
cp "$deb" "release-assets/Mate-$VERSION-linux-x64.deb"
cp "$image" "release-assets/Mate-$VERSION-linux-x64.AppImage"
echo "Verified amd64 Debian metadata, AppImage architecture and native ELF; GUI launch not exercised."
