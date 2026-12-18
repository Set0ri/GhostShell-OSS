#!/bin/bash
# Called by the app target only. Build exactly the architectures this destination uses.
set -euo pipefail
export PATH="$HOME/.cargo/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
cd "$SRCROOT/../.."
export CARGO_TARGET_DIR="$DERIVED_FILE_DIR/cargo"
mkdir -p "$CARGO_TARGET_DIR"
archives=()
for arch in $ARCHS; do
  case "$PLATFORM_NAME-$arch" in
    iphoneos-arm64) target=aarch64-apple-ios ;;
    iphonesimulator-arm64) target=aarch64-apple-ios-sim ;;
    iphonesimulator-x86_64) target=x86_64-apple-ios ;;
    *) echo "Unsupported iOS destination $PLATFORM_NAME-$arch" >&2; exit 1 ;;
  esac
  cargo rustc --manifest-path engine/Cargo.toml --release --locked --target "$target" \
    -p ghostnshell-ffi --lib --crate-type staticlib
  archives+=("$CARGO_TARGET_DIR/$target/release/libghostnshell_ffi.a")
done
xcrun lipo -create "${archives[@]}" -output "$DERIVED_FILE_DIR/libghostnshell_ffi.a"
