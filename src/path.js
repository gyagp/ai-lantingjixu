import { brushScore, inflection } from './brush.js';
import timing from '../assets/timing.json';
import tracks from '../assets/flight.json';
import { clamp, ease } from './scroll.js';
const { chars, lines, duration } = timing;
const lerp = (a, b, k) => a + (b - a) * k;
const point = (x, y) => ({ x: x - 2256.5, y: 740 - y });
const tween = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) });
const phrase = lines.map((s, i) => chars.findIndex((c) => c.line === i));
// Reserve a continuous lift on changing column, even between two syllables
// with no audible gap. Borrow a little time from adjacent glyphs on each side.
const starts = chars.map((c, i) => (i ? c.t - 0.093 : 1.74));
const lifts = new Map();
tracks.forEach((row, i) => {
  if (!i || row[4] === tracks[i - 1][4]) return;
  const gap = chars[i].t - chars[i - 1].end;
  const borrow = Math.max(0, 0.49 - gap) / 2;
  const departure = chars[i - 1].end - 0.06 - borrow;
  let before = borrow * 0.78,
    after = borrow + 0.033;
  for (let j = 0; j < 4; j++) {
    const a = i - 1 - j,
      b = i + j;
    starts[a] -= before;
    starts[b] += after;
    before = Math.max(0, before - Math.max(0, (chars[a].t - chars[a - 1].t - 0.24) * 0.72));
    after = Math.max(0, after - Math.max(0, (chars[b + 1].t - chars[b].t - 0.24) * 0.72));
  }
  lifts.set(i - 1, departure);
});
const parts = tracks.map(([l, t, r, b, col, nodes], i) => {
  const start = starts[i];
  const next = starts[i + 1] ?? chars[i].end + 0.48;
  const wrap = lifts.has(i);
  const span = next - start;
  const end = lifts.get(i) ?? Math.min(next - Math.min(0.2, span * 0.125), chars[i].end + 0.18);
  const path = nodes.map(([x, y, k, penUp, w]) => ({
    ...point(x, y),
    q: k / 10000,
    penUp,
    radius: w / 10,
  }));
  const score = brushScore(path);
  const seconds = clamp(3 + score.length * 0.014, 4.4, 12);
  return {
    start,
    end,
    next,
    col,
    path,
    wrap,
    mid: point((l + r) * 0.5, (t + b) * 0.5),
    score,
    seconds,
  };
});
const at = (t) =>
  Math.max(
    0,
    parts.findLastIndex((x) => x.start <= t),
  );
function locate(part, u) {
  const seq = part.path;
  if (u <= 0) return seq[0];
  if (u >= 1) return seq.at(-1);
  let i = 1;
  while (i < seq.length - 1 && seq[i].q < u) i++;
  const a = seq[i - 1],
    b = seq[i],
    p = clamp((u - a.q) / (b.q - a.q || 1));
  if (b.penUp) {
    const q = tween(a, b, ease(p));
    q.y += Math.min(12, Math.hypot(a.x - b.x, a.y - b.y) * 0.19) * Math.sin(Math.PI * p) ** 2;
    return q;
  }
  return tween(a, b, p);
}
function liftAt(part, u, t) {
  if (t < part.start) return ease((part.start - t) / 0.3);
  if (t >= part.end) return Math.sin(Math.PI * clamp((t - part.end) / (part.next - part.end))) ** 2;
  const idx = part.path.findIndex((n) => n.q >= u);
  if (idx <= 0 || !part.path[idx].penUp) return 0;
  const a = part.path[idx - 1],
    b = part.path[idx];
  return Math.sin((Math.PI * (u - a.q)) / (b.q - a.q || 1)) ** 2;
}
function advance(part, t) {
  return clamp((t - part.start) / (part.end - part.start));
}
function nibAt(t) {
  const i = at(t),
    p = parts[i],
    u = advance(p, t);
  if (u === 1 && parts[i + 1]) {
    const s = ease((t - p.end) / (p.next - p.end)),
      q = tween(p.path.at(-1), parts[i + 1].path[0], s);
    q.x -= Math.sin(s * Math.PI) * (p.wrap ? 148 : 17);
    return q;
  }
  return locate(p, u);
}
// Smooth motions in score time, not frame time, so scrubbing and speed changes
// produce the same camera framing at every speed.
const wraps = parts.filter((p) => p.wrap);

const sampleRate = 120;
const samples = Array.from({ length: Math.ceil(duration * sampleRate) + 1 }, (_, i) =>
  nibAt(i / sampleRate),
);
function filter(dt) {
  const radius = Math.round(sampleRate * dt);
  const weights = Array.from(
    { length: 2 * radius + 1 },
    (_, j) => (1 + Math.cos((Math.PI * (j - radius)) / radius)) / (2 * radius),
  );
  return samples.map((_, i) => {
    let x = 0,
      y = 0;
    for (let j = 0; j < weights.length; j++) {
      const a = samples[clamp(i + j - radius, 0, samples.length - 1)];
      x += a.x * weights[j];
      y += a.y * weights[j];
    }
    return { x, y };
  });
}
const trajectory = filter(0.215),
  smooth = filter(0.46);
function sample(arr, t) {
  const k = clamp(t * sampleRate, 0, arr.length - 1);
  return tween(arr[Math.floor(k)], arr[Math.ceil(k)], k % 1);
}
function crossing(t) {
  let fade = 0;
  for (const { end, next } of wraps) {
    fade = Math.max(fade, 1 - ease(Math.max(end - t, t - next) / 0.81));
  }
  return fade;
}
function tracking(t) {
  const a = sample(smooth, t + 0.045),
    b = sample(trajectory, t + 0.04);
  const travel = crossing(t);
  const c = tween(a, b, 0.14 + 0.25 * travel);
  return { x: c.x, y: c.y, travel, focus: sample(trajectory, t) };
}
// The camera follows the smoothed path. Only the bristle tip follows the
// unfiltered trajectory, including the lifted arc between characters.
function stateAt(t, preview, mode) {
  const i = at(t),
    p = parts[i],
    u = advance(p, t);
  const lift = i === parts.length - 1 && t > p.end ? ease((t - p.end) / 0.35) : liftAt(p, u, t);
  return {
    i,
    ink: t < p.start ? -10 : i * 192 + 1 + u * 188 + 3 * ease((u - 0.985) / 0.015),
    nib: nibAt(t),
    motion: inflection(p, u, lift),
    preview,
    penOn: mode !== 'original' && t < chars.at(-1).end + 1.06,
    progress: u,
  };
}
// An independent close reading of a single photographed glyph. Give each
// sweep room to finish, then lift back to the first mark in a continuous arc.
export function studyAt(i, clock) {
  const p = parts[i],
    duration = p.seconds,
    period = duration + 2.35;
  const time = (clock % period) - 0.55,
    u = clamp(time / duration);
  const atTime = (t) => {
    t = ((t + 0.55 + period) % period) - 0.55;
    if (t <= duration) return locate(p, t / duration);
    const s = ease((t - duration - 0.61) / 1.14);
    const q = tween(p.path.at(-1), p.path[0], s);
    q.x -= 25 * Math.sin(Math.PI * s);
    q.y += 10 * Math.sin(Math.PI * s);
    return q;
  };
  const lift =
    time < 0
      ? ease(-time / 0.5)
      : time > duration
        ? ease((time - duration) / 0.35)
        : liftAt(p, u, p.start + (p.end - p.start) * u);
  const progress = u * 188 + 3 * ease((u - 0.985) / 0.015);
  return {
    i,
    ink: i * 192 + 1 + progress,
    nib: atTime(time),
    motion: inflection(p, u, lift, true),
    preview: 0,
    fade: time < 0 ? 1 : Math.max(1 - ease(time / 0.08), ease((time - duration - 0.95) / 0.78)),
    penOn: true,
    progress: u,
  };
}
function nearest(p) {
  let best = Infinity,
    index = -1;
  for (const [i, part] of parts.entries()) {
    if (Math.abs(part.mid.x - p.x) > 142 || Math.abs(part.mid.y - p.y) > 300) continue;
    for (const v of part.path) {
      const d = Math.hypot(p.x - v.x, p.y - v.y);
      if (d < best) {
        index = i;
        best = d;
      }
    }
  }
  return best < 91 ? index : -1;
}
export { chars, lines, duration, phrase, parts, at, tracking, stateAt, nearest };
