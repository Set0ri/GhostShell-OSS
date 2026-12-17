#!/bin/bash
# Run from any directory. Builds only the development app for Simulator.
set -euo pipefail
cd "$(dirname "$0")/.."

if ! command -v xcodegen >/dev/null; then
  echo "Install XcodeGen first. See ios/README.md." >&2
  exit 1
fi
if ! xcrun --sdk iphonesimulator --show-sdk-path >/dev/null 2>&1; then
  echo "Open the full Xcode app and install iOS platform support. See ios/README.md." >&2
  exit 1
fi

xcodegen generate --spec ios/project.yml
xcodebuild -project ios/GhostShell.xcodeproj -scheme GhostShell \
  -configuration Debug -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath ios/build build

app="ios/build/Build/Products/Debug-iphonesimulator/GhostShell.app"
test -x "$app/GhostShell"
for scene in coast roofs; do
  test -s "$app/labs/$scene.webp"
done
test -s "$app/prints/index.json"
test -x "$app/PlugIns/ShellWidgets.appex/ShellWidgets"
count=0
for source in assets/characters/*/idle.gif; do
  id=$(basename "$(dirname "$source")")
  cmp "$source" "$app/characters/$id/idle.gif"
  test -s "$app/Scenes/$id.mp4"
  test -s "$app/PlugIns/ShellWidgets.appex/portraits/$id.png"
  count=$((count + 1))
done
test "$count" -eq 13
printf 'Verified %d companions and both scenes in %s\n' "$count" "$app"
