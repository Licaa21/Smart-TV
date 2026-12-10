// Where the page's time goes, for the diagnostic report's "Frame timing" line: wraps the few calls the time can hide in
// and adds up what each took. A TV says only how long it froze, not on what, and this needs no developer mode.
// index.jsx puts it in only when diagnostic recording is on at launch, so it costs nothing otherwise.
import {PERSIST_KEY} from './logBuffer.js';

export const timeParts = (now = () => performance.now()) => {
	let sums = {};
	const add = (part, ms) => {
		sums[part] = (sums[part] || 0) + ms;
	};
	const wrap = (target, name, part) => {
		const fn = target && target[name];
		if (typeof fn !== 'function') return;
		target[name] = function () {
			const from = now();
			try {
				return fn.apply(this, arguments);
			} finally {
				add(part, now() - from);
			}
		};
	};
	// What was added since the last take, as {frameMs, pictureMs, ...}.
	const take = () => {
		const out = {};
		for (const part in sums) out[part + 'Ms'] = Math.round(sums[part]);
		sums = {};
		return out;
	};
	return {wrap, add, take};
};

// The calls every page makes. `frame` (the renderer's whole frame, wrapped by index.jsx) holds `picture` and
// `layout`/`canvasText` inside it; the others are outside it.
export const timePageParts = (win, parts = timeParts()) => {
	for (const gl of [win.WebGLRenderingContext, win.WebGL2RenderingContext]) {
		if (!gl) continue;
		// Pictures going to the graphics chip.
		parts.wrap(gl.prototype, 'texImage2D', 'picture');
		parts.wrap(gl.prototype, 'texSubImage2D', 'picture');
	}
	// Reading the server's answers and writing what is saved. response.json() parses where it can't be timed, so it
	// reads the text and parses it here, which gives the same value and the same errors.
	parts.wrap(win.JSON, 'parse', 'json');
	parts.wrap(win.JSON, 'stringify', 'json');
	if (win.Response) {
		win.Response.prototype.json = function () {
			return this.text().then((text) => win.JSON.parse(text));
		};
	}
	if (win.Storage) {
		const plain = win.Storage.prototype.setItem;
		parts.wrap(win.Storage.prototype, 'setItem', 'save');
		const timed = win.Storage.prototype.setItem;
		// The report's own saving is not the app's.
		win.Storage.prototype.setItem = function (key) {
			return (key === PERSIST_KEY ? plain : timed).apply(this, arguments);
		};
	}
	// What a key press sets off before the next task runs: the app's own work for the move.
	if (win.MessageChannel && win.addEventListener) {
		const channel = new win.MessageChannel();
		let from = null;
		channel.port1.onmessage = () => {
			if (from === null) return;
			parts.add('key', win.performance.now() - from);
			from = null;
		};
		win.addEventListener('keydown', () => {
			if (from !== null) return;
			from = win.performance.now();
			channel.port2.postMessage(0);
		}, true);
	}
	return parts;
};
