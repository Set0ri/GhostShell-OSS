#!/bin/bash
# Run from any directory. Builds only the development app for Simulator.
set -euo pipefail
cd "$(dirname "$0")/../.."

if ! command -v xcodegen >/dev/null; then
  echo "Install XcodeGen first. See apps/ios/README.md." >&2
  exit 1
fi
if ! xcrun --sdk iphonesimulator --show-sdk-path >/dev/null 2>&1; then
  echo "Open the full Xcode app and install iOS platform support. See apps/ios/README.md." >&2
  exit 1
fi

python3 tools/release/prepare_starters.py
python3 tools/catalog/restore_growth.py
xcodegen generate --spec apps/ios/project.yml
xcodebuild -project apps/ios/GhostShell.xcodeproj -scheme GhostShell \
  -configuration Debug -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath apps/ios/build build

app="apps/ios/build/Build/Products/Debug-iphonesimulator/GhostShell.app"
test -x "$app/GhostShell"
for scene in coast roofs; do
  test -s "$app/labs/$scene.webp"
done
for plate in assets/cards/card-backs/*.{webp,png}; do
  cmp "$plate" "$app/card-backs/$(basename "$plate")"
done
test -s "$app/prints/index.json"
test -s "$app/prints/community.json"
test -s "$app/shelldex/panorama.json"
for clip in shared/shelldex/growth/*_hd/{*.gif,*/*.gif,*/*.webp}; do
  cmp "$clip" "$app/${clip#shared/}"
done
test -x "$app/PlugIns/ShellWidgets.appex/ShellWidgets"
count=0
for source in assets/characters/*/idle.gif; do
  id=$(basename "$(dirname "$source")")
  cmp "$source" "$app/characters/$id/idle.gif"
  test -s "$app/Scenes/$id.mp4"
  test -s "$app/PlugIns/ShellWidgets.appex/portraits/$id.png"
  count=$((count + 1))
done
test "$count" -eq 15
printf 'Verified %d companions and both scenes in %s\n' "$count" "$app"
