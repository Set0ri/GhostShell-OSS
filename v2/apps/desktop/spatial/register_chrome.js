'use strict';
// Run explicitly after loading the unpacked extension in Chrome on macOS.
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const id = process.argv[2];
if (process.platform !== 'darwin' || !/^[a-p]{32}$/.test(id)) throw Error('Supply the Chrome extension ID on macOS.');
const dir = path.join(os.homedir(), 'Library/Application Support/Google/Chrome/NativeMessagingHosts');
const name = 'org.ghostshell.ledges';
const launcher = path.join(dir, name);
const quote = s => "'" + s.replaceAll("'", "'\\''") + "'";
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(launcher, '#!/bin/sh\nexec ' + quote(process.execPath) + ' ' +
  quote(path.join(__dirname,'page_host.js')) + '\n', { flag: 'wx', mode: 0o700 });
fs.writeFileSync(launcher + '.json', JSON.stringify({
  name, description: 'GhostShell page ledges', path: launcher, type: 'stdio',
  allowed_origins: ['chrome-extension://' + id + '/'],
}, null, 2), { flag: 'wx', mode: 0o600 });
