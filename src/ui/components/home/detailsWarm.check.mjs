import assert from 'node:assert/strict'
import { warmBytes } from './detailsWarm.js'

const asked = []
globalThis.fetch = async (url) => {
  asked.push(url)
  if (url === 'bad') throw new Error('offline')
  return { ok: true, blob: async () => null }
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 10))

warmBytes(['a', 'a', '', 'bad', 'b'])
assert.deepEqual(asked, ['a'], 'one read at a time')
await settle()
assert.deepEqual(asked, ['a', 'bad', 'b'], 'each address once, and a failed read does not stop the rest')

asked.length = 0
warmBytes(['a', 'bad', 'b'])
await settle()
assert.deepEqual(asked, ['bad'], 'what was read is not read again, what failed is')
console.log('detailsWarm ok')
