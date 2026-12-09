import * as seerrApi from '../../services/seerrApi.js'
import { fetchWithTimeout } from '../../utils/fetchTimeout.js'
import { uiLocale } from '../../utils/uiLocale.js'

// A biography for a person the server holds none for: the Wikipedia of the app's language first, else
// TMDB's English one through Seerr. Wikidata names the article from the TMDB person id (property P4985).
const TIMEOUT_MS = 6000

const SOURCES = {
  json: async (url) => {
    const res = await fetchWithTimeout(url, {}, TIMEOUT_MS)
    if (!res.ok) throw new Error(`Wikipedia answered ${res.status}`)
    return res.json()
  },
  english: async (tmdbId) => (await seerrApi.getPerson(tmdbId, 'en'))?.biography,
}

const flat = (text) => String(text || '').replace(/\s+/g, ' ').trim()

const fromWikipedia = async (tmdbId, language, json) => {
  const site = `https://${language}.wikipedia.org`
  const query = `SELECT ?article WHERE { ?p wdt:P4985 "${tmdbId}" . ?article schema:about ?p ; schema:isPartOf <${site}/> } LIMIT 1`
  const found = await json(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`)
  const title = found?.results?.bindings?.[0]?.article?.value?.split('/wiki/')[1]
  if (!title) return ''
  const page = await json(
    `${site}/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&format=json&formatversion=2&origin=*&titles=${encodeURIComponent(decodeURIComponent(title))}`,
  )
  const text = flat(page?.query?.pages?.[0]?.extract)
  // Wikipedia's licence asks for the source to be named.
  return text ? `${text} (Wikipedia)` : ''
}

// Kept for the session, so a person is asked about once. A failure is not kept.
const kept = new Map()

export const personBio = async (tmdbId, language = uiLocale(), sources = SOURCES) => {
  const id = String(tmdbId || '')
  // Only a number goes into the query.
  if (!/^\d+$/.test(id)) return ''
  const wiki = String(language || '').split('-')[0].toLowerCase()
  const key = `${wiki}:${id}`
  if (kept.has(key)) return kept.get(key)
  let failed = false
  const miss = () => {
    failed = true
    return ''
  }
  let text = /^[a-z]{2,3}$/.test(wiki) && wiki !== 'en' ? await fromWikipedia(id, wiki, sources.json).catch(miss) : ''
  if (!text) text = flat(await Promise.resolve(sources.english(id)).catch(miss))
  if (!failed) kept.set(key, text)
  return text
}
