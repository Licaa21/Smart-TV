// The labels a library puts on anime: the genre list and the tags, on the item or on its series.
export const hasAnimeLabel = (item) => [
	...(item?.Genres || []),
	...(item?.GenreItems || []).map((genre) => genre?.Name),
	...(item?.Tags || []),
	...(item?.SeriesGenres || [])
].some((label) => String(label || '').trim().toLowerCase() === 'anime');

/**
 * The audio settings a title is picked with. Anime has a language of its own, and where that is left
 * empty it follows the default one, so nothing changes until it is set.
 * @param {Object} settings - the app settings
 * @param {boolean} anime - whether the title is anime
 * @returns {Object} settings to hand to selectPreferredAudioStream
 */
export const audioSettingsFor = (settings, anime) => {
	if (!anime || !settings?.animeAudioLanguage) return settings;
	return {
		...settings,
		audioLanguage: settings.animeAudioLanguage,
		fallbackAudioLanguage: settings.animeFallbackAudioLanguage || ''
	};
};

// Whether a title is anime, by the labels on it or on its series. An episode carries no genres of its
// own on most servers, so the series is read once per server and kept. An item that came without
// genres or tags and has no series is read itself. readItem(item, id) reads one item from the item's
// own server.
const animeBySeries = new Map();
export const ANIME_LOOKUP_WAIT_MS = 4000;
export const isAnimeItem = async (item, readItem) => {
	if (!item) return false;
	if (hasAnimeLabel(item)) return true;
	const lookupId = item.SeriesId || (item.Genres || item.Tags ? null : item.Id);
	if (!lookupId) return false;
	const key = `${item._serverUrl || ''}|${lookupId}`;
	try {
		if (!animeBySeries.has(key)) {
			const lookup = Promise.resolve(readItem(item, lookupId)).then(hasAnimeLabel);
			animeBySeries.set(key, lookup);
			lookup.catch(() => animeBySeries.delete(key));
		}
		// Playback and the details screen wait on this, so a slow server does not hold them for long.
		// The lookup carries on and is there for the next episode.
		let timer;
		try {
			return await Promise.race([
				animeBySeries.get(key),
				new Promise((resolve) => { timer = setTimeout(() => resolve(false), ANIME_LOOKUP_WAIT_MS); })
			]);
		} finally {
			clearTimeout(timer);
		}
	} catch (e) {
		return false;
	}
};

// The settings an item's audio track is picked with. Nothing is looked up while no anime language is
// set. The subtitle logic keeps the default settings, since foreign mode compares the audio with the
// language the viewer understands, which anime does not change.
export const audioSettingsForItem = async (settings, item, readItem) =>
	settings?.animeAudioLanguage ? audioSettingsFor(settings, await isAnimeItem(item, readItem)) : settings;
