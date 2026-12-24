#!/usr/bin/env bash
set -euo pipefail

# Build and install a native macOS /Applications/GhostShell.app wrapper
# backed by Electron 35.7.5 and linked live to apps/desktop/main.js,
# then register it with LaunchServices and Spotlight.

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DESKTOP_DIR="$REPO_ROOT/apps/desktop"
ELECTRON_APP="$DESKTOP_DIR/node_modules/electron/dist/Electron.app"
SOURCE_ICON="$REPO_ROOT/apps/android/app/src/main/res/drawable/ic_ghostshell_logo.png"
TARGET_APP="/Applications/GhostShell.app"
BUNDLE_ID="com.ghostshell.oss.desktop"
APP_NAME="GhostShell"
APP_VERSION="1.0.0"

if [[ ! -d "$ELECTRON_APP" ]]; then
  echo "ERROR: Electron.app not found at: $ELECTRON_APP" >&2
  echo "Run 'npm install' inside '$DESKTOP_DIR' first." >&2
  exit 1
fi

if [[ ! -f "$SOURCE_ICON" ]]; then
  echo "ERROR: Source icon not found at: $SOURCE_ICON" >&2
  exit 1
fi

BUILD_DIR="$(mktemp -d)"
trap 'rm -rf "$BUILD_DIR"' EXIT

# The native tracker is also bundled by tools/release/package-desktop.py.
# Source checkouts without Swift retain the JavaScript window query.
if command -v swiftc >/dev/null && swiftc -O "$DESKTOP_DIR/host/window_play.swift" -o "$BUILD_DIR/window-play"; then
  install -m 755 "$BUILD_DIR/window-play" "$DESKTOP_DIR/host/window-play"
fi

ICON_1024="$BUILD_DIR/icon_1024.png"
ICONSET_DIR="$BUILD_DIR/AppIcon.iconset"
ICNS_PATH="$BUILD_DIR/AppIcon.icns"
STAGE_APP="$BUILD_DIR/${APP_NAME}.app"

echo "[GhostShell macOS] Rendering 1024x1024 macOS squircle icon..."
SOURCE_ICON_PATH="$SOURCE_ICON" OUT_PNG_PATH="$ICON_1024" swift - <<'SWIFT'
import AppKit
import CoreGraphics
import Foundation

let env = ProcessInfo.processInfo.environment
guard let srcPath = env["SOURCE_ICON_PATH"],
      let outPath = env["OUT_PNG_PATH"],
      let srcImage = NSImage(contentsOfFile: srcPath) else {
  fputs("Failed to load source icon.\n", stderr)
  exit(1)
}

var proposedRect = CGRect(origin: .zero, size: srcImage.size)
guard let srcCG = srcImage.cgImage(forProposedRect: &proposedRect, context: nil, hints: nil) else {
  fputs("Failed to extract CGImage from source icon.\n", stderr)
  exit(1)
}

let canvasSize = 1024
let colorSpace = CGColorSpaceCreateDeviceRGB()
guard let ctx = CGContext(
  data: nil,
  width: canvasSize,
  height: canvasSize,
  bitsPerComponent: 8,
  bytesPerRow: 0,
  space: colorSpace,
  bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
) else {
  fputs("Failed to create CGContext.\n", stderr)
  exit(1)
}

ctx.interpolationQuality = .high
ctx.setAllowsAntialiasing(true)
ctx.setShouldAntialias(true)

let squircleRect = CGRect(x: 100, y: 100, width: 824, height: 824)
let squirclePath = CGPath(
  roundedRect: squircleRect,
  cornerWidth: 185,
  cornerHeight: 185,
  transform: nil
)

// Subtle macOS HIG downward drop shadow behind the squircle
ctx.saveGState()
ctx.setShadow(
  offset: CGSize(width: 0, height: -10),
  blur: 18,
  color: CGColor(red: 0, green: 0, blue: 0, alpha: 0.28)
)
ctx.addPath(squirclePath)
ctx.setFillColor(CGColor(red: 0, green: 0, blue: 0, alpha: 1))
ctx.fillPath()
ctx.restoreGState()

// Clip to rounded squircle and draw the artwork
ctx.saveGState()
ctx.addPath(squirclePath)
ctx.clip()
ctx.draw(srcCG, in: squircleRect)
ctx.restoreGState()

guard let outCG = ctx.makeImage() else {
  fputs("Failed to make output CGImage.\n", stderr)
  exit(1)
}

let rep = NSBitmapImageRep(cgImage: outCG)
rep.size = NSSize(width: canvasSize, height: canvasSize)
guard let pngData = rep.representation(using: .png, properties: [:]) else {
  fputs("Failed to encode PNG data.\n", stderr)
  exit(1)
}

do {
  try pngData.write(to: URL(fileURLWithPath: outPath))
} catch {
  fputs("Failed to write PNG: \(error)\n", stderr)
  exit(1)
}
SWIFT

if [[ -n "${KEEP_ICON_PNG:-}" ]]; then
  mkdir -p "$(dirname "$KEEP_ICON_PNG")"
  cp "$ICON_1024" "$KEEP_ICON_PNG"
fi

echo "[GhostShell macOS] Compiling AppIcon.icns..."
mkdir -p "$ICONSET_DIR"
sips -z 16 16     "$ICON_1024" --out "$ICONSET_DIR/icon_16x16.png" >/dev/null
sips -z 32 32     "$ICON_1024" --out "$ICONSET_DIR/icon_16x16@2x.png" >/dev/null
sips -z 32 32     "$ICON_1024" --out "$ICONSET_DIR/icon_32x32.png" >/dev/null
sips -z 64 64     "$ICON_1024" --out "$ICONSET_DIR/icon_32x32@2x.png" >/dev/null
sips -z 128 128   "$ICON_1024" --out "$ICONSET_DIR/icon_128x128.png" >/dev/null
sips -z 256 256   "$ICON_1024" --out "$ICONSET_DIR/icon_128x128@2x.png" >/dev/null
sips -z 256 256   "$ICON_1024" --out "$ICONSET_DIR/icon_256x256.png" >/dev/null
sips -z 512 512   "$ICON_1024" --out "$ICONSET_DIR/icon_256x256@2x.png" >/dev/null
sips -z 512 512   "$ICON_1024" --out "$ICONSET_DIR/icon_512x512.png" >/dev/null
cp "$ICON_1024"   "$ICONSET_DIR/icon_512x512@2x.png"
iconutil -c icns "$ICONSET_DIR" -o "$ICNS_PATH"

echo "[GhostShell macOS] Cloning and rebranding Electron.app..."
ditto "$ELECTRON_APP" "$STAGE_APP"

mv "$STAGE_APP/Contents/MacOS/Electron" "$STAGE_APP/Contents/MacOS/$APP_NAME"

INFO_PLIST="$STAGE_APP/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Set :CFBundleName $APP_NAME" "$INFO_PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleDisplayName $APP_NAME" "$INFO_PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleExecutable $APP_NAME" "$INFO_PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier $BUNDLE_ID" "$INFO_PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleIconFile AppIcon.icns" "$INFO_PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString $APP_VERSION" "$INFO_PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleVersion $APP_VERSION" "$INFO_PLIST"
/usr/libexec/PlistBuddy -c "Set :LSApplicationCategoryType public.app-category.productivity" "$INFO_PLIST"
/usr/libexec/PlistBuddy -c "Delete :ElectronAsarIntegrity" "$INFO_PLIST" 2>/dev/null || true

FRAMEWORKS_DIR="$STAGE_APP/Contents/Frameworks"
rename_helper() {
  local suffix="$1"
  local id_suffix="$2"
  local src_bundle="$FRAMEWORKS_DIR/Electron Helper${suffix}.app"
  local dst_bundle="$FRAMEWORKS_DIR/${APP_NAME} Helper${suffix}.app"
  if [[ ! -d "$src_bundle" ]]; then
    return 0
  fi
  mv "$src_bundle" "$dst_bundle"
  mv "$dst_bundle/Contents/MacOS/Electron Helper${suffix}" \
     "$dst_bundle/Contents/MacOS/${APP_NAME} Helper${suffix}"
  local helper_plist="$dst_bundle/Contents/Info.plist"
  /usr/libexec/PlistBuddy -c "Set :CFBundleName ${APP_NAME} Helper${suffix}" "$helper_plist"
  /usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier ${BUNDLE_ID}.${id_suffix}" "$helper_plist"
  /usr/libexec/PlistBuddy -c "Set :CFBundleExecutable ${APP_NAME} Helper${suffix}" "$helper_plist" 2>/dev/null \
    || /usr/libexec/PlistBuddy -c "Add :CFBundleExecutable string ${APP_NAME} Helper${suffix}" "$helper_plist"
}

rename_helper "" "helper"
rename_helper " (GPU)" "helper.gpu"
rename_helper " (Plugin)" "helper.plugin"
rename_helper " (Renderer)" "helper.renderer"

rm -f "$STAGE_APP/Contents/Resources/default_app.asar"
rm -f "$STAGE_APP/Contents/Resources/electron.icns"
cp "$ICNS_PATH" "$STAGE_APP/Contents/Resources/AppIcon.icns"

APP_RES_DIR="$STAGE_APP/Contents/Resources/app"
mkdir -p "$APP_RES_DIR"
cat > "$APP_RES_DIR/package.json" <<JSON
{
  "name": "ghostshell-electron",
  "version": "${APP_VERSION}",
  "main": "launcher.js"
}
JSON

node "$REPO_ROOT/scripts/build-runtime.cjs"
REPO_APP_JSON="$(DESKTOP_DIR="$REPO_ROOT/apps/desktop" node -e 'console.log(JSON.stringify(process.env.DESKTOP_DIR))')"
cat > "$APP_RES_DIR/launcher.js" <<JS
const path = require('path');
const repoAppDir = ${REPO_APP_JSON};
const extraPaths = ['/opt/homebrew/bin', '/usr/local/bin'];
const curPath = (process.env.PATH || '/usr/bin:/bin:/usr/sbin:/sbin').split(':');
for (const p of extraPaths) {
  if (!curPath.includes(p)) curPath.unshift(p);
}
process.env.PATH = curPath.join(':');
process.chdir(repoAppDir);
require(path.join(repoAppDir, 'main.js'));
JS

echo "[GhostShell macOS] Code-signing bundle..."
codesign --force --deep --sign - "$STAGE_APP"
codesign --verify --deep --strict "$STAGE_APP"

echo "[GhostShell macOS] Installing to $TARGET_APP..."
rm -rf "$TARGET_APP"
mv "$STAGE_APP" "$TARGET_APP"
xattr -dr com.apple.quarantine "$TARGET_APP" 2>/dev/null || true

LSREGISTER="/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"
if [[ -x "$LSREGISTER" ]]; then
  "$LSREGISTER" -f "$TARGET_APP"
fi
mdimport "$TARGET_APP"

echo "[GhostShell macOS] Installed and indexed: $TARGET_APP"
