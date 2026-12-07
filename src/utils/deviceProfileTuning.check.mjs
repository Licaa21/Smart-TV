// The fork's four direct play toggles in applyProfileTuning, on a profile shaped like the Tizen one.
//   node --conditions=browser src/utils/deviceProfileTuning.check.mjs
import assert from 'node:assert/strict'
import { applyProfileTuning } from './deviceProfileTuning.js'

const profile = () => ({
  TranscodingProfiles: [
    { Type: 'Video', Container: 'ts', VideoCodec: 'hevc,h264', AudioCodec: 'ac3,aac', Context: 'Streaming', Protocol: 'hls' },
    { Type: 'Video', Container: 'mp4', VideoCodec: 'av1', AudioCodec: 'ac3,aac', Context: 'Streaming', Protocol: 'hls' }
  ],
  CodecProfiles: [
    { Type: 'Video', Codec: 'h264', Conditions: [{ Condition: 'LessThanEqual', Property: 'VideoLevel', Value: '51' }] },
    {
      Type: 'Video',
      Codec: 'hevc',
      Conditions: [
        { Condition: 'LessThanEqual', Property: 'VideoLevel', Value: '153', IsRequired: false },
        { Condition: 'EqualsAny', Property: 'VideoRangeType', Value: 'SDR|DOVIWithSDR|HDR10|HDR10Plus', IsRequired: false }
      ]
    }
  ],
  ContainerProfiles: [{ Type: 'Video', Conditions: [{ Condition: 'LessThanEqual', Property: 'NumStreams', Value: '32', IsRequired: false }] }],
  DirectPlayProfiles: [], SubtitleProfiles: []
})
const hevc = (p) => p.CodecProfiles.find((c) => c.Codec === 'hevc')
const level = (p) => hevc(p).Conditions.find((c) => c.Property === 'VideoLevel').Value
const ranges = (p) => hevc(p).Conditions.find((c) => c.Property === 'VideoRangeType').Value.split('|')
const uhd = { uhd: true, hdr10: true, hdr10Plus: true }

// Every toggle off leaves the profile as it came.
const same = profile()
assert.equal(applyProfileTuning(same, {}, null, {}), same)

// Force Compatible AV1 Transcode drops only the single-codec AV1 transcode.
let out = applyProfileTuning(profile(), { forceCompatibleAv1Transcode: true }, uhd)
assert.deepEqual(out.TranscodingProfiles.map((t) => t.VideoCodec), ['hevc,h264'])

// Allow Files With Many Streams drops the 32 stream rule, and only when the profile has one.
out = applyProfileTuning(profile(), { allowManyStreams: true }, uhd)
assert.equal(out.ContainerProfiles.length, 0)
const noLimit = { ...profile(), ContainerProfiles: [] }
assert.deepEqual(applyProfileTuning(noLimit, { allowManyStreams: true }, null).ContainerProfiles, [])

// Allow HEVC Level 5.2 raises 5.1 to 5.2 (156), on a 4K set only, and never lowers a higher level.
assert.equal(level(applyProfileTuning(profile(), { allowHevcLevel52: true }, uhd)), '156')
assert.equal(level(applyProfileTuning(profile(), { allowHevcLevel52: true }, { uhd: false })), '153')
const eightK = profile()
hevc(eightK).Conditions[0].Value = '183'
assert.equal(level(applyProfileTuning(eightK, { allowHevcLevel52: true }, { ...uhd, uhd8K: true })), '183')
// The h264 level is not touched.
assert.equal(applyProfileTuning(profile(), { allowHevcLevel52: true }, uhd).CodecProfiles[0].Conditions[0].Value, '51')

// Dolby Vision as HDR10 adds the enhancement layer types to a set that reports HDR10, with HDR10+ ones where it has them.
out = applyProfileTuning(profile(), { dolbyVisionAsHdr10: true }, uhd)
assert.ok(ranges(out).includes('DOVIWithEL') && ranges(out).includes('DOVIWithELHDR10Plus'))
out = applyProfileTuning(profile(), { dolbyVisionAsHdr10: true }, { ...uhd, hdr10Plus: false })
assert.ok(ranges(out).includes('DOVIWithEL') && !ranges(out).includes('DOVIWithELHDR10Plus'))
// A set with no HDR10 gets nothing, and a type already there is not added twice.
assert.ok(!ranges(applyProfileTuning(profile(), { dolbyVisionAsHdr10: true }, { uhd: true, hdr10: false })).includes('DOVIWithEL'))
const twice = applyProfileTuning(applyProfileTuning(profile(), { dolbyVisionAsHdr10: true }, uhd), { dolbyVisionAsHdr10: true }, uhd)
assert.equal(ranges(twice).filter((t) => t === 'DOVIWithEL').length, 1)

// The input profile is never changed.
const input = profile()
applyProfileTuning(input, { forceCompatibleAv1Transcode: true, allowManyStreams: true, allowHevcLevel52: true, dolbyVisionAsHdr10: true }, uhd)
assert.deepEqual(input, profile())
console.log('deviceProfileTuning ok')
