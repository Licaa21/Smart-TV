// Says how smooth the page was, for the diagnostic report: after every `windowMs` of use, one summary when some frame took
// over `slowMs` (how many, the worst, the average frame) or the engine reported long tasks. Frames over five seconds are the
// app having been in the background and are left out.
export const watchFrames = (report, { windowMs = 15000, slowMs = 100, raf = globalThis.requestAnimationFrame, observe } = {}) => {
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
	const tick = (t) => {
		if (stopped) return;
		if (!start) start = t;
		if (last) {
			const gap = t - last;
			if (gap < 5000) {
				frames++;
				if (gap > slowMs) {
					slow++;
					if (gap > worst) worst = gap;
				}
			} else {
				start = t;
			}
		}
		last = t;
		if (t - start >= windowMs) {
			if (slow || tasks) {
				report({
					seconds: Math.round((t - start) / 1000),
					frames,
					slowFrames: slow,
					worstMs: Math.round(worst),
					avgMs: frames ? Math.round((t - start) / frames) : 0,
					longTasks: tasks,
					longTaskMs: Math.round(taskMs)
				});
			}
			start = t;
			frames = slow = worst = tasks = taskMs = 0;
		}
		raf(tick);
	};
	raf(tick);
	return () => {
		stopped = true;
		if (observer && observer.disconnect) observer.disconnect();
	};
};
