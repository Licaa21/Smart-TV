import assert from 'node:assert/strict'
import { keepingText, seasonFromTmdb, withTmdbText } from './tmdbText.js'

const seerr = { id: 1, title: 'Seerr title', overview: 'English', tagline: 'T', seasons: [{ seasonNumber: 1, name: 'Season 1' }, { seasonNumber: 2, name: 'Season 2' }] }
const tmdb = { title: 'Titlu', overview: 'Descriere', tagline: '', seasons: [{ season_number: 1, name: 'Sezonul 1' }] }
const merged = withTmdbText(seerr, tmdb)
assert.equal(merged.title, 'Titlu')
assert.equal(merged.overview, 'Descriere')
assert.equal(merged.tagline, 'T', 'TMDB has no tagline, so Seerr\'s stays')
assert.deepEqual(merged.seasons.map((s) => s.name), ['Sezonul 1', 'Season 2'])
assert.equal(withTmdbText(seerr, null), seerr)
// A refresh keeps the words already on screen
const kept = keepingText({ id: 1, overview: 'English', seasons: [{ seasonNumber: 1, name: 'Season 1' }], status: 'new' }, merged)
assert.equal(kept.overview, 'Descriere')
assert.equal(kept.status, 'new')
assert.equal(kept.seasons[0].name, 'Sezonul 1')
assert.deepEqual(keepingText({ a: 1 }, null), { a: 1 })
// A season as Seerr shapes it
const s = seasonFromTmdb({ season_number: 2, episodes: [{ season_number: 2, episode_number: 3, name: 'Ep', overview: 'o', air_date: '2020-01-01', still_path: '/s.jpg' }] })
assert.equal(s.seasonNumber, 2)
assert.equal(s.episodes[0].stillPath, '/s.jpg')
assert.equal(s.episodes[0].runtime, null)
// A season poster the plugin carries fills a season Seerr has none for, and Seerr's own stays
const withPosters = withTmdbText({ seasons: [{ seasonNumber: 1, posterPath: '' }, { seasonNumber: 2, posterPath: '/seerr2.jpg' }, { seasonNumber: 3 }] }, { seasons: [{ season_number: 1, poster_path: '/t1.jpg' }, { season_number: 2, poster_path: '/t2.jpg' }] })
assert.deepEqual(withPosters.seasons.map((x) => x.posterPath), ['/t1.jpg', '/seerr2.jpg', undefined])
assert.equal(keepingText({ seasons: [{ seasonNumber: 1 }] }, withPosters).seasons[0].posterPath, '/t1.jpg')
console.log('tmdbText ok')
