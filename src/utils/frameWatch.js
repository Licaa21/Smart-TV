// Says how smooth the page was, for the diagnostic report: after every `windowMs` of use, one summary when some frame took
// over `slowMs` (how many, the worst, the average frame) or the engine reported long tasks. The time the page was
// hidden is left out: what was counted before leaving is told, and the window starts again on coming back. `extra` is
// asked at the end of every window, told or not, for more to put on its line (utils/timeParts.js).
export const watchFrames = (report, { windowMs = 15000, slowMs = 100, raf = globalThis.requestAnimationFrame, observe, extra, doc = globalThis.document } = {}) => {
	if (typeof raf !== 'function') return () => {};
	let last = 0;
	let start = 0;
	let frames = 0;
	let slow = 0;
	let worst = 0;
	let tasks = 0;
	let taskMs = 0;
	let stopped = false;
	let observer = null;
	let away = false;
	const onVisibility = () => {
		if (doc.hidden) away = true;
	};
	if (doc && doc.addEventListener) doc.addEventListener('visibilitychange', onVisibility);
	try {
		const make = observe || (globalThis.PerformanceObserver ? (fn) => {
			const o = new globalThis.PerformanceObserver((list) => fn(list.getEntries()));
			o.observe({entryTypes: ['longtask']});
			return o;
		} : null);
		if (make) {
			observer = make((entries) => {
				for (const e of entries) {
					tasks++;
					taskMs += e.duration;
				}
			});
		}
	} catch (e) {
		observer = null;
	}
	// Tells the window that ran up to `end`, and empties the counts for the next one.
	const close = (end) => {
		const more = extra ? extra() : null;
		if (slow || tasks) {
			report({
				...more,
				seconds: Math.round((end - start) / 1000),
				frames,
				slowFrames: slow,
				worstMs: Math.round(worst),
				avgMs: frames ? Math.round((end - start) / frames) : 0,
				longTasks: tasks,
				longTaskMs: Math.round(taskMs)
			});
		}
		frames = slow = worst = tasks = taskMs = 0;
	};
	const tick = (t) => {
		if (stopped) return;
		if (!start) start = t;
		if (away) {
			away = false;
			close(last);
			start = t;
		} else if (last) {
			const gap = t - last;
			frames++;
			if (gap > slowMs) {
				slow++;
				if (gap > worst) worst = gap;
			}
		}
		last = t;
		if (t - start >= windowMs) {
			close(t);
			start = t;
		}
		raf(tick);
	};
	raf(tick);
	return () => {
		stopped = true;
		if (observer && observer.disconnect) observer.disconnect();
		if (doc && doc.removeEventListener) doc.removeEventListener('visibilitychange', onVisibility);
	};
};
