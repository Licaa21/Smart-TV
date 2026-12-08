import assert from 'node:assert/strict'
import { pickStyleLibrary } from './styleLibrary.js'

const movies = { Id: 'm', CollectionType: 'movies' }
const shows = { Id: 's', CollectionType: 'TvShows' }
assert.equal(pickStyleLibrary([{ Id: 'x' }, shows, movies], 'movies'), movies)
assert.equal(pickStyleLibrary([movies, shows], 'tvshows'), shows)
assert.equal(pickStyleLibrary([shows], 'movies'), shows)
assert.equal(pickStyleLibrary([{ CollectionType: 'movies' }], 'movies'), null)
assert.equal(pickStyleLibrary(null, 'movies'), null)
