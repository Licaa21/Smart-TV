// The facts line wraps without a bullet at the start of a line.   node --conditions=browser src/pages/Details/stage/metaLine.check.mjs
import assert from 'node:assert/strict'
import { stubUnloadable } from '../../../../scripts/stubUnloadable.mjs'

stubUnloadable()
globalThis.window = globalThis.window || { innerWidth: 1920 }
const { stageMetaLine } = await import('./layout.js')

const draw = (maxW) => {
  const out = { rects: [], imgs: [], texts: [] }
  stageMetaLine(out, ['2024', 'Drama', 'Comedy'].map((text) => ({ kind: 'text', text })), 0, 0, maxW, {})
  return out.texts
}
const wide = draw(1e6)
assert.deepEqual(wide.filter((t) => /d$/.test(t.k)).map((t) => t.k), ['m0-1d', 'm0-2d'])
// Room for the first two pieces only: the third starts the next line at the left edge, with no bullet.
const two = wide.find((t) => t.k === 'm0-2d').x - 10
const wrapped = draw(two)
assert.deepEqual(wrapped.filter((t) => /d$/.test(t.k)).map((t) => t.k), ['m0-1d'])
assert.equal(wrapped.find((t) => t.k === 'm1-0').x, 0)
// The anime markers sit on the same line as the facts, after a bullet.
const { withAnime } = await import('../detailMarks.js')
const marked = { rects: [], imgs: [], texts: [] }
const pieces = withAnime([{ kind: 'text', text: '2007' }], { marker: { kind: 'Filler' }, audio: null })
assert.equal(pieces.at(-1).kind, 'anime')
assert.equal(stageMetaLine(marked, pieces, 0, 0, 1e6, {}), 32)
assert.deepEqual(marked.texts.map((t) => t.k), ['m0-0', 'm0-1d', 'animet0'])
assert.equal(withAnime(pieces.slice(0, 1), { marker: null, audio: null }).length, 1)
console.log('stage meta line ok')
