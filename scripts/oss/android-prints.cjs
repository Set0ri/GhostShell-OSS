// Refresh the mobile subset when a Still Worlds print changes on desktop.
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '../..')
const prints = require('../../desktop_electron/renderer/js/components/shelldex_prints.js')
const aliases = { aria: 'toko', cyber_ta: 'antigravity_ta_24fps', starlight_witch: 'antigravity_witch_24fps' }
const output = {}
for (const id of fs.readdirSync(path.join(root, 'assets/characters')).sort()) {
  const entry = prints.get((aliases[id] || id) + '_shimeji')
  if (!entry) continue
  const { art, title, floor, rarity, glow, story, affinity, nature, peak } = entry
  fs.accessSync(path.join(root, 'desktop_electron/renderer/assets/shelldex/still-worlds', art + '.webp'))
  output[id] = { art, title, floor, rarity, glow, story, affinity, nature, peak }
}
fs.writeFileSync(path.join(root, 'shared/android/prints/index.json'), JSON.stringify(output, null, 2) + '\n')
