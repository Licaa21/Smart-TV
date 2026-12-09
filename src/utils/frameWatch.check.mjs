// Self-check for frameWatch.js: a window with slow frames is reported with their count and the worst, a smooth one is not,
// and a gap of over five seconds (the app in the background) is not counted as a slow frame.
//   node src/utils/frameWatch.check.mjs
import assert from 'node:assert/strict';
import {watchFrames} from './frameWatch.js';

const run = (times, observeEntries = []) => {
	const lines = [];
	let at = 0;
	let tickFn = null;
	const raf = (fn) => { tickFn = fn; };
	let emit = null;
	watchFrames((l) => lines.push(l), {windowMs: 1000, slowMs: 100, raf, observe: (fn) => { emit = fn; return null; }});
	if (observeEntries.length) emit(observeEntries);
	for (const t of times) { at = t; tickFn(at); }
	return lines;
};

// Smooth: 16 ms frames over a window say nothing.
const smooth = Array.from({length: 80}, (_, i) => i * 16);
assert.deepEqual(run(smooth), []);

// Two slow frames (250 and 130 ms) inside the window are told, with the worst.
const bumpy = [];
let t = 0;
for (let i = 0; i < 60; i++) { t += i === 10 ? 250 : i === 30 ? 130 : 16; bumpy.push(t); }
const [line] = run(bumpy);
assert.equal(line.slowFrames, 2);
assert.equal(line.worstMs, 250);

// A long task the engine reports is told even when every frame was smooth.
const [task] = run(smooth, [{duration: 180}, {duration: 70}]);
assert.equal(task.longTasks, 2);
assert.equal(task.longTaskMs, 250);

// A gap of ten seconds is the app having been away, not a slow frame.
const away = [0, 16, 32, ...Array.from({length: 80}, (_, i) => 10032 + i * 16)];
assert.deepEqual(run(away), []);

console.log('frameWatch.check: ok');
