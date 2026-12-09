// A date the server sent, or null when there isn't one. Jellyfin and Emby send .NET's minimum
// date (year 1) for a date they don't have, so that counts as missing too. It's checked before
// any conversion, since local time west of UTC would put it in year 0.
export const parseServerDate = (value) => {
	if (!value || (typeof value !== 'string' && !(value instanceof Date))) return null;
	const date = new Date(value);
	if (Number.isNaN(date.getTime()) || date.getUTCFullYear() <= 1) return null;
	return date;
};

// A day, not a moment: a birthday or a release date. A server sends it as a midnight, UTC's or its own
// (21:00 the evening before from a server three hours east), so the nearest UTC midnight is the one
// meant. Read the result in UTC.
const DAY_MS = 24 * 60 * 60 * 1000;
export const parseServerDay = (value) => {
	const parsed = parseServerDate(value);
	return parsed ? new Date(Math.round(parsed.getTime() / DAY_MS) * DAY_MS) : null;
};
