import '../../scripts/extensionless.mjs'
import assert from 'node:assert/strict'
const { bestRatedWithBackdrop, knownForBackdropPath, knownForKey, knownForTitles, departmentLabel, libraryRanking, personCalendarDate, personPageStyle, rankLibraryItems, sortCredits, splitFilmography } = await import('./personCredits.js')

// The most popular come first, a title with no popularity goes last by name, the pinned title leads.
const credit = (id, title, popularity, extra) => ({ id, title, mediaType: 'movie', posterPath: `/${id}.jpg`, popularity, ...extra })
const list = [credit(1, 'Beta', 5), credit(2, 'Alpha', undefined), credit(3, 'Gamma', 50), credit(4, 'Delta', undefined)]
assert.deepEqual(sortCredits(list, 'popularity').map((c) => c.title), ['Gamma', 'Beta', 'Alpha', 'Delta'])
assert.deepEqual(sortCredits(list.slice(0, 3), 'popularity', 'movie:2').map((c) => c.title), ['Alpha', 'Gamma', 'Beta'])
assert.deepEqual(sortCredits(list.slice(0, 3), 'popularity', 'movie:99').map((c) => c.title), ['Gamma', 'Beta', 'Alpha'])

// Known for: the series with the most episodes when one ran long, else the highest billed.
const cast = [
  { id: 1, mediaType: 'movie', backdropPath: '/a.jpg', order: 0, voteCount: 10 },
  { id: 2, mediaType: 'tv', backdropPath: '/b.jpg', order: 1, episodeCount: 120, voteCount: 5 },
  { id: 3, mediaType: 'movie', backdropPath: '/c.jpg', order: 20, voteCount: 9000 },
]
assert.equal(knownForBackdropPath(cast), '/b.jpg')
assert.equal(knownForKey(cast, []), 'tv:2')
assert.equal(knownForBackdropPath(cast.slice(0, 1).concat(cast.slice(2))), '/a.jpg')

// The library's own titles take their order from what Seerr says of them.
const ranking = libraryRanking({ cast: [credit(10, 'X', 5), credit(11, 'Y', 80), credit(12, 'Z', 1)], crew: [] })
const lib = (id, tmdb, rating) => ({ Id: id, Type: 'Movie', ProviderIds: { Tmdb: tmdb }, CommunityRating: rating })
assert.deepEqual(rankLibraryItems([lib('a', '10'), lib('b', '11'), lib('c', '12'), lib('d', '99', 9)], ranking).map((i) => i.Id), ['b', 'a', 'c', 'd'])
assert.equal(rankLibraryItems([lib('a', '10')], null).length, 1)

// Popularity keeps the server's order for the filmography, and a title held twice is one card.
const films = [{ Id: '1', Type: 'Movie', Name: 'Zed', ProductionYear: 2000 }, { Id: '2', Type: 'Movie', Name: 'zed', ProductionYear: 2000 }, { Id: '3', Type: 'Movie', Name: 'Abe', ProductionYear: 1990 }]
assert.deepEqual(splitFilmography(films, undefined, 'popularity').movies.map((m) => m.Id), ['1', '3'])
assert.deepEqual(splitFilmography(films, undefined, 'alphabetical').movies.map((m) => m.Id), ['3', '1'])
// Popularity re-ranks the library's titles by Seerr's ranking once it is known, and two titles with one name and year but
// different TMDB ids are two cards.
const ranked = [lib('a', '10'), lib('b', '11'), lib('c', '12')].map((m, i) => ({ ...m, Name: 'T' + i, ProductionYear: 2001 }))
assert.deepEqual(splitFilmography(ranked, undefined, 'popularity', ranking).movies.map((m) => m.Id), ['b', 'a', 'c'])
assert.deepEqual(splitFilmography(ranked, undefined, 'popularity').movies.map((m) => m.Id), ['a', 'b', 'c'])
const twins = [{ Id: 'x', Type: 'Movie', Name: 'Dune', ProductionYear: 1984, ProviderIds: { Tmdb: '1' } }, { Id: 'y', Type: 'Movie', Name: 'Dune', ProductionYear: 1984, ProviderIds: { Tmdb: '2' } }]
assert.equal(splitFilmography(twins).movies.length, 2)
// The person page's stand-in backdrop: the best rated movie or series held that has one, the first of a tie.
const held = (Id, CommunityRating, Type = 'Movie', tags = ['t']) => ({ Id, Type, CommunityRating, BackdropImageTags: tags })
assert.equal(bestRatedWithBackdrop([held('a', 6), held('ep', 9, 'Episode'), held('bare', 8, 'Movie', []), held('b', 7, 'Series'), held('c', 7)]).Id, 'b')
assert.equal(bestRatedWithBackdrop([held('a', undefined)]).Id, 'a')
assert.equal(bestRatedWithBackdrop([held('ep', 9, 'Episode')]), null)
assert.equal(bestRatedWithBackdrop(null), null)
// An actor's page takes its own layout when one is picked, and everything else keeps the details style.
const styles = (personScreenStyle) => ({ detailScreenStyle: 'v9', personScreenStyle })
assert.equal(personPageStyle(styles('v1'), 'Person'), 'v1')
assert.equal(personPageStyle(styles('v1'), 'Movie'), 'v9')
assert.equal(personPageStyle(styles('same'), 'Person'), 'v9')
assert.equal(personPageStyle(styles(undefined), 'Person'), 'v9')
assert.equal(personPageStyle(styles('v1'), undefined), 'v9')
// Spotlight's Known For row: the main parts, the most voted first, with no talk shows or appearances as themselves.
const parts = [
  { id: 1, backdropPath: '/1.jpg', voteCount: 10, order: 0 },
  { id: 2, backdropPath: '/2.jpg', voteCount: 90, order: 1 },
  { id: 3, backdropPath: '/3.jpg', voteCount: 500, genreIds: [10767] },
  { id: 4, backdropPath: '/4.jpg', voteCount: 400, character: 'Self' },
  { id: 5, backdropPath: '/5.jpg', voteCount: 50, order: 2 },
]
assert.deepEqual(knownForTitles(parts, 12).map((c) => c.id), [2, 5, 1])
assert.deepEqual(knownForTitles(parts, 2).map((c) => c.id), [2, 5])
assert.deepEqual(knownForTitles(undefined, 12), [])
// A server east of UTC keeps a birthday as its own midnight, which is the evening before in UTC. West of UTC it is the
// small hours of the day itself.
const day = (value) => { const d = personCalendarDate(value); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` }
assert.equal(day('1940-04-24T21:00:00.0000000Z'), '1940-4-25')
assert.equal(day('1940-12-31T22:00:00.0000000Z'), '1941-1-1')
assert.equal(day('1940-04-25T00:00:00.0000000Z'), '1940-4-25')
assert.equal(day('1940-04-25T05:00:00.0000000Z'), '1940-4-25')
assert.equal(day('1940-04-25'), '1940-4-25')
assert.equal(personCalendarDate('0001-01-01T00:00:00.0000000Z'), null)
// Out of the box an actor is drawn in Spotlight, whatever the details screens use.
const { defaultSettings } = await import('../context/defaultSettings.js')
assert.equal(personPageStyle({ ...defaultSettings, detailScreenStyle: 'v1' }, 'Person'), 'v3')
// TMDB names a department in English; one the app has no word for stays as it came.
assert.equal(departmentLabel('Acting'), 'Acting')
assert.equal(departmentLabel('Something New'), 'Something New')
assert.equal(departmentLabel(''), '')
console.log('personCredits ok')
