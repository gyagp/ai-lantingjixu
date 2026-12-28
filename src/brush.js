import { clamp, ease } from './scroll.js';
const { hypot, PI, sin, cos } = Math;

// Average the local tangent, turn and ink width around the point of contact.
export function brushScore(path) {
  let length = 0;
  const spans = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      d = hypot(b.x - a.x, b.y - a.y) || 0.001;
    const x = (b.x - a.x) / d,
      y = (b.y - a.y) / d,
      prev = spans.at(-1);
    const bend =
      b.penUp || !prev || prev.up
        ? 0
        : Math.atan2(prev.x * y - prev.y * x, prev.x * x + prev.y * y) / PI;
    const weight = clamp((a.radius + b.radius) / 17);
    if (!b.penUp) length += d;
    spans.push({ a: a.q, b: b.q, x, y, bend, weight, up: b.penUp });
  }
  function feel(u, window) {
    let x = 0,
      y = 0,
      pressure = 0,
      curl = 0,
      total = 0;
    for (const s of spans) {
      if (s.a >= u + window) break;
      if (s.b <= u - window) continue;
      const lo = Math.max(-1, (s.a - u) / window),
        hi = Math.min(1, (s.b - u) / window);
      // Integral of a Hann kernel avoids jolts at skeleton junctions.
      const k = (hi - lo + (sin(PI * hi) - sin(PI * lo)) / PI) * 0.5;
      total += k;
      if (s.up) continue;
      x += s.x * k;
      y += s.y * k;
      pressure += s.weight * k;
      curl += s.bend * (0.5 + 0.5 * cos(PI * lo));
    }
    const n = 1 / Math.max(0.01, total);
    return {
      x: x * n,
      y: y * n,
      press: pressure * n,
      curl: Math.tanh(curl * 1.38),
    };
  }
  return { length, feel };
}

export function inflection(part, u, lift, solo = false) {
  const width = solo ? 0.15 / part.seconds : clamp(0.065 / (part.end - part.start), 0.06, 0.3);
  const { x, y, press, curl } = part.score.feel(u, width);
  // Settle to a common angle on entry and exit, including the study loop seam.
  const edge = solo ? 0.035 : 0.16;
  const k = ease(u / edge) * ease((1 - u) / edge) * (1 - lift);
  return { x: x * k, y: y * k, curl: curl * k, pressure: press * k, lift };
}
