// Anime gets an audio language of its own, found by the labels on the title or its series.
//   node --conditions=browser src/utils/animeAudio.check.mjs
import assert from 'node:assert/strict'
import { audioSettingsFor, audioSettingsForItem, hasAnimeLabel, isAnimeItem } from './animeAudio.js'

const settings = { audioLanguage: 'eng', fallbackAudioLanguage: 'fre', animeAudioLanguage: 'jpn', animeFallbackAudioLanguage: '' }

// The labels count on the item, its genre items, its tags and its series' genres, in any case.
assert.ok(hasAnimeLabel({ Genres: ['Action', 'Anime'] }))
assert.ok(hasAnimeLabel({ GenreItems: [{ Name: 'ANIME' }] }))
assert.ok(hasAnimeLabel({ Tags: ['anime'] }))
assert.ok(hasAnimeLabel({ SeriesGenres: ['Anime'] }))
assert.ok(!hasAnimeLabel({ Genres: ['Action'] }) && !hasAnimeLabel(null))

// Anime swaps in its own pair, and its fallback is empty when none is set. Others and an unset language change nothing.
assert.deepEqual(audioSettingsFor(settings, true), { ...settings, audioLanguage: 'jpn', fallbackAudioLanguage: '' })
assert.equal(audioSettingsFor(settings, false), settings)
const plain = { audioLanguage: 'eng' }
assert.equal(audioSettingsFor(plain, true), plain)

// An episode has no genres, so its series is read once and the answer is kept.
let reads = 0
const readItem = async (item, id) => { reads++; return { Id: id, Genres: id === 'anime-series' ? ['Anime'] : ['Drama'] } }
assert.equal(await isAnimeItem({ Id: 'e1', SeriesId: 'anime-series' }, readItem), true)
assert.equal(await isAnimeItem({ Id: 'e2', SeriesId: 'anime-series' }, readItem), true)
assert.equal(reads, 1)
assert.equal(await isAnimeItem({ Id: 'e3', SeriesId: 'drama-series' }, readItem), false)
// An item already carrying its genres is not read, and one with no series and no genres is read itself.
assert.equal(await isAnimeItem({ Id: 'a', Genres: ['Anime'] }, readItem), true)
assert.equal(await isAnimeItem({ Id: 'b', Genres: ['Drama'] }, readItem), false)
assert.equal(reads, 2)
assert.equal(await isAnimeItem({ Id: 'anime-series' }, async () => ({ Genres: ['Anime'] })), true)
// A failed read says no, and is tried again next time.
let fail = true
const flaky = async () => { if (fail) throw new Error('down'); return { Genres: ['Anime'] } }
assert.equal(await isAnimeItem({ Id: 'x', SeriesId: 'flaky' }, flaky), false)
fail = false
await new Promise((resolve) => setTimeout(resolve, 0))
assert.equal(await isAnimeItem({ Id: 'x2', SeriesId: 'flaky' }, flaky), true)

// Nothing is looked up while no anime language is set.
let looked = false
assert.equal(await audioSettingsForItem(plain, { Id: 'e9', SeriesId: 's' }, () => { looked = true }), plain)
assert.equal(looked, false)
assert.equal((await audioSettingsForItem(settings, { Genres: ['Anime'] }, readItem)).audioLanguage, 'jpn')
console.log('animeAudio ok')
