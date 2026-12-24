from pathlib import Path
import re, subprocess, time, xml.etree.ElementTree as ET

out=Path('shots')
out.mkdir(exist_ok=True)
def adb(*args):
    return subprocess.check_output(['adb', *args],timeout=165)
def shell(*args):
    return adb('shell',*args).decode().strip()
def take(name):
    (out/(name+'.png')).write_bytes(adb('exec-out','screencap','-p'))
def tap(*labels):
    try:
        shell('uiautomator','dump','/sdcard/screen.xml')
        tree=ET.fromstring(shell('cat','/sdcard/screen.xml'))
        items=[(n.get('text') or n.get('content-desc'), n.get('bounds')) for n in tree.iter('node')]
        print([k for k,b in items if k][:25],flush=True)
        for target in labels:
            for label,box in items:
                if label and label.lower()==target.lower():
                    a,b,c,d=map(int,re.findall(r'\d+',box))
                    shell('input','tap',str((a+c)//2),str((b+d)//2))
                    return True
    except Exception as error:
        print(error)
    return False

apk=next(Path('apps/android/app/build/outputs/apk/debug').glob('*.apk'))
print(adb('install','-r','-g',str(apk)))
shell('wm','size','900x1950')
shell('wm','density','350')
shell('settings','put','system','screen_off_timeout','600000')
shell('am','start','-W','-n','com.ghostnshell/.MainActivity')
time.sleep(10)
take('home')
rec=subprocess.Popen(['adb','shell','screenrecord','--bit-rate','9000000','--time-limit','48','/sdcard/tour.mp4'])
time.sleep(3)
for i, labels in enumerate([('Swarm',),('Edit swarm',),(),('Solo',),('Next shell',),('Next shell',),('Next shell',)]):
    if labels:
        changed=tap(*labels)
    elif changed:
        shell('input','keyevent','BACK')
    time.sleep(3 if i!=0 else 6)
    take('step'+str(i))
shell('input','tap','450','480')
time.sleep(2)
take('inspect')
rec.wait(timeout=55)
adb('pull','/sdcard/tour.mp4','shots/')
