#!/usr/bin/env bash
# Build an installable Android 2 preview. Never accept signing passwords in arguments.
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
cd "$root/apps/android/runtime"
: "${ANDROID_HOME:?Set ANDROID_HOME}"
: "${KEYSTORE_PATH:?Set KEYSTORE_PATH to an absolute path}"
: "${KEY_ALIAS:?Set KEY_ALIAS}"
: "${STORE_PASSWORD_FILE:?Set STORE_PASSWORD_FILE to an absolute path}"
tools="$ANDROID_HOME/build-tools/${BUILD_TOOLS_VERSION:-36.0.0}"
dest="${OUTPUT_DIRECTORY:-$root/output/android-release}"
command -v cargo-ndk >/dev/null
mkdir -p "$dest"
gradle_cmd="${GRADLE:-./gradlew}"
"$gradle_cmd" --no-daemon --max-workers=5 --no-configuration-cache :app:testDebugUnitTest :app:lintRelease :app:assembleRelease
unsigned=app/build/outputs/apk/release/app-release-unsigned.apk
for abi in arm64-v8a x86_64; do
  unzip -tq "$unsigned" "lib/$abi/libghostnshell_ffi.so" >/dev/null
done
if "$tools/aapt" dump badging "$unsigned" | grep '^application-debuggable'; then
  echo "Unexpected debuggable build" >&2
  exit 1
fi
version=$("$tools/aapt" dump badging "$unsigned" | sed -n "s/^package: .*versionName='\([^']*\)'.*/\1/p")
apk="GhostShell-${version:?Missing version}-android.apk"
"$tools/zipalign" -c -P 16 4 "$unsigned"
set --
if [ -n "${KEY_PASSWORD_FILE:-}" ] && [ "$KEY_PASSWORD_FILE" != "$STORE_PASSWORD_FILE" ]; then
  set -- --key-pass "file:$KEY_PASSWORD_FILE"
fi
"$tools/apksigner" sign --ks "$KEYSTORE_PATH" --ks-key-alias "$KEY_ALIAS" \
  --ks-pass "file:$STORE_PASSWORD_FILE" "$@" \
  --v4-signing-enabled false --out "$dest/$apk" "$unsigned"
"$tools/apksigner" verify --verbose --print-certs "$dest/$apk"
cd "$dest"
shasum -a 256 "$apk" > "$apk.sha256"
shasum -a 256 -c "$apk.sha256"
