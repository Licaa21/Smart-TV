import { stubUnloadable } from '../../../scripts/stubUnloadable.mjs'
import assert from 'node:assert/strict'

stubUnloadable()
const { personBio } = await import('./personBio.js')
const { loadStrings } = await import('../../services/i18n.js')
// No strings files here, only the language they were asked for.
globalThis.XMLHttpRequest = class {
  open() {}
  send() {
    this.onerror()
  }
}

const asked = []
const sources = ({ article = 'https://ro.wikipedia.org/wiki/Al_Pacino', extract = 'Actor american.\nNăscut în 1940.', english = 'An actor.' } = {}) => ({
  json: async (url) => {
    asked.push(url)
    if (url.startsWith('https://query.wikidata.org/')) return { results: { bindings: article ? [{ article: { value: article } }] : [] } }
    return { query: { pages: [{ extract }] } }
  },
  english: async () => english,
})

// The viewer's own Wikipedia first, marked as the source.
assert.equal(await personBio('1158', 'ro-RO', sources()), 'Actor american. Născut în 1940. (Wikipedia)')
assert.ok(asked[0].includes('P4985') && asked[0].includes('ro.wikipedia.org'))
assert.ok(asked[1].startsWith('https://ro.wikipedia.org/w/api.php?') && asked[1].includes('titles=Al_Pacino'))

// A person is asked about once.
asked.length = 0
await personBio('1158', 'ro-RO', sources())
assert.equal(asked.length, 0)

// No article, an empty one, or a Wikipedia that cannot be reached: the English biography.
assert.equal(await personBio('2', 'ro', sources({ article: null })), 'An actor.')
assert.equal(await personBio('3', 'ro', sources({ extract: '' })), 'An actor.')
const down = { json: async () => { throw new Error('offline') }, english: async () => 'An actor.' }
assert.equal(await personBio('4', 'ro', down), 'An actor.')
// A failure is not kept, so the next visit asks Wikipedia again.
assert.equal(await personBio('4', 'ro', sources()), 'Actor american. Născut în 1940. (Wikipedia)')

// An English viewer is not sent to Wikipedia, and nothing but a TMDB number goes into the query.
asked.length = 0
assert.equal(await personBio('5', 'en-US', sources()), 'An actor.')
assert.equal(await personBio('1" } #', 'ro', sources()), '')
assert.equal(await personBio(undefined, 'ro', sources()), '')
assert.equal(asked.length, 0)

// Nothing anywhere.
assert.equal(await personBio('6', 'ro', sources({ article: null, english: null })), '')

// The app's own language decides: Romanian Wikipedia only while the app is in Romanian.
await loadStrings('en-US')
asked.length = 0
assert.equal(await personBio('7', undefined, sources()), 'An actor.')
assert.equal(asked.length, 0)
await loadStrings('ro-RO')
assert.equal(await personBio('7', undefined, sources()), 'Actor american. Născut în 1940. (Wikipedia)')

console.log('personBio: ok')
