// Self-check for frameWatch.js: a window with slow frames is reported with their count and the worst, a smooth one is not,
// a long freeze is counted like any slow frame, and the time the app was in the background is not.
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

// A freeze is told however long it was.
const [frozen] = run([0, 16, 32, 6032, 6048]);
assert.equal(frozen.slowFrames, 1);
assert.equal(frozen.worstMs, 6000);

// The time in the background is not a slow frame, and what was counted before leaving is told on its own.
{
	let tick = null;
	let hide = null;
	const lines = [];
	const doc = {hidden: false, addEventListener: (n, fn) => { hide = fn; }, removeEventListener() {}};
	watchFrames((x) => lines.push(x), {windowMs: 1000, raf: (fn) => { tick = fn; }, doc});
	for (const at of [1, 16, 216, 232]) tick(at);
	doc.hidden = true;
	hide();
	doc.hidden = false;
	for (let i = 0; i < 80; i++) tick(30000 + i * 16);
	assert.equal(lines.length, 1);
	assert.equal(lines[0].worstMs, 200);
	assert.equal(lines[0].frames, 3);
}

// What else a window measured goes on its line, and a quiet window's is dropped rather than carried into the next.
{
	let tick = null;
	const lines = [];
	let asked = 0;
	watchFrames((x) => lines.push(x), {windowMs: 1000, raf: (fn) => { tick = fn; }, extra: () => ({asked: ++asked})});
	const times = [...Array.from({length: 70}, (_, i) => i * 16), 1500, 2200];
	for (const at of times) tick(at);
	assert.equal(lines.length, 1);
	assert.equal(lines[0].asked, 2);
}

console.log('frameWatch.check: ok');
