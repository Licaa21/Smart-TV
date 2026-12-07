// Arrow key codes, the same as KEYS in keys.js (which this file leaves alone so it can be run in a check).
const LEFT = 37
const UP = 38
const DOWN = 40

// Says what a held arrow looked like to the page: how many key downs the set sent while it was held, how many of them
// were flagged as repeats, and how far apart they came. A held key that moves nothing is told apart by this from one the
// app threw away, since the set may not repeat the key at all. One line per hold of over 600 ms, for the diagnostic report.
const HOLD_REPORT_MS = 600;
// A key down this long after the last one is the start of a new hold, whatever came of the one before
const HOLD_GAP_MS = 1500;
const isArrow = (e) => (e.keyCode >= LEFT && e.keyCode <= DOWN) || /^Arrow/.test(e.key || '');
export const watchArrowHolds = (target = window, report) => {
	let hold = null;
	const finish = (endedBy) => {
		if (hold && report && hold.last - hold.start >= HOLD_REPORT_MS) {
			const gaps = [...hold.gaps].sort((a, b) => a - b);
			report({
				key: hold.key,
				keyCode: hold.keyCode,
				downs: hold.downs,
				flaggedRepeats: hold.flagged,
				heldMs: Math.round(hold.last - hold.start),
				gapMs: gaps.length ? [gaps[0], gaps[Math.floor(gaps.length / 2)], gaps[gaps.length - 1]] : [],
				endedBy
			});
		}
		hold = null;
	};
	target.addEventListener('keydown', (e) => {
		if (!isArrow(e)) return;
		const at = performance.now();
		if (hold && (hold.keyCode !== e.keyCode || at - hold.last > HOLD_GAP_MS)) finish('no key up');
		if (!hold) hold = {key: e.key, keyCode: e.keyCode, start: at, last: at, downs: 0, flagged: 0, gaps: []};
		else hold.gaps.push(Math.round(at - hold.last));
		hold.downs += 1;
		if (e.repeat) hold.flagged += 1;
		hold.last = at;
	}, true);
	target.addEventListener('keyup', (e) => {
		if (!hold || e.keyCode !== hold.keyCode) return;
		// The time of the key up is what a hold is measured to
		hold.last = performance.now();
		finish('key up');
	}, true);
};

// Says how the page answered the arrow presses, which is what lag is on a TV: for each press (not a held key), how long it
// took to reach a frame, and the longest frame in the 600 ms after it, and how old the set's stamp on the key was when the page
// got it. A summary of `every` presses goes to the
// diagnostic report, as the median, the 90th percentile and the worst, so a report says whether Home is slow to start
// moving, slow while it moves, or both.
const RESPONSE_WINDOW_MS = 600;
const SLOW_FRAME_MS = 100;
// A batch left short by leaving the app is reported from this many presses
const MIN_REPORTED = 5;
// A frame this late is a standby, not a lag
const STANDBY_MS = 120000;
// A key stamp older than this is from another clock, or a key that sat in a queue for good, and is read as no age
const RESPONSE_STAMP_MAX_MS = 1000;
// The same settings, compared by what they say
const sameContext = (a, b) => {
	const keys = Object.keys(a);
	return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
};
const spread = (list) => {
	const sorted = [...list].sort((a, b) => a - b);
	return [sorted[Math.floor(sorted.length / 2)], sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))], sorted[sorted.length - 1]].map(Math.round);
};
// Up and down are told apart from left and right, which are different moves (a list slides one way, a row the other).
// `context` gives what else a report should say about the moment, such as the settings that change the cost of a move.
const isVertical = (e) => e.keyCode === UP || e.keyCode === DOWN || /^Arrow(Up|Down)$/.test(e.key || '');
export const watchArrowResponse = (target = window, report, every = 20, context = () => ({})) => {
	const empty = () => ({firsts: [], worsts: [], ages: [], ctx: null});
	const batches = {v: empty(), h: empty()};
	// Every press watched at the moment, each for its own window, by one loop of frames shared between them
	let pending = [];
	let previous = 0;
	const down = new Map();
	const flush = (axis, partial) => {
		const {firsts, worsts, ages, ctx} = batches[axis];
		const summary = {
			axis: axis === 'v' ? 'up/down' : 'left/right',
			presses: firsts.length,
			firstMs: spread(firsts),
			worstGapMs: spread(worsts),
			inputAgeMs: spread(ages),
			slow: worsts.filter((w) => w > SLOW_FRAME_MS).length,
			...ctx,
			// cut short by leaving the app, so not an equal sample beside the full batches
			...(partial ? {partial: true} : {})
		};
		batches[axis] = empty();
		report(summary);
	};
	const step = () => {
		const at = performance.now();
		pending = pending.filter((press) => {
			const since = at - press.start;
			// The loop keeps frames coming, so the frame that closes the window is as far from the last as a stall made it
			if (press.first < 0) press.first = since;
			else press.worst = Math.max(press.worst, at - previous);
			if (since <= RESPONSE_WINDOW_MS) return true;
			// A page that was hidden or in standby comes back with a frame hours late, which says nothing about a press
			if (!press.hidden && press.first < STANDBY_MS && press.worst < STANDBY_MS) {
				// A batch is reported with the settings it was taken under, so one that spans a change says so in two
				if (batches[press.axis].ctx && !sameContext(batches[press.axis].ctx, press.ctx)) {
					// a few presses are no sample: they are let go when the settings change under them
					if (batches[press.axis].firsts.length >= MIN_REPORTED) flush(press.axis, true);
					else batches[press.axis] = empty();
				}
				const batch = batches[press.axis];
				batch.ctx = press.ctx;
				batch.firsts.push(press.first);
				batch.worsts.push(press.worst);
				batch.ages.push(press.age);
			}
			return false;
		});
		previous = at;
		if (pending.length) window.requestAnimationFrame(step);
		['v', 'h'].forEach((axis) => {
			if (batches[axis].firsts.length >= every) flush(axis);
		});
	};
	target.addEventListener('keydown', (e) => {
		if (!isArrow(e)) return;
		const at = performance.now();
		// Tizen never flags a repeat, so a key that has not come up since its last key down is a hold, unless that was long
		// ago, which is a key up that never came. Each key is followed apart, for a hold and a tap of another arrow.
		const repeat = e.repeat || (down.has(e.keyCode) && at - down.get(e.keyCode) <= HOLD_GAP_MS);
		down.set(e.keyCode, at);
		if (repeat || !report) return;
		// How old the set's stamp is when the page gets the key: the set's own delay, or a page too busy to take it. The
		// press itself is counted from here, so the two causes read apart.
		const stamp = e.timeStamp;
		const age = stamp > 0 && stamp <= at && at - stamp <= RESPONSE_STAMP_MAX_MS ? at - stamp : 0;
		pending.push({start: at, first: -1, worst: 0, age, hidden: false, axis: isVertical(e) ? 'v' : 'h', ctx: context()});
		if (pending.length === 1) {
			previous = at;
			window.requestAnimationFrame(step);
		}
	}, true);
	target.addEventListener('keyup', (e) => {
		down.delete(e.keyCode);
	}, true);
	// A page that was hidden while a press was watched answers it hours late, which says nothing about the press
	// and what was counted is not lost when the app is left: a batch of a few presses is reported as it is
	const doc = target.document || target.ownerDocument || document;
	doc.addEventListener('visibilitychange', () => {
		pending.forEach((press) => { press.hidden = true; });
		if (doc.hidden) ['v', 'h'].forEach((axis) => { if (batches[axis].firsts.length >= MIN_REPORTED) flush(axis, true); });
	});
};
