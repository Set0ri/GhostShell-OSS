#!/bin/bash
# Compile the platform-independent checks with the macOS Swift toolchain.
set -euo pipefail
cd "$(dirname "$0")/../.."
python3 tools/release/prepare_starters.py
python3 tools/catalog/restore_growth.py
bundle="$(mktemp -d "${TMPDIR:-/tmp}/ghostshell-swift.XXXXXXXX")"
ln -s "$PWD/shared/shelldex" "$bundle/shelldex"
ln -s "$PWD/shared/android/prints" "$bundle/prints"
ln -s "$PWD/assets/characters" "$bundle/characters"
ln -s "$PWD/apps/desktop/renderer/assets/shelldex/still-worlds" "$bundle/still-worlds"

swiftc -parse apps/ios/GhostShell/*.swift apps/ios/{Styles,Wallpaper}/*.swift
swiftc -parse-as-library apps/ios/GhostShell/MobileGrowth.swift apps/ios/GhostShell/ShellDexCatalog.swift apps/ios/Tools/TestShellDexCatalog.swift -o "$bundle/catalog"
"$bundle/catalog" shared/shelldex/registry.json --check-bundle
swiftc -parse-as-library apps/ios/Styles/*.swift apps/ios/Tools/TestShellStyles.swift -o "$bundle/styles"
"$bundle/styles"
# Match the app's static link. Concurrent JNI and Cargo builds can replace the
# debug dylib while the Swift executable is starting.
export MACOSX_DEPLOYMENT_TARGET="${MACOSX_DEPLOYMENT_TARGET:-13.0}"
runtime="$PWD/engine/target/swift-checks"
cargo rustc --manifest-path engine/Cargo.toml --locked --lib -p ghostnshell-ffi \
  --target-dir "$runtime" --crate-type staticlib
swiftc -import-objc-header apps/ios/GhostShellRuntime.h -parse-as-library \
  apps/ios/GhostShell/PhysicalBehavior.swift apps/ios/Tools/TestPhysicalBehavior.swift \
  "$runtime/debug/libghostnshell_ffi.a" -framework Security -liconv -o "$bundle/behavior"
"$bundle/behavior"
swiftc -parse-as-library apps/ios/Shared/WidgetPlacement.swift apps/ios/Shared/WidgetCrossing.swift \
  apps/ios/Wallpaper/WallpaperMatch.swift apps/ios/Tools/TestWidgetPlacement.swift -o "$bundle/widgets"
"$bundle/widgets"
