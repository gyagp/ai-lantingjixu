import { createRecital } from './recital.js';
import { makeWorld, ease, clamp } from './scroll.js';
import {
  chars,
  lines,
  duration,
  phrase,
  parts,
  at,
  tracking,
  stateAt,
  studyAt,
  nearest,
} from './path.js';
const $ = (id) => document.getElementById(id);
let audio;
let canvas = $('world'),
  dialog = $('about');
const urls = ['./assets/shenlong.jpg', './assets/paper.webp', './assets/reveal.png'];
const stamp = (t) =>
  String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const order =
  '一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四 十五 十六 十七 十八 十九 二十 廿一 廿二 廿三 廿四 廿五 廿六 廿七 廿八'.split(
    ' ',
  );
let mode = 'idle',
  viewMode = 'fit',
  world,
  dirty = true,
  rotate = false,
  oldMode,
  wasPlaying = false,
  restoreOnClose = false;
let chaseZoom = 1,
  prefersWhole = false;
// Local file origins cannot supply WebGL textures to a separate document.
const needsBundle = location.protocol === 'file:' && !urls[0].startsWith('data:');
let study = null,
  oldView;
const paused = () => (study ? study.paused : audio.paused);
const current = () => (study ? study.i : at(audio.currentTime));
function selectStudy(i) {
  study.i = i;
  study.elapsed = 0;
  study.paused = false;
  const matches = chars.flatMap((c, j) => (c.c === chars[i].c ? [j] : []));
  const rank = matches.indexOf(i);
  $('same').hidden = matches.length === 1;
  $('same').textContent = chars[i].c + '　' + (rank + 1) + ' / ' + matches.length + '　下一处 ›';
  $('same').onclick = () => selectStudy(matches[(rank + 1) % matches.length]);
  $('rateLabel').textContent = '单字笔速';
  viewing('follow');
  chaseZoom = world.studyZoom();
  label();
}
function enterStudy() {
  if (study) {
    leaveStudy();
    return;
  }
  restore();
  const i = current();
  study = { resume: !audio.paused, entry: i, viewMode, chaseZoom, goal: { ...world.goal } };
  audio.pause();
  $('studyTools').hidden = false;
  $('study').setAttribute('aria-pressed', 'true');
  $('guide').classList.remove('on');
  selectStudy(i);
}
function leaveStudy(resume = true) {
  if (!study) return;
  const snapshot = study;
  study = null;
  $('rateLabel').textContent = '笔速与字间停顿';
  $('studyTools').hidden = true;
  $('study').setAttribute('aria-pressed', 'false');
  viewing(snapshot.viewMode);
  chaseZoom = snapshot.chaseZoom;
  Object.assign(world.goal, snapshot.goal);
  if (snapshot.i !== snapshot.entry) {
    jump(parts[snapshot.i].start + 0.001);
    if (viewMode !== 'follow') follow();
  }
  lastIndex = -1;
  label();
  if (resume && snapshot.resume) start();
}
let lastIndex = -1,
  lastTime = -1,
  words = [],
  guideTimeout;
const seek = $('seek');
const mark = () => (dirty = true);
function guide() {
  clearTimeout(guideTimeout);
  $('guide').classList.add('on');
  guideTimeout = setTimeout(() => $('guide').classList.remove('on'), 4000);
}
function viewing(v) {
  viewMode = v;
  for (const id of ['fit', 'follow']) $(id).setAttribute('aria-pressed', v === id);
  mark();
}
function home() {
  leaveStudy();
  prefersWhole = true;
  viewing('fit');
  Object.assign(world.goal, { x: 0, y: 0, zoom: 1, pitch: 0, yaw: 0, roll: 0 });
}
function follow() {
  if (mode === 'original') restore();
  prefersWhole = false;
  viewing('follow');
  chaseZoom = study ? world.studyZoom() : world.followZoom();
}
function resize() {
  world.resize();
  if (viewMode === 'follow') chaseZoom = study ? world.studyZoom() : world.followZoom();
  lastIndex = -1;
  mark();
}
function original() {
  if (mode === 'original') {
    restore();
    return;
  }
  leaveStudy();
  oldView = { mode: viewMode, goal: { ...world.goal }, chaseZoom };
  oldMode = mode;
  wasPlaying = !audio.paused;
  audio.pause();
  mode = 'original';
  $('original').setAttribute('aria-pressed', 'true');
  $('back').hidden = false;
  $('pinyin').hidden = true;
  lastIndex = -1;
  $('guide').classList.remove('on');
  if (viewMode === 'follow') viewing('free');
  mark();
}
function restore(play = true) {
  if (mode !== 'original') return;
  viewing(oldView.mode);
  Object.assign(world.goal, oldView.goal);
  chaseZoom = oldView.chaseZoom;
  mode = oldMode;
  $('original').setAttribute('aria-pressed', 'false');
  $('back').hidden = true;
  $('pinyin').hidden = false;
  lastIndex = -1;
  mark();
  if (wasPlaying && play) start();
}
async function start() {
  if (!world) return;
  restore(false);
  const fresh = mode === 'idle' || audio.ended || audio.currentTime >= duration - 0.03;
  if (fresh) {
    audio.currentTime = 0;
    if (viewMode === 'fit' && !prefersWhole) follow();
  }
  mode = 'perform';
  mark();
  try {
    await audio.play();
  } catch (e) {
    if (e.name !== 'AbortError') {
      console.error(e);
      $('pinyin').textContent = '请重新点击播放';
    }
  }
}
function jump(t, play = false) {
  if (study) {
    selectStudy(at(t));
    return;
  }
  if (mode === 'idle' && viewMode === 'fit' && !prefersWhole) follow();
  restore(false);
  mode = 'perform';
  audio.currentTime = clamp(t, 0, duration - 0.01);
  mark();
  if (play) start();
}
function jumpLetter(i, play = false) {
  const k = clamp(i, 0, 323),
    p = parts[k];
  if (study) {
    selectStudy(k);
    return;
  }
  jump(play ? Math.max(0, p.start + 0.012) : p.start + 0.91 * (p.end - p.start), play);
}
function toggle() {
  if (!world) return;
  if (study) {
    study.paused = !study.paused;
    label();
    return;
  }
  audio.paused ? start() : audio.pause();
}
function skip(step) {
  const n = chars[current()].line;
  jumpLetter(phrase[clamp(n + step, 0, 35)], !audio.paused);
}
function label() {
  for (const [id, word] of [
    ['prev', '上一'],
    ['next', '下一'],
  ]) {
    $(id).ariaLabel = $(id).title = word + (study ? '字' : '句');
  }
  $('stage').dataset.playback = audio.ended ? 'ended' : audio.paused ? 'paused' : 'playing';
  $('toggle').setAttribute('d', paused() ? 'M7 4L20 12L7 20Z' : 'M6 4H10V20H6ZM14 4H18V20H14Z');
  $('play').ariaLabel = $('play').title = paused() ? '播放' : '暂停';
  mark();
}
function caption(i, t) {
  const n = chars[i].line,
    line = $('line');
  if (lastIndex < 0 || n !== chars[lastIndex].line) {
    words = [];
    line.replaceChildren();
    let k = phrase[n];
    for (const ch of lines[n].replace(/[，。；]$/, '')) {
      const han = /[一-鿿]/.test(ch),
        tag = document.createElement(han ? 'button' : 'span');
      tag.textContent = ch;
      const index = k;
      if (han) {
        if (mode !== 'original') tag.title = chars[k].py;
        tag.onclick = () => jumpLetter(index, true);
        k++;
      }
      words.push({ tag, i: han ? index : index - 0.5 });
      line.append(tag);
    }
    line.style.fontSize = '';
    const max = $('verse').clientWidth,
      sz = parseFloat(getComputedStyle(line).fontSize);
    if (line.scrollWidth > max + 1) line.style.fontSize = (sz * (max - 2)) / line.scrollWidth + 'px';
  }
  for (const w of words) w.tag.className = w.i === i ? 'active' : w.i > i ? 'future' : '';
  $('column').textContent = '第' + order[parts[i].col] + '行';
  $('pinyin').textContent = mode === 'original' ? '' : chars[i].py;
  lastIndex = i;
}
function update(t, i) {
  if (i !== lastIndex) caption(i, t);
  $('stage').dataset.playback = audio.ended ? 'ended' : audio.paused ? 'paused' : 'playing';
  $('counter').textContent = (t < parts[0].start ? 0 : i + 1) + ' / 324';
  $('clock').textContent = stamp(audio.clock(t));
  $('track').style.setProperty('--pos', (100 * t) / duration + '%');
  seek.value = t;
  seek.setAttribute('aria-valuetext', stamp(audio.clock(t)) + ' ' + chars[i].c);
}
function readings() {
  const terms = ['癸丑', '会稽', '修禊', '激湍', '流觞', '管弦', '骋怀', '形骸', '一契', '嗟悼', '彭殇'];
  const text = chars.map((c) => c.c).join('');
  const uncommon = new Set('癸稽禊湍觞弦骋骸契嗟悼殇');
  function character(index) {
    if (!uncommon.has(chars[index].c)) return chars[index].c;
    const r = document.createElement('ruby'),
      p = document.createElement('rt');
    p.textContent = chars[index].py;
    r.textContent = chars[index].c;
    r.append(p);
    return r;
  }
  for (const word of terms) {
    const start = text.indexOf(word);
    if (start === -1) continue;
    const group = document.createElement('span');
    for (let i = start; i < start + word.length; i++) {
      group.append(character(i));
    }
    $('rare').append(group);
  }
  let i = 0;
  for (const line of lines) {
    const row = document.createElement('div');
    for (const c of line) {
      if (!/[一-鿿]/.test(c)) {
        row.append(c);
        continue;
      }
      row.append(character(i++));
    }
    $('textReading').append(row);
  }
}
let preferred = 'webgpu';
try {
  if (localStorage.getItem('lanting.renderer') === 'webgl') preferred = 'webgl';
} catch {}
function showEngine() {
  const { backend } = world;
  canvas.dataset.backend = backend;
  document
    .querySelectorAll('[data-engine]')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.engine === preferred));
  $('engineStatus').textContent =
    backend !== preferred
      ? 'WebGPU 不可用，已切换至 WebGL 2。'
      : '当前使用 ' + (backend === 'webgpu' ? 'WebGPU' : 'WebGL 2');
}
let fpsFrom = 0,
  frames = 0;
function measureFrames(ms, drawn) {
  if ($('fps').hidden) return;
  if (!fpsFrom || ms - fpsFrom > 2200) {
    fpsFrom = ms;
    frames = 0;
  }
  if (drawn) frames++;
  if (ms - fpsFrom >= 750) {
    $('fps').textContent =
      (world.backend === 'webgpu' ? 'WebGPU' : 'WebGL 2') +
      ' · ' +
      Math.round((1000 * frames) / (ms - fpsFrom)) +
      ' FPS';
    fpsFrom = ms;
    frames = 0;
  }
}
function setupEngine() {
  const checkbox = $('showFps');
  try {
    checkbox.checked = localStorage.getItem('lanting.fps') === '1';
  } catch {}
  function resetFps() {
    $('fps').hidden = !checkbox.checked;
    $('fps').textContent = '— FPS';
    fpsFrom = 0;
  }
  checkbox.onchange = () => {
    resetFps();
    try {
      localStorage.setItem('lanting.fps', checkbox.checked ? '1' : '0');
    } catch {}
  };
  resetFps();
  const panel = $('enginePanel');
  function open(visible) {
    panel.hidden = !visible;
    $('settings').setAttribute('aria-expanded', visible);
  }
  $('settings').onclick = () => open(panel.hidden);
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#enginePanel,#settings')) open(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') open(false);
  });
  const buttons = panel.querySelectorAll('[data-engine]');
  buttons.forEach(
    (b) =>
      (b.onclick = async () => {
        if (b.dataset.engine === preferred && world.backend === preferred) return;
        buttons.forEach((btn) => (btn.disabled = true));
        $('engineStatus').textContent = '正在切换…';
        const next = canvas.cloneNode(false);
        try {
          const scene = await makeWorld(next, urls, b.dataset.engine);
          const previous = world;
          Object.assign(scene.goal, previous.goal);
          Object.assign(scene.view, previous.view);
          canvas.replaceWith(next);
          canvas = next;
          world = scene;
          preferred = b.dataset.engine;
          try {
            localStorage.setItem('lanting.renderer', preferred);
          } catch {}
          world.resize();
          gestures();
          mark();
          showEngine();
          resetFps();
          previous.dispose();
        } catch (e) {
          console.warn(e);
          $('engineStatus').textContent = '切换失败，请检查浏览器图形加速设置。';
        } finally {
          buttons.forEach((btn) => (btn.disabled = false));
        }
      }),
  );
  showEngine();
}
function events() {
  setupEngine();
  readings();
  $('play').onclick = toggle;
  for (const [id, d] of [
    ['prev', -1],
    ['next', 1],
  ]) {
    $(id).onclick = () => (study ? jumpLetter(current() + d) : skip(d));
  }
  $('fit').onclick = $('zoom').onclick = home;
  $('follow').onclick = follow;
  $('study').onclick = enterStudy;
  $('leave').onclick = () => leaveStudy();
  $('original').onclick = original;
  $('back').onclick = () => restore();
  $('sound').onclick = () => {
    audio.muted = !audio.muted;
    $('sound').setAttribute('aria-pressed', audio.muted);
    $('waves').setAttribute('d', audio.muted ? 'M16 9l6 6m0-6l-6 6' : 'M16 9q3 3 0 6m3-9q6 6 0 12');
    $('sound').ariaLabel = $('sound').title = audio.muted ? '打开声音' : '静音';
  };
  const panel = $('tempo');
  const rateControl = $('rate');
  function rate(x) {
    const value = Math.round(clamp(x, 0.25, 1.5) * 20) / 20;

    audio.speed = value;
    rateControl.value = value;
    $('total').textContent = stamp(audio.total);
    lastTime = -1;
    mark();
    $('speedText').textContent = $('rateOutput').textContent =
      value.toFixed(2).replace(/(\.\d)0$/, '$1') + '×';
    rateControl.style.setProperty('--rate', (100 * (value - 0.25)) / 1.25 + '%');
    panel
      .querySelectorAll('[data-rate]')
      .forEach((b) => b.setAttribute('aria-pressed', +b.dataset.rate === value));
  }
  function setPanel(open) {
    panel.hidden = !open;
    $('speed').setAttribute('aria-expanded', open);
  }
  $('speed').onclick = () => setPanel(panel.hidden);
  rateControl.oninput = () => rate(+rateControl.value);
  panel.querySelectorAll('[data-rate]').forEach((b) => (b.onclick = () => rate(+b.dataset.rate)));
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#tempoBox')) setPanel(false);
  });
  rate(1);
  $('expand').onclick = () =>
    document.fullscreenElement ? document.exitFullscreen() : $('stage').requestFullscreen();
  if (!document.fullscreenEnabled) $('expand').hidden = true;
  $('info').onclick = () => {
    restoreOnClose = !paused();
    if (restoreOnClose) toggle();
    dialog.showModal();
  };
  $('close').onclick = () => dialog.close();
  dialog.onclose = () => {
    if (restoreOnClose) toggle();
  };
  $('rotate').onclick = () => {
    rotate = !rotate;
    $('rotate').setAttribute('aria-pressed', rotate);
    canvas.classList.toggle('orbit', rotate);
  };
  $('total').textContent = stamp(audio.total);
  seek.max = duration;
  for (const i of [9, 13, 26]) {
    const d = document.createElement('b');
    d.style.left = (100 * chars[phrase[i]].t) / duration + '%';
    $('bar').append(d);
  }
  seek.oninput = () => jump(+seek.value);
  seek.onpointermove = (e) => {
    const r = seek.getBoundingClientRect(),
      k = clamp((e.clientX - r.left) / r.width),
      t = k * duration;
    $('tick').hidden = false;
    $('tick').style.left = k * 100 + '%';
    $('tick').textContent = stamp(audio.clock(t)) + '　' + chars[at(t)].c;
  };
  seek.onpointerleave = seek.onpointerup = () => ($('tick').hidden = true);
  audio.onplay = audio.onpause = label;
  audio.onended = () => {
    label();
    if (mode === 'perform') {
      home();
      prefersWhole = false;
    }
  };
  addEventListener('resize', resize);
  addEventListener('keydown', (e) => {
    if (dialog.open || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && !panel.hidden) {
      setPanel(false);
      return;
    }
    if (e.target === rateControl && e.key.startsWith('Arrow')) return;
    if (e.key === '[') rate(audio.speed - 0.05);
    if (e.key === ']') rate(audio.speed + 0.05);
    if (e.key === 'Escape' && mode === 'original') restore();
    if (e.key === 'Escape' && study) leaveStudy();
    if (e.key.toLowerCase() === 'd' && !e.repeat) enterStudy();
    if (e.code === 'Space') {
      e.preventDefault();
      toggle();
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const d = e.key === 'ArrowRight' ? 1 : -1;
      e.preventDefault();
      if (e.shiftKey) skip(d);
      else jumpLetter(current() + d, !audio.paused);
    }
    if (e.key === '0') home();
    if (e.key.toLowerCase() === 'f') follow();
    if (e.key === '+' || e.key === '=') scale(1.4);
    if (e.key === '-') scale(1 / 1.4);
  });
  $('in').onclick = () => scale(1.5);
  $('out').onclick = () => scale(1 / 1.5);
  gestures();
}
function scale(factor) {
  if (viewMode === 'follow') chaseZoom = clamp(chaseZoom * factor, 0.72, 28);
  else world.goal.zoom = clamp(world.goal.zoom * factor, 0.72, 28);
  if (viewMode === 'fit') viewing('free');
  mark();
}
function gestures() {
  const pointers = new Map();
  let tap,
    previousTap = 0,
    prevXY;
  const hit = (e) => {
    const box = canvas.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onwheel = (e) => {
    e.preventDefault();
    const p = hit(e);
    viewing('free');
    world.magnify(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 14 : 1) * 0.0016, -0.62, 0.62)), p.x, p.y);
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, hit(e));
    tap = pointers.size === 1 ? { ...hit(e), time: performance.now(), button: e.button } : null;
  };
  canvas.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return;
    const p = hit(e),
      a = pointers.get(e.pointerId);
    if (tap && Math.hypot(tap.x - p.x, tap.y - p.y) < 4) return;
    tap = null;
    viewing('free');
    const other = Array.from(pointers.values()).find((x) => x !== a);
    if (other) {
      const dx = a.x - other.x,
        dy = a.y - other.y,
        ux = p.x - other.x,
        uy = p.y - other.y;
      const d = Math.hypot(dx, dy),
        l = Math.hypot(ux, uy);
      if (d > 8 && l > 8) {
        world.magnify(l / d, (other.x + p.x) * 0.5, (other.y + p.y) * 0.5);
        world.goal.roll += Math.atan2(dx * uy - dy * ux, dx * ux + dy * uy);
        world.pan((a.x + other.x) / 2, (a.y + other.y) / 2, (p.x + other.x) / 2, (p.y + other.y) / 2);
      }
    } else if (rotate || e.buttons === 2 || e.shiftKey) {
      world.goal.roll += (p.x - a.x) * 0.0055;
      world.goal.pitch += (p.y - a.y) * 0.004;
    } else world.pan(a.x, a.y, p.x, p.y);
    pointers.set(e.pointerId, p);
    mark();
  };
  canvas.onpointercancel = (e) => {
    pointers.delete(e.pointerId);
    tap = null;
  };
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId);
    if (tap && tap.button === 0 && performance.now() - tap.time < 420) {
      const p = hit(e),
        now = performance.now();
      if (previousTap && now - previousTap < 380 && Math.hypot(prevXY.x - p.x, prevXY.y - p.y) < 28) {
        const q = world.pick(p.x, p.y);
        if (q) {
          const i = nearest(q);
          viewing('free');
          Object.assign(world.goal, {
            x: q.x,
            y: q.y,
            zoom: Math.max(world.goal.zoom, world.followZoom() * 1.45),
          });
          if (i >= 0 && mode !== 'original') jumpLetter(i, !audio.paused);
        }
        previousTap = 0;
      } else {
        previousTap = now;
        prevXY = p;
      }
    }
    tap = null;
  };
}

let lastFrame = 0;
function render(ms) {
  requestAnimationFrame(render);
  const dt = clamp((ms - lastFrame) * 0.001, 0.001, 0.075);
  lastFrame = ms;
  const t = study ? parts[study.i].start : audio.currentTime;
  if (!dirty && t === lastTime && paused()) {
    measureFrames(ms, false);
    return;
  }
  if (study && !study.paused) study.elapsed += dt * audio.speed;
  if (viewMode === 'follow' && study) {
    const centre = parts[study.i].mid;
    world.goal.x = centre.x + 6;
    world.goal.y = centre.y + 10;
    world.goal.zoom = chaseZoom;
  } else if (viewMode === 'follow') {
    const c = tracking(t);
    const k = c.travel;
    const full = Math.min(world.fitColumn(), chaseZoom);
    world.goal.zoom = 1 / ((1 - k) / chaseZoom + k / full);
    world.goal.x = c.x;
    const limit = Math.max(0, 740 - 0.22 * world.frameHeight(chaseZoom));
    world.goal.y = clamp(c.y, -limit, limit) * (1 - k);
    const close = ease((chaseZoom / world.followZoom() - 1) / 1.55) * (1 - k);
    if (close > 0) {
      world.goal.x += (c.focus.x + 10 - c.x) * close;
      world.goal.y += (c.focus.y + 14 - world.goal.y) * close;
    }
    if (t < 1.36 && mode === 'perform') {
      const arrival = ease(t / 1.36);
      world.goal.x *= arrival;
      world.goal.y *= arrival;
      world.goal.zoom = 1 + (world.goal.zoom - 1) * arrival;
    }
    if (t > 181) {
      const k = ease((t - 181) / 4);
      world.goal.zoom = chaseZoom * (1 - k) + k;
      world.goal.x *= 1 - k;
      world.goal.y *= 1 - k;
    }
  }
  const preview = mode === 'original' || mode === 'idle' ? 1 : 1 - ease(t / 1.29);
  const state = study ? studyAt(study.i, study.elapsed) : stateAt(t, preview, mode);
  dirty = world.draw(dt, state);
  measureFrames(ms, true);
  if (t !== lastTime || lastIndex !== state.i) update(t, state.i);
  $('zoom').textContent = world.view.zoom.toFixed(1) + '×';
  lastTime = t;
}
if (needsBundle) location.replace('./兰亭集序.html');
else
  Promise.all([makeWorld(canvas, urls, preferred), createRecital($('voice'), $('music'))])
    .then(([w, player]) => {
      audio = player;
      world = w;
      resize();
      events();
      $('play').disabled = false;
      $('loading').hidden = true;
      guide();
      requestAnimationFrame(render);
    })
    .catch((e) => {
      $('loading').textContent = '请用支持 WebGPU 或 WebGL 2 的浏览器打开完整文件';
      console.error(e);
    });
