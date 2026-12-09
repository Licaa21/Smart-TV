import * as settings from '../state/settings.js';

// The Chromium version a user agent names. Samsung's TV browser names its engine without the word Chrome, as the
// number after "like Gecko" (Tizen 6.0: `(KHTML, like Gecko) 76.0.3809.146/6.0 TV Safari/537.36`), and reading
// Chrome/ alone made every Samsung set of Tizen 5 and newer read as the lowest level. The old Tizen 2.4 and 3.0
// WebKit says `Version/2.4` there and stays unread.
export const chromiumMajorOf = (ua) => {
	const text = ua || '';
	const match = text.match(/Chrome\/(\d+)/) || text.match(/like Gecko\)\s+(\d+)(?:\.\d+)+\//);
	return match ? parseInt(match[1], 10) : null;
};

export const computePerfTier = (ua) => {
	const major = chromiumMajorOf(ua);
	if (!(major >= 56)) return 'low';
	if (major < 85) return 'mid';
	return 'high';
};

let detectedTier = null;

const getDetectedPerfTier = () => {
	if (detectedTier === null) {
		detectedTier = computePerfTier(typeof navigator !== 'undefined' ? navigator.userAgent : '');
	}
	return detectedTier;
};

// The Performance Mode setting wins when it names a tier.
export const getPerfTier = () => {
	const mode = settings.get('performanceMode');
	return mode === 'low' || mode === 'mid' || mode === 'high' ? mode : getDetectedPerfTier();
};

// Whether the engine can run an animation on the compositor, so a slide doesn't cost the main thread its frames.
const canSlide = () => typeof window !== 'undefined' && typeof window.Element?.prototype.animate === 'function';

// Someone's own choice wins. Otherwise the High tier glides rows, and the tiers below slide them wherever
// the engine can, since a glide drawn by script on a TV that rasters in software costs more frames than it saves.
export const smoothScrollingFor = (choice) => (typeof choice === 'boolean' ? choice : getPerfTier() === 'high' || canSlide());
