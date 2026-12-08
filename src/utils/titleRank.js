import {foldForSearch} from './accentFolding';

// Closer to what was typed ranks first: the exact title, then the exact title without its leading The, A or An (so
// Flash finds The Flash before Flash Gordon), then one that starts with it, then one that contains it, then the rest.
// The order the results arrive in settles every tie, which for Seerr is its own best first order. A title is judged by
// its best name, the shown one or the one it was made under, so a translated title is found by what it is called elsewhere.
const LEADING_ARTICLE = /^(the|an|a)\s+(?=\S)/;
const withoutArticle = (name) => name.replace(LEADING_ARTICLE, '');

const titleMatchRank = (title, typed) => {
	const name = foldForSearch(title || '');
	if (!typed) return 4;
	if (name === typed) return 0;
	const bare = withoutArticle(name);
	const bareTyped = withoutArticle(typed);
	if (bare === bareTyped) return 1;
	if (name.startsWith(typed) || bare.startsWith(bareTyped)) return 2;
	return name.includes(typed) || bare.includes(bareTyped) ? 3 : 4;
};

// Seerr's results, the closest to what was typed first.
export const rankSeerrByTitle = (items, query) => {
	const typed = foldForSearch((query || '').trim());
	const rankOf = (item) => Math.min(...[item.title, item.name, item.originalTitle, item.originalName].filter(Boolean).map((n) => titleMatchRank(n, typed)), 4);
	return (items || [])
		.map((item, order) => ({item, order, rank: rankOf(item)}))
		.sort((a, b) => (a.rank - b.rank) || (a.order - b.order))
		.map(({item}) => item);
};

// How many titles the Most relevant row holds, which is about one row of cards.
const MOST_RELEVANT_COUNT = 6;

// A Seerr search mixes films and series, so its tab opens on the titles that best match across both
// and then holds a row for each. `ranked` is what rankSeerrByTitle gave.
export const seerrSections = (ranked) => {
	const byType = [
		{key: 'movie', items: ranked.filter((item) => item.mediaType === 'movie')},
		{key: 'tv', items: ranked.filter((item) => item.mediaType !== 'movie')}
	].filter((section) => section.items.length > 0);
	// One type with a row's worth of titles would only be said twice.
	const repeatsItself = byType.length === 1 && ranked.length <= MOST_RELEVANT_COUNT;
	return byType.length && !repeatsItself ? [{key: 'top', items: ranked.slice(0, MOST_RELEVANT_COUNT)}, ...byType] : byType;
};
