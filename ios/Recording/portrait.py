"""Capture the shipped app in isolation, including its light and dark themes."""
from pathlib import Path
import json, os, re, signal, subprocess as sp, sys, time

folder = Path("takes")
folder.mkdir(exist_ok=True)
bundle = 'com.ghostshell.oss.companion'

def sim(*arguments, timeout=120):
    return sp.check_output(['xcrun','simctl',*arguments],timeout=timeout,text=True)

def boot():
    phones = [(tuple(map(int, re.findall(r'\d+',runtime))), 'Pro' in d['name'], 'Max' not in d['name'], d['name'], d['udid'], runtime)
              for runtime,devices in json.loads(sim('list','devices','available','-j'))['devices'].items() if '.iOS-' in runtime
              for d in devices if d['name'].startswith('iPhone')]
    _,_,_,name,udid,runtime=max(phones)
    print(name,runtime,flush=True)
    (folder/'host.txt').write_text(f'{name} {runtime}\n'+sp.check_output(['xcodebuild','-version'],text=True))
    with open(os.environ['GITHUB_ENV'],'a') as env: print(f'IPHONE={udid}',file=env)
    sim('bootstatus',udid,'-b',timeout=400)
    print('Installing the verified app', flush=True)
    sim('install',udid,os.environ['RUNNER_TEMP']+'/shipped/GhostShell.app',timeout=300)
    print('Ready for recording', flush=True)
    sim('status_bar',udid,'override','--time','09:41','--batteryState','charged','--batteryLevel','100','--wifiBars','3','--cellularBars','4')

def portrait(name,night,appearance):
    device = os.environ['IPHONE']
    sim('ui',device,'appearance',appearance)
    sim('launch','--terminate-running-process',device,bundle,'-shell',name,'-rooftop',night)
    time.sleep(5)
    sim('io',device,'screenshot',str(folder/(name+'.png')))
    video=folder/(name+'.mp4')
    job=sp.Popen(['xcrun','simctl','io',device,'recordVideo','--codec=h264','--force',str(video)],stdin=sp.DEVNULL)
    time.sleep(9)
    if job.poll() is None:
        job.send_signal(signal.SIGINT)
        try: job.wait(timeout=20)
        except sp.TimeoutExpired:
            job.terminate()
            job.wait(timeout=10)
    sim('terminate',device,bundle)
    assert video.stat().st_size>10000, name
    print(name,video.stat().st_size)
if sys.argv[1]=='boot':
    boot()
else:
    portrait(*sys.argv[1:])
