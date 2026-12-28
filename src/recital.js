import clips from '../assets/clips.json';
import timing from '../assets/timing.json';
import vowels from '../assets/vowels.json';

const sampleRate = 24000;
function sustain(i, rate, frames, space) {
  if (i < 0 || rate >= 1) return [];
  const c = timing.chars[i],
    next = timing.chars[i + 1];
  const cadence = next?.line !== c.line || next.t - c.end > 0.12;
  const light = '之于以而其所为亦'.includes(c.c);
  const weight = cadence ? 1.22 : light ? 0.68 : 1;
  const extra = Math.min(
    space,
    0.115 * sampleRate,
    Math.min(frames, (c.end - c.t) * sampleRate) * 0.225 * (1 - rate) * weight,
  );
  const joins = [];
  let added = 0;
  for (const pair of vowels[i]) {
    const period = pair[1];
    if (
      added + period <= Math.min(space, 0.115 * sampleRate) &&
      Math.abs(extra - added - period) < Math.abs(extra - added)
    ) {
      joins.push(pair);
      added += period;
    }
  }
  return joins.sort((a, b) => a[0] - b[0]);
}
// Copy a whole local pitch period at each matched join. Keep the original
// consonant, changing tone contour, breath and release at their recorded pitch.
export function voiceSamples(source, s) {
  const start = Math.round(s.start * sampleRate);
  const output = new Float32Array(Math.round(s.length * sampleRate));
  let offset = 0,
    from = 0;
  for (const [t, period] of s.joins) {
    output.set(source.subarray(start + from, start + t), from + offset);
    for (let j = 0; j < 384; j++) {
      const w = 0.5 - 0.5 * Math.cos((Math.PI * j) / 383);
      output[t + offset + j] = source[start + t + j] * (1 - w) + source[start + t + j - period] * w;
    }
    offset += period;
    from = t + 384 - period;
  }
  output.set(source.subarray(start + from, start + output.length - offset), from + offset);
  return output;
}

export function slots(rate) {
  const spans = [[0, 0], ...clips].map(([a, b], i) => {
    const start = a / 24000;
    const end = clips[i] ? clips[i][0] / 24000 : timing.duration;
    const frames = b - a;
    const seconds = Math.max(frames / sampleRate, (end - start) / rate);
    const joins = sustain(i - 1, rate, frames, Math.floor(seconds * sampleRate) - frames);
    const length = (frames + joins.reduce((n, p) => n + p[1], 0)) / sampleRate;
    return { start, end, length, seconds, joins };
  });
  let time = 0;
  for (const slot of spans) {
    slot.time = time;
    time += slot.seconds;
  }
  return { spans, duration: time };
}
function find(spans, t, key) {
  return spans[
    Math.max(
      0,
      spans.findLastIndex((s) => s[key] <= t),
    )
  ];
}
export async function createRecital(voice, music) {
  const context = new AudioContext({ sampleRate: 24000 });
  const bus = context.createGain();
  bus.connect(context.destination);
  const load = async (tag) => context.decodeAudioData(await (await fetch(tag.src)).arrayBuffer());
  const [speech, bed] = await Promise.all([load(voice), load(music)]);
  const dry = context.createGain();
  dry.gain.value = 0.93;
  dry.connect(bus);
  // Let a very short room tail decay naturally into a lengthened pause.
  const room = context.createConvolver(),
    impulse = context.createBuffer(2, 14400, 24000);
  let seed = 353;
  for (let ch = 0; ch < 2; ch++) {
    const d = impulse.getChannelData(ch);
    for (let i = 400; i < d.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      d[i] = (seed / 2147483648 - 1) * Math.exp(-i / 3100);
    }
  }
  room.buffer = impulse;
  const wet = context.createGain();
  wet.gain.value = 0.24;
  dry.connect(room);
  room.connect(wet);
  wet.connect(bus);
  let speed = 1,
    plan = slots(1),
    playing = false,
    score = 0,
    base = 0,
    pending,
    accompaniment,
    timer;
  const queued = new Map();
  const now = () => context.currentTime;
  function position() {
    if (!playing) return score;
    if (pending && now() < pending.until) return pending.start + (now() - pending.at) * pending.slope;
    const elapsed = Math.max(0, now() - base),
      s = find(plan.spans, elapsed, 'time');
    return Math.min(timing.duration, s.start + ((elapsed - s.time) * (s.end - s.start)) / s.seconds);
  }
  function clock(t) {
    const s = find(plan.spans, t, 'start');
    return s.time + ((t - s.start) * s.seconds) / (s.end - s.start);
  }
  function cancel(from = -Infinity) {
    for (const [i, item] of queued) {
      if (item.start < from) continue;
      item.node.stop();
      queued.delete(i);
    }
  }
  function schedule() {
    const n = now();
    if (n >= base + plan.duration) {
      pause();
      score = timing.duration;
      player.onended?.();
      return;
    }
    for (let i = 1; i < plan.spans.length; i++) {
      const s = plan.spans[i],
        start = base + s.time;
      if (start > n + 2) break;
      if (start + s.length <= n || queued.has(i) || (pending && i <= pending.index)) continue;
      const offset = Math.max(0, n - start),
        length = s.length - offset;
      const node = context.createBufferSource(),
        gain = context.createGain(),
        at = start + offset;
      if (s.joins.length) {
        const data = voiceSamples(speech.getChannelData(0), s);
        node.buffer = context.createBuffer(1, data.length, sampleRate);
        node.buffer.copyToChannel(data, 0);
      } else node.buffer = speech;
      node.connect(gain);
      gain.connect(dry);
      const f = Math.min(0.003, length * 0.35);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(1, at + f);
      gain.gain.setValueAtTime(1, at + length - f);
      gain.gain.linearRampToValueAtTime(0, at + length);
      node.start(at, (s.joins.length ? 0 : s.start) + offset, length);
      queued.set(i, { start, node, end: start + s.length });
    }
    const remaining = base + plan.duration - n;
    accompaniment.gain.gain.setTargetAtTime(Math.min(1, remaining / 2.4), n, 0.06);
  }
  function begin() {
    base = now() - clock(score);
    const node = context.createBufferSource(),
      gain = context.createGain();
    node.buffer = bed;
    node.loop = true;
    node.connect(gain);
    gain.connect(bus);
    node.start(now(), score % bed.duration);
    accompaniment = { node, gain };
    playing = true;
    timer = setInterval(schedule, 80);
    schedule();
  }
  function pause() {
    if (!playing) return;
    score = position();
    playing = false;
    pending = null;
    clearInterval(timer);
    cancel();
    accompaniment.node.stop();
    player.onpause?.();
  }
  const player = {
    get paused() {
      return !playing;
    },
    get ended() {
      return !playing && score >= timing.duration;
    },
    get muted() {
      return bus.gain.value === 0;
    },
    set muted(x) {
      bus.gain.value = x ? 0 : 1;
    },
    get currentTime() {
      return position();
    },
    set currentTime(t) {
      const active = playing;
      pause();
      score = t;
      if (active) {
        begin();
        player.onplay?.();
      }
    },
    get speed() {
      return speed;
    },
    set speed(rate) {
      if (rate === speed) return;
      const t = position(),
        old = find(plan.spans, t, 'start'),
        n = now();
      const index = plan.spans.indexOf(old);
      const slope = pending && n < pending.until ? pending.slope : (old.end - old.start) / old.seconds;
      plan = slots(rate);
      speed = rate;
      if (!playing) return;
      // Leave the syllable in flight alone. Change the upcoming rests without
      // restarting either the spoken sound or the music.
      const current = queued.get(index);
      const remaining = Math.max(0, (current?.end ?? -Infinity) - n);
      const until = n + Math.max(remaining, clock(old.end) - clock(t));
      pending = { index, at: n, until, start: t, slope: until > n ? (old.end - t) / (until - n) : slope };
      base = until - clock(old.end);
      cancel(n + 0.00001);
      schedule();
    },
    clock,
    get total() {
      return plan.duration;
    },
    async play() {
      await context.resume();
      if (playing) return;
      begin();
      player.onplay?.();
    },
    pause,
  };
  return player;
}
