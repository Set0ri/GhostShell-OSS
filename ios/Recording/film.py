"""Capture the native iPhone preview with the same XCUITests used to verify it."""
import json
import os
from pathlib import Path
import signal
import subprocess as sp
import time

sim = ['xcrun', 'simctl']
runtime = 'com.apple.CoreSimulator.SimRuntime.iOS-27-2'
model = 'iPhone 18 Pro'
devices = json.loads(sp.check_output(sim + ['list', 'devices', 'available', '-j']))['devices'][runtime]
device = next((d['udid'] for d in devices if d['name'] == model), None)
if not device:
    device = sp.check_output(sim + ['create', model, 'com.apple.CoreSimulator.SimDeviceType.iPhone-18-Pro', runtime], text=True).strip()
out = Path('takes')
out.mkdir(exist_ok=True)
host = f'{model} · {runtime} · {os.getenv("GITHUB_SHA")}\n' + sp.check_output(['xcodebuild', '-version'], text=True)
print(host, flush=True)
(out / 'host.txt').write_text(host)
sp.run(sim + ['bootstatus', device, '-b'], check=True, timeout=280)
sp.run(sim + ['status_bar', device, 'override', '--time', '09:41', '--batteryState', 'charged',
              '--batteryLevel', '100', '--wifiBars', '3', '--cellularBars', '4'])
products = Path(os.environ['RUNNER_TEMP']) / 'Tour/Build/Products'
tr = next(products.glob('*.xctestrun'))
app = products / 'Debug-iphonesimulator/GhostShell.app'
assert (app / 'prints/index.json').exists()
assert (app / 'PlugIns/ShellWidgets.appex/portraits/ghostshell.png').exists()
for data in json.loads((app / 'prints/index.json').read_text()).values():
    assert (app / 'still-worlds' / (data['art'] + '.webp')).exists(), data['art']
job = sp.Popen(sim + ['io', device, 'recordVideo', '--codec=h264', '--force', str(out / 'tour.mp4')], stdin=sp.DEVNULL)
try:
    time.sleep(2)
    with (out / 'timestamps.txt').open('w') as log:
        result = sp.run(['xcodebuild', 'test-without-building', '-xctestrun', str(tr), '-destination',
                         'platform=iOS Simulator,id=' + device, '-parallel-testing-enabled', 'NO'],
                        stdout=log, stderr=sp.STDOUT, timeout=480)
    for line in (out / 'timestamps.txt').read_text().splitlines():
        if 'Test Case ' in line or 'error:' in line or 'Executed ' in line:
            print(line[:300], flush=True)
    result.check_returncode()
finally:
    if job.poll() is None:
        job.send_signal(signal.SIGINT)
    assert job.wait(timeout=80) == 0
    assert (out / 'tour.mp4').stat().st_size > 50000
