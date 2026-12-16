#!/bin/bash
set -euo pipefail
mkdir -p takes
bundle=com.ghostshell.oss.companion
release=GhostShell-iOS-Simulator.zip
curl --silent --show-error --location --fail --retry 3 -o "$release" "https://github.com/Set0ri/GhostShell-OSS/releases/download/v2026.12.15/$release"
echo "40657216637bdd384ed0bce01c61b6dc78793480e5658d4c5a3ce1bd22705a1e  $release" | shasum -a 256 -c -
unzip -q "$release" -d "$RUNNER_TEMP/shipped"
app="$RUNNER_TEMP/shipped/GhostShell.app"
xcodebuild -version | tee takes/host.txt
device=$(xcrun simctl list devices available -j | python3 -c '
import json,sys,re
phones=[(tuple(map(int,re.findall(r"\d+",os))),"Pro" in phone["name"],"Max" not in phone["name"],phone["name"],phone["udid"],os)
 for os,items in json.load(sys.stdin)["devices"].items() if ".iOS-" in os
 for phone in items if phone["name"].startswith("iPhone")]
_,_,_,model,udid,runtime=max(phones)
print(model,runtime,file=sys.stderr)
with open("takes/host.txt","a") as f: print(model,runtime,file=f)
print(udid)')
xcrun simctl bootstatus "$device" -b
xcrun simctl install "$device" "$app"
xcrun simctl status_bar "$device" override --time 09:41 --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularBars 4 || true
xcrun simctl ui "$device" appearance light
record() {
  xcrun simctl io "$device" recordVideo --codec=h264 --force "takes/$1.mp4" &
  recorder=$!
  sleep 1
}
finish() {
  kill -INT "$recorder" || true
  wait "$recorder" || true
}
portrait() {
  xcrun simctl launch --terminate-running-process "$device" "$bundle" -shell "$1" -rooftop "$2"
  sleep 2.5
  xcrun simctl io "$device" screenshot "takes/$1.png"
  record "$1"
  sleep 5
  finish
  xcrun simctl terminate "$device" "$bundle" || true
}
portrait ghostshell NO
portrait orbi_pink YES
xcrun simctl ui "$device" appearance dark
portrait ignis YES
xcrun simctl ui "$device" appearance light
if ! command -v xcodegen >/dev/null; then HOMEBREW_NO_AUTO_UPDATE=1 brew install xcodegen; fi
ruby -ryaml -e '
spec = YAML.load_file("ios/project.yml")
spec["targets"]["Tour"]={"type"=>"bundle.ui-testing","platform"=>"iOS","sources"=>["Recording/Tour.swift"],"dependencies"=>[{"target"=>"GhostShell"}],"settings"=>{"base"=>{"TEST_TARGET_NAME"=>"GhostShell","SWIFT_VERSION"=>"5.0","PRODUCT_BUNDLE_IDENTIFIER"=>"com.ghostshell.oss.tour","GENERATE_INFOPLIST_FILE"=>"YES"}}}
spec["schemes"]["GhostShell"]["test"]={"targets"=>["Tour"]}
File.write("ios/tour.yml",spec.to_yaml)'
xcodegen generate --spec ios/tour.yml
dd="$RUNNER_TEMP/BuildTour"
dest="platform=iOS Simulator,id=$device"
xcodebuild -quiet build-for-testing -project ios/GhostShell.xcodeproj -scheme GhostShell -configuration Debug -destination "$dest" -derivedDataPath "$dd"
# Keep only the test driver from this build. Film the unmodified release binary.
products="$dd/Build/Products"
mv "$products/Debug-iphonesimulator/GhostShell.app" "$RUNNER_TEMP/TestBuild.app"
ditto "$app" "$products/Debug-iphonesimulator/GhostShell.app"
cmp "$app/GhostShell" "$products/Debug-iphonesimulator/GhostShell.app/GhostShell"
tr=$(find "$products" -name '*.xctestrun' | head -1)
record tour
trap finish EXIT
xcodebuild test-without-building -xctestrun "$tr" -destination "$dest" -parallel-testing-enabled NO -only-testing:Tour/Tour/testCompanions | tee "$RUNNER_TEMP/results.log"
sleep 1
finish
trap - EXIT
grep 'TOUR ' "$RUNNER_TEMP/results.log" > takes/timestamps.txt || true
ls -lh takes
