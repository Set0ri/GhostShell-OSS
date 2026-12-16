#!/bin/bash
set -euo pipefail
device="$IPHONE"
app="$RUNNER_TEMP/shipped/GhostShell.app"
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
python3 - "$device" "$tr" "$dest" <<'PYTHON'
import subprocess as sp, sys, time, signal
device, tr, dest = sys.argv[1:]
job = sp.Popen(['xcrun','simctl','io',device,'recordVideo','--codec=h264','--force','takes/tour.mp4'],stdin=sp.DEVNULL)
try:
    with open('takes/timestamps.txt','w') as log:
        sp.run(['xcodebuild','test-without-building','-xctestrun',tr,'-destination',dest,'-parallel-testing-enabled','NO','-only-testing:Tour/Tour/testCompanions'],timeout=310,stdout=log,check=True)
finally:
    job.send_signal(signal.SIGINT)
    job.wait(timeout=30)
PYTHON
