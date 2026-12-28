window.prepareDemo = async () => {
  const $ = (s) => document.querySelector(s);
  document.body.insertAdjacentHTML(
    'beforeend',
    `
   <div id="captionBar"><div id="engCaption"></div><div id="tech">Three.js<b>|</b>WebGPU</div></div>
   <div id="compare"><canvas width="626" height="420"></canvas><span>FIRST FORM &nbsp; · &nbsp; 01 / 20</span></div>
   <div id="pulse"></div>
   <svg id="pointer" viewBox="0 0 36 40"><path fill="#fff9e9" stroke="#162622" stroke-width="2" stroke-linejoin="round" d="M2 2L30 23 18 24 25 36 18 39 12 26 3 35Z"/></svg>`,
  );
  const scan = new Image();
  scan.src = './assets/shenlong.jpg';
  await scan.decode();
  $('#compare canvas').getContext('2d').drawImage(scan, 3924, 1162, 149, 100, 0, 0, 626, 420);
  dispatchEvent(new Event('resize'));
  const captions = [
    [0, 'Orchid Pavilion Preface  ·  Wang Xizhi, 353 CE'],
    [1.75, 'In the ninth year of Yonghe, the year of the Water Ox,'],
    [5.92, 'as the last month of spring began…'],
    [7.35, 'Study one character at a time with 品字.'],
    [8.98, 'Slow the brush to half speed.'],
    [12.45, 'Watch the brush lift and turn.'],
    [15.42, 'One scroll, twenty different forms of 之 (zhī).'],
    [17.84, 'Watch a second 之 take shape alongside the first.'],
    [21.36, 'Compare the sweep of the final stroke.'],
    [25.02, 'Switch to the full manuscript.'],
    [26.15, 'Zoom and tilt the scroll for a closer look.'],
    [30.38, 'Try it yourself at gyagp.github.io/ai-lantingjixu/'],
  ];
  const clamp = (x) => Math.min(1, Math.max(0, x)),
    smooth = (x) => {
      x = clamp(x);
      return x * x * (3 - 2 * x);
    };
  const events = [
    [216, '#study'],
    [242, '#in'],
    [270, '#speed'],
    [296, '[data-rate=".5"]'],
    [350, '#speed'],
    [376, '[data-rate="1"]'],
    [484, '#same'],
    [510, '#in'],
    [713, '#play'],
    [753, '#original'],
    [914, '#fit'],
  ];
  const pointer = $('#pointer'),
    pulse = $('#pulse'),
    world = $('#world');
  const center = (e) => {
    const r = e.getBoundingClientRect();
    return [r.x + r.width * 0.53, r.y + r.height * 0.52];
  };
  let hit = [0, 0],
    hitAt = -1000;
  const point = (x, y, alpha) =>
    Object.assign(pointer.style, { left: x - 2 + 'px', top: y - 2 + 'px', opacity: alpha });
  const wheel = (dy) =>
    world.dispatchEvent(
      new WheelEvent('wheel', {
        clientX: 800,
        clientY: 420,
        deltaY: dy,
        bubbles: true,
        cancelable: true,
      }),
    );
  const trigger = (n, id) => {
    hit = center($(id));
    hitAt = n;
    $(id).click();
  };
  window.runFrame = (n) => {
    const t = n / 30;
    if (n < 216) {
      $('#seek').value = t;
      $('#seek').dispatchEvent(new Event('input'));
      if (n === 1) $('#in').click();
    }
    if (n === 216 && $('#line .active').textContent !== '之') throw Error('wrong glyph');
    point(0, 0, 0);
    for (const [when, id] of events) {
      if (n === when) trigger(n, id);
      if (n >= when - 17 && n < when) {
        const [x, y] = center($(id)),
          q = smooth((when - n) / 17);
        point(x + q * 65, y + q * 53, 1 - smooth((q - 0.53) / 0.47));
      }
    }
    const age = n - hitAt;
    if (age >= 0 && age <= 9) point(hit[0], hit[1], 1 - smooth((age - 3) / 6));
    Object.assign(pulse.style, {
      opacity: 1 - clamp(age / 15),
      left: hit[0] + 'px',
      top: hit[1] + 'px',
      width: 20 + 80 * clamp(age / 15) + 'px',
      height: 20 + 80 * clamp(age / 15) + 'px',
    });
    const blend = smooth((n - 499) / 14) * (1 - smooth((n - 738) / 14));
    $('#compare').style.opacity = blend;
    $('#compare').style.transform = 'translateY(' + (1 - blend) * 12 + 'px)';
    if (n >= 766 && n < 811) wheel(18);
    if (n >= 846 && n < 890) wheel(-10);
    const drag = smooth((n - 789) / 67),
      release = smooth((n - 865) / 44);
    const x = 690 + 65 * drag - 90 * release,
      y = 335 + 152 * drag - 82 * release;
    if (n >= 788 && n <= 909) point(x, y, smooth((n - 788) / 8) * (1 - smooth((n - 898) / 11)));
    let [lo, txt] = captions.findLast((a) => a[0] <= t);
    const hi = captions.find((a) => a[0] > t)?.[0] ?? 40;
    $('#engCaption').textContent = txt;
    $('#engCaption').style.opacity = Math.min(1, (t - lo) * 12 + 0.28, (hi - t) * 12 + 0.28);
    return [x, y];
  };
  window.requestAnimationFrame = (fn) => {
    window.tick = fn;
    return 1000;
  };
  window.frameClock = performance.now() + 180;
};
