// A Seerr series' seasons and episodes, dressed as the library's own.
//
// The details screens draw Season and Episode items, and there is no Jellyfin item behind these, so
// the TMDB payload is mapped across the way seerrDetailItem does for the title itself. Artwork comes
// as a finished url, since it lives on TMDB.

import * as seerrApi from '../services/seerrApi';
import {serverLogger} from '../services/serverLogger';
import {tmdbAvailable, tmdbGet} from '../services/tmdbProxy';
import {isEnglish} from './metadataLanguage';
import {seasonFromTmdb} from './tmdbText';
import {isSeerrOnlyItem} from './seerrTarget';
import $L from '../services/i18n.js';

const TICKS_PER_MINUTE = 600000000;
const FALLBACK_LANGUAGE = 'en-US';
let lastLogged = '';

const seriesIdOf = (details) => `seerr-tv-${details.id}`;

// What a season or episode stands for is told apart from a library one by this mark, which keeps a
// press on one from trying to open a page the library has none of.
export const isSeerrPseudo = (item) => Boolean(item?._seerrPseudo);

// TMDB names a season it has no translation for "Season 1" or "Specials", in English. Left unnamed, the tab
// takes the app's own label instead, which is in the viewer's language.
const GENERIC_NAME = /^(season|specials)\s*\d*$/i;

// A season with no episodes yet, an announced one, has nothing to show. Season 0, the specials, is left out
// whatever it holds, since those are extras and not part of the run.
export const seerrSeasonItems = (details) => (details?.seasons || [])
	.filter((season) => season && Number.isInteger(season.seasonNumber) && season.seasonNumber > 0 && season.episodeCount > 0)
	.map((season) => ({
		Id: `${seriesIdOf(details)}-s${season.seasonNumber}`,
		Type: 'Season',
		Name: GENERIC_NAME.test(String(season.name || '').trim()) ? '' : season.name || '',
		Overview: season.overview || '',
		IndexNumber: season.seasonNumber,
		SeriesName: details.name || details.title || '',
		ChildCount: season.episodeCount || 0,
		ProviderIds: {Tmdb: String(details.id)},
		UserData: {},
		_external: true,
		_seerrPseudo: true,
		_externalPosterUrl: season.posterPath ? seerrApi.getImageUrl(season.posterPath, 'w342') : null
	}));

// The seasons Classic and Modern list for a show only Seerr knows, named for the viewer's language.
export const seerrOnlySeasons = (item, details) => (item?.Type === 'Series' && isSeerrOnlyItem(item)
	? seerrSeasonItems(details).map((x) => ({...x, Name: x.Name || `${$L('Season')} ${x.IndexNumber}`}))
	: []);

// An episode nobody has rated still comes with a score, a flat 1.0 on a row of cards, so a score only counts
// with a few votes behind it. An answer that gives no vote count is trusted above that flat score.
const MIN_VOTES = 3;
const hasRealRating = (episode) => (Number.isFinite(episode.voteCount)
	? episode.voteCount >= MIN_VOTES && episode.voteAverage > 0
	: episode.voteAverage > 1);

const namesOf = (people, jobs) => (Array.isArray(people) ? people : [])
	.filter((person) => person && person.name && (!jobs || jobs.indexOf(String(person.job || '').toLowerCase()) !== -1))
	.map((person) => person.name)
	.filter((name, at, all) => all.indexOf(name) === at);

// A guest star with the id that opens their page and the photo TMDB has, whichever way the answer spells it.
const guestStarsOf = (people) => (Array.isArray(people) ? people : [])
	.filter((person) => person && person.name)
	.slice(0, 8)
	.map((person) => {
		const photo = person.profilePath || person.profile_path;
		return {
			id: person.id != null ? String(person.id) : '',
			name: person.name,
			character: person.character || '',
			photo: photo ? seerrApi.getImageUrl(photo, 'w185') : null
		};
	});

export const seerrEpisodeItems = (season, details) => (season?.episodes || []).map((episode) => {
	const still = episode.stillPath ? seerrApi.getImageUrl(episode.stillPath, 'w500') : null;
	return {
		Id: `${seriesIdOf(details)}-s${episode.seasonNumber}e${episode.episodeNumber}`,
		Type: 'Episode',
		Name: episode.name || '',
		Overview: episode.overview || '',
		IndexNumber: episode.episodeNumber,
		ParentIndexNumber: episode.seasonNumber != null ? episode.seasonNumber : season.seasonNumber,
		PremiereDate: episode.airDate || null,
		RunTimeTicks: episode.runtime > 0 ? episode.runtime * TICKS_PER_MINUTE : null,
		CommunityRating: hasRealRating(episode) ? episode.voteAverage : null,
		_voteCount: episode.voteCount > 0 ? episode.voteCount : 0,
		_directors: namesOf(episode.crew, ['director']),
		_writers: namesOf(episode.crew, ['writer', 'screenplay', 'story', 'teleplay']),
		_guestStars: guestStarsOf(episode.guestStars),
		SeriesName: details.name || details.title || '',
		ProviderIds: {Tmdb: String(details.id)},
		UserData: {},
		_external: true,
		_seerrPseudo: true,
		// The still serves wherever a screen asks for an episode's picture, whichever kind it wants.
		_externalPosterUrl: still,
		_externalBackdropUrl: still
	};
});

// Whatever the asked-for language has comes first, and English fills the gaps it leaves, so a
// description or a name is only ever blank when neither language has one.
export const withEnglishGaps = (episodes, english) => {
	const byNumber = new Map(english.map((episode) => [episode.IndexNumber, episode]));
	return episodes.map((episode) => {
		const fallback = byNumber.get(episode.IndexNumber);
		if (!fallback) return episode;
		return {
			...episode,
			Name: episode.Name || fallback.Name,
			Overview: episode.Overview || fallback.Overview
		};
	});
};

// English fills what the first language left empty, and is asked for only when an aired episode has no name or
// description. One that has not aired has no text in any language yet, so it is no reason to ask again.
const withGapsFilled = async (episodes, language, loadEnglish) => {
	if (!language || isEnglish(language)) return episodes;
	const now = Date.now();
	const aired = (episode) => !episode.PremiereDate || new Date(episode.PremiereDate).getTime() <= now;
	if (!episodes.some((episode) => aired(episode) && (!episode.Overview || !episode.Name))) return episodes;
	try {
		return withEnglishGaps(episodes, await loadEnglish());
	} catch (err) {
		return episodes;
	}
};

// One season's episodes in the metadata language. They come from TMDB through the plugin, which holds the key (English is
// asked of Seerr alone). When the plugin cannot give them (no routes yet, no server key) or TMDB cannot be reached, they are Seerr's, which asks TMDB in
// that language with the key it holds. Either way English fills what that language has none of.
export const loadSeerrSeason = async (details, seasonNumber, language) => {
	// Once a series, to say where the words came from and how many episodes came with a description, and how many of
	// those were in the language itself before English filled the rest in (`before` is the list before the filling).
	const report = (from, list, before = list) => {
		const logKey = `${details.id}|${from}|${language}`;
		if (list.length && lastLogged !== logKey) {
			lastLogged = logKey;
			serverLogger.playback('Seerr season text', {from, language, season: seasonNumber, episodes: list.length, withDescription: list.filter((e) => e.Overview).length, descriptionsInLanguage: before.filter((e) => e.Overview).length, namesInLanguage: before.filter((e) => e.Name).length, name: String(list[0].Name || '').slice(0, 30)});
		}
		return list;
	};
	const fromSeerr = async () => {
		const first = seerrEpisodeItems(await seerrApi.getTvSeason(details.id, seasonNumber, language || undefined), details);
		return report('Seerr', await withGapsFilled(first, language, async () => seerrEpisodeItems(await seerrApi.getTvSeason(details.id, seasonNumber, FALLBACK_LANGUAGE), details)), first);
	};
	// English is asked of Seerr alone, as a title's is, and so is a plugin known not to answer
	if (!language || isEnglish(language) || !tmdbAvailable()) return fromSeerr();

	const path = `/tv/${details.id}/season/${seasonNumber}`;
	let episodes;
	try {
		const raw = await tmdbGet(path, language);
		if (!Array.isArray(raw.episodes) || !raw.episodes.length) throw new Error('TMDB gave no episodes');
		episodes = seerrEpisodeItems(seasonFromTmdb(raw), details);
	} catch (err) {
		// Once a series, since a plugin without the routes fails every season of it.
		if (lastLogged !== `${details.id}|failed`) {
			lastLogged = `${details.id}|failed`;
			serverLogger.playback('Seerr season text', {from: 'Seerr, the plugin could not give TMDB text', error: err.message});
		}
		return fromSeerr();
	}

	const own = episodes;
	episodes = await withGapsFilled(episodes, language, async () => seerrEpisodeItems(seasonFromTmdb(await tmdbGet(path, FALLBACK_LANGUAGE)), details));
	return report('TMDB through the plugin', episodes, own);
};
