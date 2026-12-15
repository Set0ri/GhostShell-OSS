"""Build a portable desktop app from tracked files and a pinned Electron install."""
import json
import os
import platform
import plistlib
import shutil
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
desktop = root / 'desktop_electron'
dist = desktop / 'node_modules/electron/dist'
out = Path(sys.argv[1]).resolve()
mac = sys.platform == 'darwin'
if not mac and sys.platform != 'win32':
    sys.exit('Build on macOS or Windows')
if not dist.exists():
    sys.exit('Run npm ci --prefix desktop_electron first')
out.mkdir(parents=True, exist_ok=True)
bundle = out / ('GhostShell.app' if mac else 'GhostShell')
if bundle.exists():
    sys.exit('Choose a new output directory to preserve the existing build')
shutil.copytree(dist / 'Electron.app' if mac else dist, bundle, symlinks=True,
                ignore=shutil.ignore_patterns('default_app.asar'))
if mac:
    info = bundle / 'Contents/Info.plist'
    plist = plistlib.loads(info.read_bytes())
    plist.update(CFBundleIdentifier='com.ghostshell.oss.desktop', CFBundleName='GhostShell',
                 CFBundleDisplayName='GhostShell', CFBundleShortVersionString='1.0.0',
                 NSMicrophoneUsageDescription='Use voice input when you press the microphone.',
                 NSCameraUsageDescription='Use a camera only when you choose video input.')
    info.write_bytes(plistlib.dumps(plist))
    app = bundle / 'Contents/Resources/app'
else:
    (bundle / 'electron.exe').rename(bundle / 'GhostShell.exe')
    app = bundle / 'resources/app'
paths = ['assets', 'desktop_electron', 'shared', 'packs/registry.json', 'tools/taskbar_tracker.py',
         'v2/apps/shell_ui_rig/public', 'LICENSE', 'LICENSE-ASSETS.md', 'TRADEMARKS.md']
tracked = subprocess.check_output(['git','ls-files','-z','--',*paths],cwd=root).decode().split('\0')
for name in tracked:
    if not name or name.startswith(('desktop_electron/tests/', 'desktop_electron/renderer/assets/encounters/')):
        continue
    if (root/name).is_symlink():
        sys.exit('Unexpected symlink: ' + name)
    target = app/name
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(root/name, target)
(app/'package.json').write_text(json.dumps(dict(name='ghostshell',version='1.0.0',main='desktop_electron/main.js')))
subprocess.run(['npm' if mac else 'npm.cmd','ci','--omit=dev','--no-audit','--no-fund'],
               cwd=app/'desktop_electron',check=True)
arch = platform.machine().lower().replace('amd64','x64')
if mac:
    subprocess.run(['codesign','--force','--deep','--sign','-',bundle],check=True)
    subprocess.run(['codesign','--verify','--deep','--strict',bundle],check=True)
    subprocess.run(['ditto','-c','-k','--keepParent',bundle,out/f'GhostShell-macOS-{arch}.zip'],check=True)
else:
    shutil.make_archive(str(out/f'GhostShell-Windows-{arch}'),'zip',out,bundle.name)
