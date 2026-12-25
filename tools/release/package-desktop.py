"""Build a portable desktop app from tracked files and a pinned Electron install."""
import json
import os
import platform
import plistlib
import shutil
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[2]
desktop = root / 'apps/desktop'
dist = desktop / 'node_modules/electron/dist'
out = Path(sys.argv[1]).resolve()
mac = sys.platform == 'darwin'
if not mac and sys.platform != 'win32':
    sys.exit('Build on macOS or Windows')
if not dist.exists():
    sys.exit('Run npm ci --prefix apps/desktop first')
# Keep the list explicit so packages intended for development never enter a release.
runtime = ['apps/desktop/main.js', 'apps/desktop/package.json', 'apps/desktop/companion_runtime.cjs',
           'apps/desktop/renderer/js/icon_motion.js',
           'atelier/design/turnaround.js',
           'atelier/shellloom/gates.js',
           'atelier/review/approval.js',
           'atelier/binder/export.js',
           'shared/pack-format/index.js', 'shared/shelldex/index.js', 'integrations/mcp/protocol.cjs',
           'shared/shelldex/card/prints.js', 'shared/shelldex/card/panorama.js',
           'apps/desktop/host/component_surfaces.js',
           'apps/desktop/host/content_security.js',
           'apps/desktop/host/display_panels.js',
           'apps/desktop/host/window_geometry.js',
           'apps/desktop/host/typing_activity.js',
           'apps/desktop/host/media_permissions.js',
           'apps/desktop/host/window_play.js',
           'apps/desktop/host/typing_activity.swift',
           'apps/desktop/host/window_play.py',
           'apps/desktop/host/window_play.swift']
paths = ['assets', 'apps/desktop', 'shared', 'tools/taskbar_tracker.py', *runtime,
         'LICENSE', 'LICENSE-ASSETS.md', 'TRADEMARKS.md']
starter_tool = root / 'tools/release/desktop-starters.cjs'
builtins = set(json.loads(subprocess.check_output(['node', starter_tool, '--builtins'], cwd=root)))
tracked = subprocess.check_output(['git', 'ls-files', '-z', '--', *paths], cwd=root).decode().split('\0')
missing = [name for name in runtime if name not in tracked or not (root/name).is_file()]
if missing:
    sys.exit('Missing tracked desktop runtime files: ' + ', '.join(missing))
subprocess.run(['node', 'scripts/build-runtime.cjs'], cwd=root, check=True)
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
# The release's verified hatch paintings are restored during desktop setup.
subprocess.run(['node', 'scripts/restore-hatch.cjs'], cwd=desktop, check=True)
for painting in json.loads((desktop/'scripts/hatch.json').read_text(encoding='utf-8')):
    tracked.append('apps/desktop/renderer/assets/shelldex/hatch/' + painting)
for name in tracked:
    # Only the preset's classic characters ship from the source tree. Every
    # other starter is expanded from a verified, pinned ShellDex archive.
    if name.startswith('assets/characters/') and name.split('/')[2] not in builtins:
        continue
    # Optional portraits load only when the user opens the pack browser.
    if name.startswith('assets/store_previews/'):
        continue
    if not name or name.startswith(('apps/desktop/tests/', 'apps/desktop/renderer/assets/encounters/')):
        continue
    if (root/name).is_symlink():
        sys.exit('Unexpected symlink: ' + name)
    target = app/name
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(root/name, target)
native = app/'apps/desktop/target'
native.mkdir(parents=True, exist_ok=True)
for artifact in ('ghostshell.node', 'kinematics.js'):
    shutil.copyfile(desktop/'target'/artifact, native/artifact)
if mac:
    subprocess.run(['codesign', '--force', '--sign', '-', native/'ghostshell.node'], check=True)
subprocess.run(['node', starter_tool, app], cwd=root, check=True)
# Ship the public snapshot only. The studio's two local registries can
# include unpublished packs and are never copied into portable builds.
snapshot = app/'shared/shelldex/registry.json'
if not snapshot.is_file() or any(row.get('localOnly') for row in json.loads(snapshot.read_text(encoding='utf-8'))['shells']):
    sys.exit('Missing or private ShellDex catalog. Run node scripts/pull-shelldex.cjs and track the snapshot.')
(app/'package.json').write_text(json.dumps(dict(name='ghostshell',version='1.0.0',main='apps/desktop/main.js')))
subprocess.run(['npm' if mac else 'npm.cmd','ci','--omit=dev','--no-audit','--no-fund'],
               cwd=app/'apps/desktop',check=True)
if mac:
    subprocess.run(['swiftc', '-O', app/'apps/desktop/host/window_play.swift',
                    '-o', app/'apps/desktop/host/window-play'], check=True)
arch = platform.machine().lower().replace('amd64','x64')
if mac:
    subprocess.run(['codesign','--force','--deep','--sign','-',bundle],check=True)
    subprocess.run(['codesign','--verify','--deep','--strict',bundle],check=True)
    subprocess.run(['ditto','-c','-k','--keepParent',bundle,out/f'GhostShell-macOS-{arch}.zip'],check=True)
else:
    shutil.make_archive(str(out/f'GhostShell-Windows-{arch}'),'zip',out,bundle.name)
