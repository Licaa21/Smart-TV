// Copies strings the old Enact app had into the SolidTV line: the English line and the fork's
// hand-written Romanian one, kept in code point order with 4-space indent.
//   node fork-tools/port-strings.mjs "Allow HEVC Level 5.2" "Prefer Stereo Tracks" ...
// A key the old app has no Romanian for is listed and left out (translate it by hand).
// OLD_RO overrides the old Romanian file, OLD_EN the old English one.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const old = (name, env) => process.env[env] || `${root}../implement/packages/app/resources/${name}`
const read = (p) => JSON.parse(readFileSync(p, 'utf8'))
// The files are in a locale order (case blind), not code point order, so the existing order is
// kept as it is and a new key goes before the first existing key that sorts after it.
const save = (p, before, after) => {
  const result = {}
  const fresh = Object.keys(after).filter((k) => !(k in before)).sort((a, b) => a.localeCompare(b, 'en'))
  for (const key of Object.keys(before)) {
    while (fresh.length && fresh[0].localeCompare(key, 'en') < 0) { const k = fresh.shift(); result[k] = after[k] }
    result[key] = before[key]
  }
  for (const k of fresh) result[k] = after[k]
  writeFileSync(p, JSON.stringify(result, null, 4) + '\n')
}

const oldRo = read(old('ro/strings.json', 'OLD_RO'))
const oldEn = read(old('strings.json', 'OLD_EN'))
const enPath = `${root}public/resources/strings.json`
const roPath = `${root}public/resources/ro/strings.json`
const enBefore = read(enPath)
const roBefore = read(roPath)
const en = { ...enBefore }
const ro = { ...roBefore }

let added = 0
for (const key of process.argv.slice(2)) {
  if (!(key in oldRo)) { console.log(`no Romanian in the old app: ${key}`); continue }
  if (!(key in en)) { en[key] = oldEn[key] ?? key; added++ }
  if (!(key in ro)) ro[key] = oldRo[key]
}
save(enPath, enBefore, en)
save(roPath, roBefore, ro)
console.log(`${added} English strings added`)
