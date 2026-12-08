// The artwork Home's cards pick, kept out of the card components so the Settings preview can
// pick the same pictures without pulling the cards in.

import {getImageUrl, toAbsoluteImageUrl} from '../../../utils/helpers.js';
import {externalArtwork} from '../../../utils/externalArtwork.js';
import {modernCardMetrics} from './modernCardLayout.js';

// The wide artwork a row asked for, or null when the item carries none of it. Handing
// back the url rather than a yes or no is what keeps the card shape and the picture it
// ends up holding from ever disagreeing.
export const requestedArtwork = (item, imageType, serverUrl, width = 400) => {
	// A merged library has no artwork of its own and borrows another library's.
	const artId = item._imageItemId || item.Id;
	// Each address carries its picture's tag where the item names it, so the TV keeps the picture
	// in its cache (helpers.js getBackdropTag). Borrowed art's tags aren't the item's own.
	const own = artId === item.Id ? (item.ImageTags || {}) : {};
	const ownBackdrop = artId === item.Id ? item.BackdropImageTags?.[0] : undefined;
	if (imageType === 'backdrop') {
		if (item.BackdropImageTags?.length > 0) {
			return getImageUrl(serverUrl, artId, 'Backdrop', {tag: ownBackdrop, maxWidth: width, quality: 80});
		}
		if (item.ParentBackdropItemId) {
			return getImageUrl(serverUrl, item.ParentBackdropItemId, 'Backdrop', {tag: item.ParentBackdropImageTags?.[0], maxWidth: width, quality: 80});
		}
		if (item.ImageTags?.Thumb) {
			return getImageUrl(serverUrl, artId, 'Thumb', {tag: own.Thumb, maxWidth: width, quality: 80});
		}
		// A title matched from an outside list keeps the list's backdrop when the library has no wide art for it.
		if (item._resolvedFromExternal && item._externalBackdropUrl) {
			return toAbsoluteImageUrl(item._externalBackdropUrl, serverUrl);
		}
	}
	if (imageType === 'thumb') {
		if (item.ImageTags?.Thumb) {
			return getImageUrl(serverUrl, artId, 'Thumb', {tag: own.Thumb, maxWidth: width, quality: 80});
		}
		if (item.ParentThumbItemId) {
			return getImageUrl(serverUrl, item.ParentThumbItemId, 'Thumb', {tag: item.ParentThumbImageTag, maxWidth: width, quality: 80});
		}
		if (item.BackdropImageTags?.length > 0) {
			return getImageUrl(serverUrl, artId, 'Backdrop', {tag: ownBackdrop, maxWidth: width, quality: 80});
		}
	}
	if (imageType === 'banner') {
		if (item.ImageTags?.Banner) {
			return getImageUrl(serverUrl, artId, 'Banner', {tag: own.Banner, maxWidth: 1200, quality: 80});
		}
		if (item.ImageTags?.Thumb) {
			return getImageUrl(serverUrl, artId, 'Thumb', {tag: own.Thumb, maxWidth: 1200, quality: 80});
		}
		if (item.BackdropImageTags?.length > 0) {
			return getImageUrl(serverUrl, artId, 'Backdrop', {tag: ownBackdrop, maxWidth: 1200, quality: 80});
		}
	}
	if (imageType === 'logo') {
		if (item.ImageTags?.Logo) {
			return getImageUrl(serverUrl, artId, 'Logo', {tag: own.Logo, maxWidth: width, quality: 80});
		}
		if (item.ParentLogoItemId) {
			return getImageUrl(serverUrl, item.ParentLogoItemId, 'Logo', {tag: item.ParentLogoImageTag, maxWidth: width, quality: 80});
		}
	}
	return null;
};

// The artwork an episode can show, each one carrying whether it's wide so the
// card can take its shape from the picture it ended up with. An episode still is
// its Primary image, episodes carry no Thumb tag of their own.
export const episodeArtwork = (item, serverUrl, imageType, useSeriesArt, width = 400) => {
	const wide = (url) => (url ? {url, wide: true} : null);
	const seriesWide = (item.ParentThumbItemId
		&& wide(getImageUrl(serverUrl, item.ParentThumbItemId, 'Thumb', {tag: item.ParentThumbImageTag, maxWidth: width, quality: 80})))
		|| (item.ParentBackdropItemId
			&& wide(getImageUrl(serverUrl, item.ParentBackdropItemId, 'Backdrop', {tag: item.ParentBackdropImageTags?.[0], maxWidth: width, quality: 80})))
		|| null;
	// Without a series poster a poster row takes the season's, but only one the server named,
	// since a guessed one that fails to load leaves the card with no picture.
	const posterId = item.SeriesPrimaryImageTag ? item.SeriesId
		: imageType === 'poster' && item.ParentPrimaryImageTag && item.ParentPrimaryImageItemId;
	const posterTag = item.SeriesPrimaryImageTag || item.ParentPrimaryImageTag;
	// Silo hands back no url for a picture it hasn't stored, which counts as no poster.
	const posterUrl = posterId && getImageUrl(serverUrl, posterId, 'Primary', {tag: posterTag, maxHeight: 300, quality: 80});
	const seriesPoster = posterUrl ? {url: posterUrl, wide: false} : null;
	// Silo sends a Continue Watching episode's still as its backdrop, with the season poster as its poster.
	const still = wide(item.ImageTags?.Primary
		? getImageUrl(serverUrl, item.Id, 'Primary', {tag: item.ImageTags.Primary, maxWidth: width, quality: 80})
		: item.BackdropImageTags?.length > 0
			? getImageUrl(serverUrl, item.Id, 'Backdrop', {tag: item.BackdropImageTags[0], maxWidth: width, quality: 80})
			: null);

	if (!useSeriesArt) return still || seriesWide || seriesPoster;
	// A poster row wants the series poster, anything wider wants the series thumb.
	const preferred = imageType === 'poster'
		? (seriesPoster || seriesWide)
		: (seriesWide || seriesPoster);
	return preferred || still;
};

// An episode's art on a classic card. A card that stays wide under Poster (Favorite Episodes) takes the
// series' wide art rather than a stretched poster, and the season poster when it has nothing else.
export const classicEpisodeArtwork = (item, serverUrl, imageType, shape, useSeriesArt) => {
	if (imageType !== 'poster' || shape !== 'landscape') return episodeArtwork(item, serverUrl, imageType, useSeriesArt);
	return episodeArtwork(item, serverUrl, 'thumb', useSeriesArt) || episodeArtwork(item, serverUrl, imageType, useSeriesArt);
};

// The artwork a Modern card holds when the row's image type is not the poster. A card that has it is a wide one,
// the shape the library tiles use, so it holds still and shows the picture chosen.
export const modernRowArtwork = (item, rowImageType, {serverUrl, isLibraryRow, posterSize, useSeriesThumbnails}) => {
	if (!item || !rowImageType || rowImageType === 'poster') return null;
	const external = externalArtwork(item, rowImageType, serverUrl);
	if (external) return external;
	if (item._external) return null;
	if (item.Type === 'MusicAlbum' || item.Type === 'Audio' || item.Type === 'Genre') return null;
	// The My Media tiles draw their own artwork, and a library is no title with a backdrop of its own.
	if (isLibraryRow || item.Type === 'CollectionFolder' || item.isLibraryTile) return null;
	const width = modernCardMetrics({posterSize}).expandedWidth;
	// A banner is five times as wide as it is tall, which this frame would crop to nothing, so it takes the backdrop.
	const type = rowImageType === 'banner' ? 'backdrop' : rowImageType;
	if (item.Type === 'Episode') {
		const art = episodeArtwork(item, serverUrl, type, useSeriesThumbnails, width);
		// A poster is not wide art, so an episode with only that stays a poster card.
		return art && art.wide ? art.url : null;
	}
	return requestedArtwork(item, type, serverUrl, width);
};

// The art a modern card shows, at rest or focused. It asks the server for the size the card draws.
export const modernCardImageUrl = (item, focused, {itemServerUrl, isStaticMyMedia, rowArtwork, seerrWide, useSeriesThumbnails, posterSize}) => {
	if (!item) return null;
	const {imageHeight: posterHeight, expandedWidth: wideWidth} = modernCardMetrics({posterSize});

	// The titled thumb a focused Seerr title grows into comes ahead of the plain backdrop its row asked for.
	if (seerrWide) return toAbsoluteImageUrl(seerrWide, itemServerUrl);
	if (rowArtwork) return rowArtwork;

	const providerIds = item.ProviderIds || {};
	const externalPoster = item._externalPosterUrl ||
		providerIds.SeerrPoster ||
		providerIds.SonarrPoster ||
		providerIds.RadarrPoster ||
		providerIds.LidarrPoster ||
		providerIds.ReadarrPoster;

	// A title the server owns shows the library's own art, with the outside poster as the
	// last resort further down.
	if ((item._external || externalPoster) && !item._resolvedFromExternal) {
		if (focused && item._externalBackdropUrl) {
			return toAbsoluteImageUrl(item._externalBackdropUrl, itemServerUrl);
		}
		if (externalPoster) {
			return toAbsoluteImageUrl(externalPoster, itemServerUrl);
		}
	}

	if (item.Type === 'Episode') {
		// An episode at rest wears its series poster. The image tag only names the
		// exact version when the server sent one, so a missing tag still asks the
		// series itself rather than letting a cropped episode still stand in.
		const seriesPosterId = (item.SeriesPrimaryImageTag && item.SeriesId) || item.ParentPrimaryImageItemId || item.SeriesId;
		const seriesPosterTag = item.SeriesPrimaryImageTag && seriesPosterId === item.SeriesId
			? item.SeriesPrimaryImageTag
			: seriesPosterId === item.ParentPrimaryImageItemId ? item.ParentPrimaryImageTag : undefined;
		const seriesPoster = seriesPosterId
			? getImageUrl(itemServerUrl, seriesPosterId, 'Primary', {tag: seriesPosterTag, maxHeight: posterHeight, quality: 80})
			: null;
		const seriesThumb = item.ParentThumbItemId
			? getImageUrl(itemServerUrl, item.ParentThumbItemId, 'Thumb', {tag: item.ParentThumbImageTag, maxWidth: wideWidth, quality: 80})
			: null;
		const episodeThumb = item.ImageTags?.Primary
			? getImageUrl(itemServerUrl, item.Id, 'Primary', {tag: item.ImageTags.Primary, maxWidth: wideWidth, quality: 80})
			: item.ImageTags?.Thumb
				? getImageUrl(itemServerUrl, item.Id, 'Thumb', {tag: item.ImageTags.Thumb, maxWidth: wideWidth, quality: 80})
				: item.BackdropImageTags?.length > 0
					? getImageUrl(itemServerUrl, item.Id, 'Backdrop', {tag: item.BackdropImageTags[0], maxWidth: wideWidth, quality: 80})
					: item.ParentBackdropItemId
						? getImageUrl(itemServerUrl, item.ParentBackdropItemId, 'Backdrop', {tag: item.ParentBackdropImageTags?.[0], maxWidth: wideWidth, quality: 80})
						: null;

		if (focused) {
			return (useSeriesThumbnails ? (seriesThumb || episodeThumb) : (episodeThumb || seriesThumb)) || seriesPoster;
		} else {
			return seriesPoster || episodeThumb || seriesThumb;
		}
	}

	if (item.Type === 'Genre' && item._representative) {
		const rep = item._representative;
		const repServerUrl = itemServerUrl;
		if (focused) {
			if (rep.ImageTags?.Thumb) {
				return getImageUrl(repServerUrl, rep.Id, 'Thumb', {tag: rep.ImageTags.Thumb, maxWidth: wideWidth, quality: 80});
			}
			if (rep.BackdropImageTags?.length > 0) {
				return getImageUrl(repServerUrl, rep.Id, 'Backdrop', {tag: rep.BackdropImageTags[0], maxWidth: wideWidth, quality: 80});
			}
		}
		if (rep.ImageTags?.Primary) {
			return getImageUrl(repServerUrl, rep.Id, 'Primary', {tag: rep.ImageTags.Primary, maxHeight: posterHeight, quality: 80});
		}
	}

	if (item.Type === 'Movie' || item.Type === 'Series' || item.Type === 'BoxSet') {
		if (focused) {
			if (item.ImageTags?.Thumb) {
				return getImageUrl(itemServerUrl, item.Id, 'Thumb', {tag: item.ImageTags.Thumb, maxWidth: wideWidth, quality: 80});
			}
			if (item.ParentThumbItemId) {
				return getImageUrl(itemServerUrl, item.ParentThumbItemId, 'Thumb', {tag: item.ParentThumbImageTag, maxWidth: wideWidth, quality: 80});
			}
			if (item.BackdropImageTags?.length > 0) {
				return getImageUrl(itemServerUrl, item.Id, 'Backdrop', {tag: item.BackdropImageTags[0], maxWidth: wideWidth, quality: 80});
			}
			if (item._externalBackdropUrl) {
				return toAbsoluteImageUrl(item._externalBackdropUrl, itemServerUrl);
			}
		}
		if (item.ImageTags?.Primary) {
			return getImageUrl(itemServerUrl, item.Id, 'Primary', {tag: item.ImageTags.Primary, maxHeight: posterHeight, quality: 80});
		}
	}

	if (item.Type === 'CollectionFolder' || item.isLibraryTile) {
		// A merged library has no artwork of its own and borrows its first library's.
		const libraryImageId = item._imageItemId || item.Id;
		const libraryTags = libraryImageId === item.Id ? (item.ImageTags || {}) : {};
		if (isStaticMyMedia || focused) {
			if (item.ImageTags?.Thumb) {
				return getImageUrl(itemServerUrl, libraryImageId, 'Thumb', {tag: libraryTags.Thumb, maxWidth: wideWidth, quality: 80});
			}
			if (item.BackdropImageTags?.length > 0) {
				return getImageUrl(itemServerUrl, libraryImageId, 'Backdrop', {tag: libraryImageId === item.Id ? item.BackdropImageTags[0] : undefined, maxWidth: wideWidth, quality: 80});
			}
		}

		if (!isStaticMyMedia && item.ImageTags?.Primary) {
			return getImageUrl(itemServerUrl, libraryImageId, 'Primary', {tag: libraryTags.Primary, maxHeight: posterHeight, quality: 80});
		}
		if (item.ImageTags?.Thumb) {
			return getImageUrl(itemServerUrl, libraryImageId, 'Thumb', {tag: libraryTags.Thumb, maxWidth: wideWidth, quality: 80});
		}
		if (item.ImageTags?.Primary) {
			return getImageUrl(itemServerUrl, libraryImageId, 'Primary', {tag: libraryTags.Primary, maxWidth: wideWidth, quality: 80});
		}
	}

	if (item.Type === 'Audio' && item.AlbumId && item.AlbumPrimaryImageTag) {
		return getImageUrl(itemServerUrl, item.AlbumId, 'Primary', {tag: item.AlbumPrimaryImageTag, maxHeight: posterHeight, quality: 80});
	}

	if (focused) {
		if (item.ImageTags?.Thumb) {
			return getImageUrl(itemServerUrl, item.Id, 'Thumb', {tag: item.ImageTags.Thumb, maxWidth: wideWidth, quality: 80});
		}
		if (item.ParentThumbItemId) {
			return getImageUrl(itemServerUrl, item.ParentThumbItemId, 'Thumb', {tag: item.ParentThumbImageTag, maxWidth: wideWidth, quality: 80});
		}
		if (item.BackdropImageTags?.length > 0) {
			return getImageUrl(itemServerUrl, item.Id, 'Backdrop', {tag: item.BackdropImageTags[0], maxWidth: wideWidth, quality: 80});
		}
	}

	if (item.ImageTags?.Primary) {
		return getImageUrl(itemServerUrl, item.Id, 'Primary', {tag: item.ImageTags.Primary, maxHeight: posterHeight, quality: 80});
	}

	if (externalPoster) {
		return toAbsoluteImageUrl(externalPoster, itemServerUrl);
	}

	return null;
};
