import assert from 'node:assert/strict';
import { parts, stateAt, studyAt, chars, at } from '../src/path.js';
import { slots, voiceSamples } from '../src/recital.js';
import tracks from '../assets/flight.json';

const zhi = new Set();
let last = -Infinity;
for (const [i, p] of parts.entries()) {
  assert.ok(p.start < p.end && p.end < p.next);
  assert.ok(p.score.length > 0);
  assert.equal(at(p.start), i);
  const signature = [];
  for (let j = 0; j <= 24; j++) {
    const u = j / 24;
    const t = p.start + (p.end - p.start) * u;
    const state = stateAt(t, 0, 'perform');
    assert.equal(state.i, i);
    assert.ok(state.ink >= last);
    last = state.ink;
    const solo = studyAt(i, 0.55 + u * p.seconds);
    assert.ok(Math.hypot(solo.nib.x - state.nib.x, solo.nib.y - state.nib.y) < 0.001);
    for (const motion of [state.motion, solo.motion]) {
      assert.ok(Object.values(motion).every(Number.isFinite));
      assert.ok(motion.lift >= 0 && motion.lift <= 1);
      assert.ok(motion.pressure >= 0 && motion.pressure <= 1.00001);
    }
    signature.push(solo.motion.x.toFixed(2), solo.motion.y.toFixed(2));
  }
  if (chars[i].c === '之') zhi.add(signature.join(','));
  const a = studyAt(i, p.seconds + 2.3499),
    b = studyAt(i, p.seconds + 2.3501);
  for (const key in a.motion) assert.ok(Math.abs(a.motion[key] - b.motion[key]) < 0.00001);
  assert.ok(Math.hypot(a.nib.x - b.nib.x, a.nib.y - b.nib.y) < 0.001);
}
assert.equal(zhi.size, 20);
console.log('324 matching pen paths and continuous study loops, 20 distinct 之 sequences');
const normal = slots(1);
for (const speed of [0.25, 0.5, 0.85, 1, 1.1, 1.5]) {
  const { spans, duration } = slots(speed);
  assert.equal(spans.length, 325);
  assert.ok(duration >= normal.duration / speed - 0.000001);
  for (const [i, s] of spans.entries()) {
    const base = normal.spans[i];
    if (speed >= 1) assert.equal(s.length, base.length);
    else {
      assert.ok(s.length >= base.length && s.length <= base.length + 0.116);
    }
    assert.ok(s.length <= s.seconds + 0.000001);
    if (speed <= 1) assert.ok(Math.abs(s.seconds - base.seconds / speed) < 1e-6);
    else assert.ok(s.seconds <= base.seconds + 0.000001);
  }
}
const byIndex = (i) => parts[i].path.filter((p) => p.penUp).length;
assert.equal(byIndex(0), 5);
assert.equal(byIndex(2), 2);
assert.equal(byIndex(85), 4);
assert.equal(byIndex(110), 5);
for (const [i, c] of chars.entries())
  if (c.c === '一') {
    assert.equal(byIndex(i), 1);
    assert.ok(parts[i].path[0].x < parts[i].path.at(-1).x);
  }
for (const speed of [0.85, 0.5, 0.25]) {
  const slow = slots(speed);
  const add = slow.spans.slice(1).map((s, i) => s.length - normal.spans[i + 1].length);
  console.log(
    speed,
    'median added ms',
    Math.round(1000 * add.sort((a, b) => a - b)[162]),
    'extended',
    add.filter((d) => d > 0).length,
  );
}
console.log(
  'Speech spacing and duration checked at six tempos. Stroke checks passed for 永, 九, 日, 目 and every 一.',
);

// Compare distinct passages on the same right-hand component. Stroke numbers
// cannot be swapped blindly: e.g. a 戈 dot, 心 dot, or a closing 其 crossbar
// may intentionally return above the previous stroke.
const exceptions = new Set([4, 31, 72, 82, 91, 154, 178, 214, 239, 309]);
for (const [i, [l, t, r, b, , path]] of tracks.entries()) {
  const strokes = [];
  for (const [x, y, , up] of path) {
    if (up) strokes.push([]);
    if ((x - l) / (r - l) > 0.53) strokes.at(-1).push((y - t) / (b - t));
  }
  if (exceptions.has(i)) continue;
  for (const [j, a] of strokes.entries()) {
    for (const z of strokes.slice(j + 1)) {
      if (!a.length || !z.length) continue;
      if (Math.max(...a) > 0.52 && Math.min(...z) < 0.47)
        assert.ok(
          Math.min(...a) <= Math.max(...z) + 0.06,
          'Right-hand stroke order: ' + i + ' ' + chars[i].c,
        );
    }
  }
}
const mock = new Float32Array(Math.ceil(normal.duration * 24000));
for (let i = 0; i < mock.length; i++) mock[i] = Math.sin(i * 0.04);
for (const speed of [0.25, 0.5, 0.85]) {
  for (const s of slots(speed).spans.slice(1)) {
    const v = voiceSamples(mock, s);
    const a = Math.round(s.start * 24000),
      b = a + Math.round(normal.spans.find((n) => n.start === s.start).length * 24000);
    assert.deepEqual(v.slice(0, 900), mock.slice(a, a + 900));
    assert.deepEqual(v.slice(-500), mock.slice(b - 500, b));
  }
}
console.log('Checked right-side ordering and unmodified syllable attacks and releases.');

// A single misjoined stroke used to climb from 勿 back into 日. Check
// chronological samples within strokes too, not just pairs of whole strokes.
const chang = chars.flatMap(({ c }, i) => (c === '畅' ? [i] : []));
assert.deepEqual(chang, [80, 94]);
for (const i of chang) {
  const [l, t, r, b, , path] = tracks[i];
  const right = path.filter(([x]) => (x - l) / (r - l) >= 0.58);
  const top = right.filter(([, y]) => (y - t) / (b - t) < 0.35);
  const bottom = right.filter(([, y]) => (y - t) / (b - t) > 0.61);
  assert.ok(top.length && bottom.length && top.at(-1)[2] < bottom[0][2]);
}
console.log('Both 畅 paths complete the right upper component before the lower one.');
