import { texture, uniform, uv, vec2, vec4, mix, smoothstep, select } from 'three/tsl';
import * as T from 'three/webgpu';
import { makePen } from './pen.js';
const { sin, cos, PI } = Math;
const W = 4513,
  H = 1480;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));

const v = (x, y, z = 0) => new T.Vector3(x, y, z);
function put(p, g, m, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(g, m);
  o.position.set(x, y, z);
  p.add(o);
  return o;
}
function silk() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#ac8a57';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 3) {
    g.fillStyle = '#f7ddaa26';
    g.fillRect(i, 0, 1, 256);
    g.fillStyle = '#5537122a';
    g.fillRect(0, i, 256, 1);
  }
  for (let j = -1; j < 5; j++)
    for (let i = -1; i < 5; i++) {
      g.save();
      g.translate((i + (j % 2 ? 0.5 : 0)) * 64, j * 64);
      g.strokeStyle = '#e7c99484';
      g.lineWidth = 1.6;
      for (let l = 0; l < 8; l++) {
        g.rotate(PI / 4);
        g.beginPath();
        g.moveTo(0, 4);
        g.bezierCurveTo(-13, 17, 0, 18, 0, 25);
        g.bezierCurveTo(1, 19, 13, 17, 0, 4);
        g.stroke();
      }
      g.strokeStyle = '#563a2252';
      g.beginPath();
      g.arc(0, 0, 27, 0, 2 * PI);
      g.stroke();
      g.restore();
    }
  const texture = new T.CanvasTexture(c);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(18, 6);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
function mounting(scene) {
  put(
    scene,
    new T.BoxGeometry(W + 308, H + 120, 7),
    new T.MeshStandardMaterial({ map: silk(), roughness: 0.75 }),
    0,
    0,
    -7,
  );
  const gold = new T.MeshStandardMaterial({ color: 0xc69b56, metalness: 0.36, roughness: 0.43 });
  const black = new T.MeshStandardMaterial({ color: 0x2c1a11, metalness: 0.05, roughness: 0.33 });
  const bronze = new T.MeshStandardMaterial({ color: 0x986638, roughness: 0.65 });
  const cream = new T.MeshBasicMaterial({ color: 0xd1b783 });
  for (const s of [-1, 1]) {
    const x = s * (W / 2 + 147);
    put(scene, new T.BoxGeometry(17, H + 120, 1), cream, s * (W / 2 + 9), 0, -0.3);
    put(scene, new T.BoxGeometry(6, H + 120, 1), black, s * (W / 2 + 20), 0, -0.3);
    put(scene, new T.BoxGeometry(3, H + 120, 1), gold, s * (W / 2 + 41), 0, -0.3);
    put(scene, new T.BoxGeometry(W + 2, 6, 1), black, 0, s * (H / 2 + 5), -0.3);
    put(scene, new T.BoxGeometry(W + 2, 5, 1), cream, 0, s * (H / 2 + 11), -0.3);
    put(scene, new T.CylinderGeometry(31, 31, H + 130, 48), bronze, x, 0, 2);
    for (const t of [-1, 1]) {
      put(scene, new T.CylinderGeometry(26, 26, 110, 48), black, x, t * (H / 2 + 112), 2);
      put(scene, new T.CylinderGeometry(33, 33, 16, 48), gold, x, t * (H / 2 + 66), 2);
      put(scene, new T.CylinderGeometry(29, 29, 7, 48), gold, x, t * (H / 2 + 139), 2);
      put(scene, new T.CylinderGeometry(38, 38, 26, 48), black, x, t * (H / 2 + 158), 2);
      put(scene, new T.CylinderGeometry(37, 37, 4, 48), gold, x, t * (H / 2 + 170), 2);
    }
  }
  scene.add(new T.HemisphereLight(0xfff7e5, 0xffe7cd, 1.62));
  const sun = new T.DirectionalLight(0xfff5d9, 2.3);
  sun.position.set(5, 9, 6);
  scene.add(sun);
  const rim = new T.DirectionalLight(0xffe9bd, 1);
  rim.position.set(-7, -6, 5);
  scene.add(rim);
}
export async function makeWorld(canvas, urls, preferred) {
  const renderer = new T.WebGPURenderer({
    forceWebGL: preferred === 'webgl',
    canvas,
    alpha: true,
    antialias: true,
  });
  await renderer.init();
  renderer.setClearColor(0, 0);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(31, 1, 1, 45000);
  const textures = await Promise.all(urls.map((u) => new T.TextureLoader().loadAsync(u)));
  for (const tex of textures.slice(0, 2)) {
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
  }
  const order = textures[2];
  order.colorSpace = T.NoColorSpace;
  order.minFilter = order.magFilter = T.NearestFilter;
  order.generateMipmaps = false;
  // Both backends compile this single ink mask into their native shader language.
  const uniforms = { brush: uniform(-10), preview: uniform(0), study: uniform(new T.Vector2(-1, 0)) };
  const material = new T.MeshBasicNodeMaterial();
  // Interpolate coverage *after* decoding each time. Filtering the packed
  // channels directly would invent unrelated stroke times at a crossing.
  const size = vec2(W, H);
  const pixel = uv().mul(size).sub(0.5);
  const weight = pixel.fract();
  function coverage(x, y) {
    const code = texture(
      order,
      pixel
        .floor()
        .add(vec2(x + 0.5, y + 0.5))
        .div(size),
    );
    const arrival = code.rg.mul(255).add(0.5).floor().dot(vec2(256, 1));
    const active = arrival.sub(1).div(192).floor().equal(uniforms.study.x);
    const visible = smoothstep(-2.5, 2.5, uniforms.brush.sub(arrival)).mul(
      select(active, uniforms.study.y.oneMinus(), 1),
    );
    return code.b.mul(visible.oneMinus());
  }
  const mask = mix(
    mix(coverage(0, 0), coverage(1, 0), weight.x),
    mix(coverage(0, 1), coverage(1, 1), weight.x),
    weight.y,
  ).mul(uniforms.preview.oneMinus());
  material.colorNode = vec4(mix(texture(textures[0]).rgb, texture(textures[1]).rgb, mask), 1);
  put(scene, new T.PlaneGeometry(W, H), material);
  mounting(scene);
  const movePen = makePen(scene);
  const plane = new T.Plane(v(0, 0, 1), 0),
    ray = new T.Raycaster();
  let width, height, extent;
  const view = { x: 0, y: 0, zoom: 1, roll: 0, pitch: 0, yaw: 0 };
  const goal = { ...view };
  const constrain = () => {
    goal.zoom = clamp(goal.zoom, 0.72, 28);
    goal.x = clamp(goal.x, -W * 0.525, W * 0.525);
    goal.y = clamp(goal.y, -H * 0.57, H * 0.57);
    goal.pitch = clamp(goal.pitch, -1.02, 1.02);
    goal.yaw = clamp(goal.yaw, -1, 1);
  };
  function position(view) {
    const { x, y, zoom, pitch, yaw, roll } = view;
    const d = extent / (zoom * 2 * Math.tan((camera.fov * Math.PI) / 360));
    // Retain sub-millimetre depth precision at full scroll distance.
    camera.near = Math.max(2, d * 0.08);
    camera.far = d + 7300;
    camera.updateProjectionMatrix();
    camera.rotation.set(pitch, yaw, roll, 'YXZ');
    camera.position.copy(v(0, 0, d).applyQuaternion(camera.quaternion)).add(v(x, y));
    camera.updateMatrixWorld();
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    camera.aspect = width / height;
    extent = Math.max(1900, 5190 / camera.aspect);
    renderer.setPixelRatio(Math.min(2.5, devicePixelRatio, 3200 / width));
    renderer.setSize(width, height, false);
    camera.updateProjectionMatrix();
    position(view);
  }
  function pick(x, y) {
    ray.setFromCamera(new T.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
    return ray.ray.intersectPlane(plane, v(0, 0));
  }
  function pan(x1, y1, x2, y2) {
    const a = pick(x1, y1),
      b = pick(x2, y2);
    if (!a || !b) return;
    goal.x += a.x - b.x;
    goal.y += a.y - b.y;
    constrain();
  }
  function magnify(factor, x, y) {
    position(goal);
    const a = pick(x, y);
    goal.zoom *= factor;
    constrain();
    position(goal);
    const b = pick(x, y);
    if (a && b) {
      goal.x += a.x - b.x;
      goal.y += a.y - b.y;
    }
    constrain();
    position(view);
  }
  function draw(dt, state) {
    constrain();
    let pending = false;
    for (const k of Object.keys(view)) {
      let diff = goal[k] - view[k],
        tol = k === 'x' || k === 'y' ? 0.01 : 0.0001;
      if (Math.abs(diff) > tol) {
        pending = true;
        view[k] += diff * (1 - Math.exp(-dt * (k === 'zoom' ? 11 : 14)));
      } else view[k] = goal[k];
    }
    position(view);
    const { ink, preview } = state;
    uniforms.brush.value = ink;
    uniforms.preview.value = preview;
    uniforms.study.value.set(state.i, state.fade ?? 0);
    const pixels = (height * view.zoom) / extent;
    movePen(state, clamp(144 / pixels, 48, 164) / 36);
    renderer.render(scene, camera);
    return pending;
  }
  return {
    view,
    backend: renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl',
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      for (const tex of textures) tex.dispose();
      renderer.dispose();
    },
    goal,
    pick,
    pan,
    magnify,
    resize,
    draw,
    fitColumn: () => extent / 1810,
    studyZoom: () => clamp(extent / Math.max(218, 215 / camera.aspect), 2.25, 26),
    followZoom: () => clamp(extent / Math.max(334, 284 / camera.aspect), 2.25, 13),
    pixels: () => (height * view.zoom) / extent,
    frameHeight: (zoom) => extent / zoom,
  };
}
