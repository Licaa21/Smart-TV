// Checks that every string the app shows has a Romanian one. Run it from the repository root:
//   node fork-tools/check-romanian.mjs
// It lists the strings the code asks for with $L('...') that are not in public/resources/strings.json (so no language has
// them), and the strings in public/resources/strings.json that are not in public/resources/ro/strings.json. It exits
// with 1 when either list is not empty. Run it after every merge from upstream and after adding any string.
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const english = JSON.parse(readFileSync(join(root, 'public', 'resources', 'strings.json'), 'utf8'))
const romanian = JSON.parse(readFileSync(join(root, 'public', 'resources', 'ro', 'strings.json'), 'utf8'))

const literal = /\$L\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|`((?:[^`\\$]|\\.)*)`)/g
// The source text is read, not run, so a · in a string is turned into the character the key holds.
const simple = { n: '\n', t: '\t', r: '\r' }
const unescape = (text) => text.replace(/\\(u[0-9a-fA-F]{4}|[ntr'"`\\])/g, (_, esc) => (esc[0] === 'u' ? String.fromCharCode(parseInt(esc.slice(1), 16)) : simple[esc] ?? esc))

const sources = []
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name)
    if (entry.isDirectory()) walk(file)
    else if (/\.jsx?$/.test(entry.name)) sources.push(file)
  }
}
walk(join(root, 'src'))

const used = new Map()
for (const file of sources) {
  const text = readFileSync(file, 'utf8')
  for (const match of text.matchAll(literal)) {
    const key = unescape(match[1] ?? match[2] ?? match[3])
    if (!used.has(key)) used.set(key, relative(root, file).replace(/\\/g, '/'))
  }
}

const notListed = [...used].filter(([key]) => !(key in english))
const notTranslated = Object.keys(english).filter((key) => !(key in romanian))
// A translation that drops or renames a {placeholder} shows the raw name on the TV.
const placeholders = (text) => (text.match(/\{\w+\}/g) || []).sort().join(' ')
const wrongPlaceholders = Object.keys(english).filter((key) => key in romanian && placeholders(key) !== placeholders(romanian[key]))

if (notListed.length) {
  console.log('Used in the code but not in public/resources/strings.json:')
  for (const [key, file] of notListed) console.log(`  ${JSON.stringify(key)}  (${file})`)
}
if (notTranslated.length) {
  console.log('In public/resources/strings.json but not in public/resources/ro/strings.json:')
  for (const key of notTranslated) console.log(`  ${JSON.stringify(key)}`)
}
if (wrongPlaceholders.length) {
  console.log('A Romanian string whose {placeholders} differ from the English one:')
  for (const key of wrongPlaceholders) console.log(`  ${JSON.stringify(key)}`)
}
const failed = notListed.length || notTranslated.length || wrongPlaceholders.length
if (!failed) console.log('Every string has a Romanian one.')
process.exit(failed ? 1 : 0)
