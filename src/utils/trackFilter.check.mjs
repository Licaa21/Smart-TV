import assert from 'node:assert/strict'
import { filterTracks, needsTrackFilter, OTHER_LANGUAGE, TRACK_FILTER_MIN, trackLanguages } from './trackFilter.js'

const tracks = [
  { language: 'eng', text: '1 - English SDH SRT' },
  { language: 'ron', text: '2 - Romanian SRT' },
  { language: 'eng', text: '3 - English Forced ASS' },
  { language: 'und', text: '4 - Track 4' },
  { language: undefined, text: '5 - Commentary' },
  { language: 'ENG', text: '6 - English PGS' },
]
assert.equal(needsTrackFilter(TRACK_FILTER_MIN), false)
assert.equal(needsTrackFilter(TRACK_FILTER_MIN + 1), true)
assert.deepEqual(trackLanguages(tracks), [{ code: 'eng', count: 3 }, { code: 'ron', count: 1 }, { code: '', count: 2 }])
assert.deepEqual(trackLanguages([]), [])
assert.deepEqual(filterTracks(tracks), [0, 1, 2, 3, 4, 5])
assert.deepEqual(filterTracks(tracks, { language: 'eng' }), [0, 2, 5])
assert.deepEqual(filterTracks(tracks, { language: OTHER_LANGUAGE }), [3, 4])
assert.deepEqual(filterTracks(tracks, { query: 'forced ENGLISH' }), [2])
assert.deepEqual(filterTracks(tracks, { query: 'nothing here' }), [])
assert.deepEqual(filterTracks(tracks, { language: 'eng', query: 'srt' }), [0])
assert.deepEqual(filterTracks(tracks, { query: '   pgs  ' }), [5])
console.log('trackFilter ok')
