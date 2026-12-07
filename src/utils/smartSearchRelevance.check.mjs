import assert from 'node:assert/strict'
import { relevantSmartResults } from './smartSearchRelevance.js'

// What the plugin sends with its tuning flag on: a library item is {Card, Score, Similarity}, a Seerr entry carries `similarity`.
const lib = (sims) => sims.map((Similarity, i) => ({ Card: { Id: `m${i}`, Name: `Film ${i}`, Type: 'Movie' }, Score: Similarity + 0.2, Similarity }))
const seerr = (sims) => sims.map((similarity, i) => ({ id: i, mediaType: 'movie', title: `Seerr ${i}`, score: similarity + 0.2, similarity }))
const ids = (items) => items.map((item) => item.Id)

assert.deepEqual(ids(relevantSmartResults({ Items: lib([0.584, 0.506, 0.322, 0.314, 0.303, 0.358, 0.331, 0.291, 0.372, 0.263]) }).items), ['m0', 'm1'])
assert.deepEqual(ids(relevantSmartResults({ Items: lib([0.792, 0.783, 0.549, 0.533, 0.507, 0.473, 0.481, 0.498, 0.463, 0.441]) }).items), ['m0', 'm1'])
assert.deepEqual(ids(relevantSmartResults({ Items: lib([0.479, 0.417]) }).items), ['m0'])
assert.deepEqual(relevantSmartResults({ Items: lib([0.42, 0.4, 0.39]) }).items, [])
// close to the best of its own row, in the order the plugin gave
assert.deepEqual(ids(relevantSmartResults({ Items: lib([0.579, 0.533, 0.441, 0.418, 0.43, 0.468, 0.384]) }).items), ['m0', 'm1', 'm5'])
// the Seerr row is cut on its own best
const both = relevantSmartResults({ Items: lib([0.8, 0.79]), Seerr: seerr([0.649, 0.374, 0.369, 0.44, 0.32]) })
assert.deepEqual(both.seerr.map((r) => r.id), [0])
assert.equal(both.items.length, 2)
assert.deepEqual(relevantSmartResults({ Items: lib([0.6]) }).items[0], { Id: 'm0', Name: 'Film 0', Type: 'Movie' })
// with no score on a result, everything is kept as the plugin sent it
const plain = [{ Id: 'a', Name: 'A', Type: 'Movie' }, { Id: 'b', Name: 'B', Type: 'Movie' }]
assert.deepEqual(relevantSmartResults({ Items: plain, Seerr: [{ id: 1, title: 'X' }] }), { items: plain, seerr: [{ id: 1, title: 'X' }] })
assert.equal(relevantSmartResults({ Items: [...lib([0.9]), { Id: 'z', Name: 'Z', Type: 'Movie' }] }).items.length, 2)
assert.deepEqual(relevantSmartResults({}), { items: [], seerr: [] })
assert.deepEqual(relevantSmartResults(null), { items: [], seerr: [] })
// a library with no match at all keeps its best filler (written down, not a bug)
assert.deepEqual(ids(relevantSmartResults({ Items: lib([0.522, 0.505, 0.476, 0.482, 0.525, 0.481, 0.43, 0.444, 0.442, 0.392]) }).items), ['m0', 'm1', 'm2', 'm3', 'm4', 'm5'])
console.log('smartSearchRelevance ok')
