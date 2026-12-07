import * as playback from '../../services/playback';
import {getDeviceProfile} from '../../services/deviceProfile';
import {getFromStorage} from '../../services/storage';
import {isTizen} from '../../platform';

// Some servers list the reasons on the source. Jellyfin leaves them off and only writes them into
// the url it would transcode from.
const transcodeReasonsOf = (source, result) => {
	const listed = source.TranscodeReasons || source.TranscodingReasons || result?.TranscodeReasons;
	if (Array.isArray(listed) && listed.length) return listed;
	if (typeof listed === 'string' && listed) return listed.split(',');
	const match = /[?&]TranscodeReasons=([^&]+)/.exec(source.TranscodingUrl || '');
	return match ? decodeURIComponent(match[1]).split(',') : [];
};

// How the server would play the item with the selected tracks, for the direct play line and its
// reasons. It skips services/playback, which would open a live stream and take the session over
// just to print a word.
export const fetchDetailPlaybackInfo = async (api, {
	item,
	itemId,
	serverType,
	mediaSourceId,
	audioStreamIndex,
	subtitleStreamIndex,
	maxBitrate
} = {}) => {
	if (!api?.getPlaybackInfo || !itemId) return null;

	// Silo opens a playback session on getPlaybackInfo, so it is asked through its own preview call with the profile and the cap
	// playback would use (the viewer's own bitrate only, as in playback).
	if (api.previewPlaybackInfo) {
		const deviceProfile = await getDeviceProfile(serverType, {}, api).catch(() => null);
		const maxStreamingBitrate = maxBitrate > 0 ? maxBitrate : serverType === 'silo' ? null : deviceProfile?.MaxStreamingBitrate;
		const body = {EnableDirectPlay: true, EnableDirectStream: true, EnableTranscoding: true};
		if (deviceProfile) body.DeviceProfile = deviceProfile;
		if (maxStreamingBitrate) body.MaxStreamingBitrate = maxStreamingBitrate;
		if (mediaSourceId) body.MediaSourceId = mediaSourceId;
		if (audioStreamIndex != null) body.AudioStreamIndex = audioStreamIndex;
		if (subtitleStreamIndex != null) body.SubtitleStreamIndex = subtitleStreamIndex;
		const result = await api.previewPlaybackInfo(itemId, body);
		const sources = result?.MediaSources || [];
		const source = (mediaSourceId && sources.find((s) => s.Id === mediaSourceId)) || sources[0];
		if (!source) return null;
		return {
			supportsDirectPlay: source.SupportsDirectPlay === true,
			supportsDirectStream: source.SupportsDirectStream === true,
			transcodeReasons: transcodeReasonsOf(source, result),
			directPlayReasons: source.SupportsDirectPlay === true && Array.isArray(source.TranscodeReasons) ? source.TranscodeReasons : [],
			source,
			deviceProfile,
			maxStreamingBitrate
		};
	}

	// What a press of Play would do with the tracks the screen has selected, found by running the start itself without starting
	// anything: the same profile with every setting of this app laid on it, the same bitrate, the same choice of version and
	// audio track, the same questions to the server and the same decision about how it plays. A copy of that decision here
	// drifted from the real one, and a file that plays as it is read as a transcode.
	const settings = (await getFromStorage('settings')) || {};
	const preview = await playback.getPlaybackInfo(itemId, {
		item,
		serverType,
		mediaSourceId,
		audioStreamIndex,
		subtitleStreamIndex,
		maxBitrate: maxBitrate > 0 ? maxBitrate : (settings.maxBitrate || undefined),
		// Prefer Transcoding turns direct play off for every start, which the player reads the same way.
		enableDirectPlay: !settings.preferTranscode,
		enableDirectStream: !settings.preferTranscode,
		forceDirectPlay: settings.forceDirectPlay,
		stereoUpmixEnabled: settings.stereoUpmixEnabled,
		// The Samsung player opens a file on its first audio track, and queues a switch to the pick.
		directPlayOpensFirstAudio: isTizen(),
		switchInPlayer: isTizen(),
		dryRun: true
	});
	if (!preview?.mediaSource) return null;

	const {mediaSource: source, playMethod} = preview;
	return {
		supportsDirectPlay: playMethod === playback.PlayMethod.DirectPlay,
		supportsDirectStream: playMethod === playback.PlayMethod.DirectStream,
		// Only some servers say why they would transcode, so nothing here means no reason was given rather than that there is no reason.
		transcodeReasons: transcodeReasonsOf(source),
		directPlayReasons: [],
		source,
		deviceProfile: preview.deviceProfile,
		maxStreamingBitrate: preview.maxBitrate,
		// The track the start would use, which is not the one asked for when that one cannot be played.
		audioStreamIndex: preview.audioStreamIndex,
		// The server builds the picked track, because the player opens on another codec.
		audioBuilt: preview.audioBuilt,
		openingAudioCodec: preview.openingAudioCodec
	};
};
