"""Capture the native iPhone preview with the same XCUITests used to verify it."""
import json
import os
import plistlib
from pathlib import Path
import signal
import sys
import subprocess as sp
import time

sim = ['xcrun', 'simctl']
runtime = 'com.apple.CoreSimulator.SimRuntime.iOS-27-2'
model = 'iPhone 18 Pro'
if sys.argv[-1] == 'boot':
    devices = json.loads(sp.check_output(sim + ['list', 'devices', 'available', '-j'], timeout=230))['devices'][runtime]
    device = next((d['udid'] for d in devices if d['name'] == model), None)
    if not device:
        device = sp.check_output(sim + ['create', model, 'com.apple.CoreSimulator.SimDeviceType.iPhone-18-Pro', runtime], text=True, timeout=230).strip()
    with open(os.environ["GITHUB_ENV"], "a") as env:
        print(f"IPHONE={device}", file=env)
else:
    device = os.environ["IPHONE"]
out = Path('takes')
out.mkdir(exist_ok=True)
host = f'{model} · {runtime} · {os.getenv("GITHUB_SHA")}\n' + sp.check_output(['xcodebuild', '-version'], text=True, timeout=120)
print(host, flush=True)
(out / 'host.txt').write_text(host)
if sys.argv[-1] == 'boot':
    sp.check_output(sim + ['bootstatus', device, '-b'], timeout=465)
    print("Simulator booted", flush=True)
    try:
        sp.check_output(sim + ['status_bar', device, 'override', '--time', '09:41', '--batteryState', 'charged',
                               '--batteryLevel', '100', '--wifiBars', '3', '--cellularBars', '4'], timeout=160)
    except (sp.CalledProcessError, sp.TimeoutExpired):
        print('Using system time', flush=True)
    sys.exit(0)
products = Path(os.environ['RUNNER_TEMP']) / 'Tour/Build/Products'
tr = next(products.glob('*.xctestrun'))
app = products / 'Debug-iphonesimulator/GhostShell.app'
assert (app / 'prints/index.json').exists()
assert (app / 'PlugIns/ShellWidgets.appex/portraits/ghostshell.png').exists()
for shell_id, data in json.loads((app / 'prints/index.json').read_text()).items():
    assert (app / 'still-worlds' / (data['art'] + '.webp')).exists(), data['art']
    assert (app / 'Scenes' / (shell_id + '.mp4')).stat().st_size > 1000, shell_id
# The disposable simulator supplies the wallpaper test fixture, never a personal photo.
fixture = out / "springboard.png"
sp.run(sim + ["io", device, "screenshot", str(fixture)], check=True, timeout=60)
sp.run(sim + ["addmedia", device, str(fixture)], check=True, timeout=60)
print('Recording the simulator', flush=True)
job = sp.Popen(sim + ['io', device, 'recordVideo', '--codec=h264', '--force', str(out / 'tour.mp4')], stdin=sp.DEVNULL, stdout=sp.DEVNULL, stderr=sp.DEVNULL, start_new_session=True)
try:
    deadline = time.monotonic() + 100
    film = out / 'tour.mp4'
    while job.poll() is None and time.monotonic() < deadline:
        if film.exists() and film.stat().st_size > 0:
            break
        time.sleep(1)
    if job.poll() is not None:
        raise RuntimeError("Video writer exited before the tour")
    selection = []
    if "--wallpaper" in sys.argv:
        # Keep the pasteboard and springboard interaction test off personal devices.
        conf = plistlib.loads(tr.read_bytes())
        for configuration in conf["TestConfigurations"]:
            for target in configuration["TestTargets"]:
                target.setdefault("EnvironmentVariables", {})["GHOSTSHELL_WIDGET_TOUR"] = "1"
        tr = tr.with_name("Wallpaper.xctestrun")
        tr.write_bytes(plistlib.dumps(conf))
        selection = ["-only-testing:Tour/Tour/testWallpaperOnHomeScreen"]
    elif "--widgets" in sys.argv:
        selection = ["-only-testing:Tour/Tour/" + case for case in (
            "testHomeWidget", "testWallpaper", "testWidgetOnHomeScreen")]
    try:
        with (out / 'timestamps.txt').open('w') as log:
            result = sp.run(['xcodebuild', 'test-without-building', '-xctestrun', str(tr), '-destination',
                             'platform=iOS Simulator,id=' + device, '-parallel-testing-enabled', 'NO',
                             '-enableCodeCoverage', 'NO', *selection],
                            stdout=log, stderr=sp.STDOUT, timeout=860, start_new_session=True)
        result.check_returncode()
    finally:
        for line in (out / 'timestamps.txt').read_text().splitlines():
            if 'Test Case ' in line or 'error:' in line or 'Executed ' in line or 'skipped:' in line or 'Home icon positions' in line or 'Home widget tool bounds' in line:
                print(line[:300], flush=True)
finally:
    if job.poll() is None:
        job.send_signal(signal.SIGINT)
    if job.wait(timeout=70) != 0:
        raise RuntimeError("Simulator recording failed")
    assert (out / 'tour.mp4').stat().st_size > 50000
    # Keep the relevant system diagnostics in the same encrypted archive.
    try:
        sp.run(sim + ["spawn", device, "log", "show", "--last", "8m", "--style", "compact",
                      "--predicate", 'eventMessage CONTAINS[c] "ghostshell" AND (subsystem CONTAINS[c] "intents" OR subsystem CONTAINS[c] "activitykit")'],
               timeout=30, stdout=(out / "system.txt").open("w"))
    except sp.TimeoutExpired:
        pass
