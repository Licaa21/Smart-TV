// Adds new strings with their hand-written Romanian to both files, keeping the files' locale order.
//   node fork-tools/add-strings.mjs pairs.json     (pairs.json: {"English text": "Text în română", ...})
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (p) => JSON.parse(readFileSync(p, 'utf8'))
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
const pairs = read(process.argv[2])
const enPath = `${root}public/resources/strings.json`
const roPath = `${root}public/resources/ro/strings.json`
const en = read(enPath)
const ro = read(roPath)
const enAfter = { ...en }
const roAfter = { ...ro }
for (const [key, text] of Object.entries(pairs)) {
  if (!(key in enAfter)) enAfter[key] = key
  if (!(key in roAfter)) roAfter[key] = text
}
save(enPath, en, enAfter)
save(roPath, ro, roAfter)
console.log(`${Object.keys(enAfter).length - Object.keys(en).length} strings added`)
