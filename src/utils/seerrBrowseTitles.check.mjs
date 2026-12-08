import assert from 'node:assert/strict'
import { stubUnloadable } from '../../scripts/stubUnloadable.mjs'

stubUnloadable()
const { filterSearchResults, filterTitlesByName, mergeTitles } = await import('./seerrBrowseFilters.js')

const a = { id: 1, title: 'Amélie', mediaType: 'movie', genreIds: [35] }
const b = { id: 1, name: 'Show', mediaType: 'tv', genreIds: [18] }
// A title is told by its type and id, so a movie and a show can share an id.
assert.deepEqual(mergeTitles([a], [{ id: 1 }, b], 'movie'), [a, b])
assert.deepEqual(filterTitlesByName([a, b], 'amelie'), [a])
assert.deepEqual(filterTitlesByName([a, b], ' '), [a, b])
assert.deepEqual(filterSearchResults([a, b], { mediaType: 'movie', genreId: 35 }), [a])
assert.deepEqual(filterSearchResults([a, b], { mediaType: 'movie', genreId: 18 }), [])
assert.deepEqual(filterSearchResults([a, b], { mediaType: 'tv' }), [b])
