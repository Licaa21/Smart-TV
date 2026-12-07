import assert from 'node:assert/strict'
import { exifOrientation, needsRedraw, orientationMatrix } from './avatarOrientation.js'

// A JPEG head with an EXIF block that says Orientation = 6, big endian.
const jpeg = (orientation, little = false) => {
  const u16 = (v) => (little ? [v & 255, v >> 8] : [v >> 8, v & 255])
  const u32 = (v) => (little ? [v & 255, (v >> 8) & 255, 0, 0] : [0, 0, v >> 8, v & 255])
  const tiff = [...(little ? [0x49, 0x49] : [0x4d, 0x4d]), ...u16(42), ...u32(8), ...u16(1), ...u16(0x0112), ...u16(3), ...u32(1), ...u16(orientation), 0, 0, 0, 0, 0, 0]
  const body = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff]
  const length = body.length + 2
  return Uint8Array.from([0xff, 0xd8, 0xff, 0xe1, length >> 8, length & 255, ...body, 0xff, 0xda, 0, 0])
}
assert.equal(exifOrientation(jpeg(6)), 6)
assert.equal(exifOrientation(jpeg(8, true)), 8)
assert.equal(exifOrientation(jpeg(0)), 1)
assert.equal(exifOrientation(Uint8Array.from([1, 2, 3, 4, 5])), 1)
assert.equal(exifOrientation(Uint8Array.from([0xff, 0xd8, 0xff, 0xda, 0, 2])), 1)
assert.deepEqual(orientationMatrix(6, 400, 300), { matrix: [0, 1, -1, 0, 300, 0], width: 300, height: 400 })
assert.deepEqual(orientationMatrix(1, 400, 300).matrix, [1, 0, 0, 1, 0, 0])
// A flag or a big JPEG is drawn again, a PNG and a small upright picture are not.
assert.equal(needsRedraw(6, 'image/jpeg', 10), true)
assert.equal(needsRedraw(1, 'image/jpeg', 6 * 1024 * 1024), true)
assert.equal(needsRedraw(1, 'image/jpeg', 20 * 1024), false)
assert.equal(needsRedraw(1, 'image/png', 6 * 1024 * 1024), false)
console.log('avatarOrientation ok')
