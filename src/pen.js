import * as T from 'three/webgpu';

// Local +Y points from the point of the tuft to the end cap.
export function makePen(parent) {
  const pen = new T.Group();
  parent.add(pen);
  const mesh = (g, color, y = 0) => {
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ color, roughness: 0.56, metalness: 0.07 }));
    m.position.y = y;
    pen.add(m);
    return m;
  };
  const ring = (lo, hi, a, b, color) =>
    mesh(new T.CylinderGeometry(b, a, hi - lo, 20), color, (lo + hi) / 2);
  const black = 0x231815,
    red = 0x962f17,
    gold = 0xecaf4e;
  const barrel = new T.Group();
  pen.add(barrel);
  const shaft = ring(0, 1, 0.74, 0.61, 0x9d4820);
  barrel.add(shaft);
  const stripe = ring(0, 1, 0.096, 0.068, 0xffc468);
  stripe.position.z = 0.68;
  barrel.add(stripe);
  const shoe = ring(0, 2.5, 1.03, 0.78, black);
  const collar = ring(0, 0.51, 1.08, 1.06, gold);
  const binding = ring(0, 0.85, 0.86, 0.85, red);
  const seam = ring(0, 0.27, 0.85, 0.84, gold);
  const grip = new T.Group();
  pen.add(grip);
  function detail(y, a, b, r, color) {
    const part = ring(y, y + b, a, r, color);
    grip.add(part);
  }
  detail(-2.36, 0.8, 0.38, 0.8, gold);
  detail(-1.98, 0.78, 3.88, 0.78, black);
  detail(1.89, 0.8, 0.33, 0.8, gold);
  detail(8.5, 0.7, 2.25, 0.71, black);
  detail(8.55, 0.77, 0.35, 0.77, gold);
  detail(10.73, 0.71, 0.61, 0.46, red);
  const eye = mesh(new T.TorusGeometry(0.49, 0.13, 6, 16), 0x663222, 11.75);
  grip.add(eye);
  const tuft = new T.BufferGeometry(),
    colors = [],
    idx = [],
    N = 24,
    H = 16;
  const pos = new T.BufferAttribute(new Float32Array((N + 1) * (H + 1) * 3), 3);
  for (let j = 0; j <= H; j++)
    for (let k = 0; k <= N; k++) {
      const u = j / H,
        angle = (k * 2 * Math.PI) / N,
        id = j * (N + 1) + k;
      const color = new T.Color(0x0d1012).lerp(
        new T.Color(0xffe3ad),
        T.MathUtils.smoothstep(u + 0.04 * Math.sin(7 * angle), 0.48, 0.9),
      );
      color.multiplyScalar(0.83 + 0.17 * Math.sin(angle * 11));
      colors.push(color.r, color.g, color.b);
      if (j < H && k < N) idx.push(id, id + N + 1, id + 1, id + 1, id + N + 1, id + N + 2);
    }
  tuft.setIndex(idx);
  tuft.setAttribute('normal', new T.BufferAttribute(new Float32Array(pos.count * 3), 3));
  tuft.setAttribute('position', pos);
  tuft.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const hairs = new T.Mesh(
    tuft,
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.94 }),
  );
  pen.add(hairs);
  hairs.frustumCulled = false;
  return ({ penOn, nib, motion }, unit) => {
    pen.visible = penOn;
    if (!penOn) return;
    const { x, y, curl, pressure, lift } = motion;
    // Keep the tip on the recorded trace. The butt leans into the next
    // stroke while the hairs flex behind it, without changing shaft length.
    const axis = new T.Vector3(
      0.67 + 0.19 * x + 0.11 * curl - 0.09 * lift,
      0.86 + 0.18 * y - 0.08 * curl,
      1.04 + 0.25 * pressure,
    ).normalize();
    const side = new T.Vector3(axis.y, -axis.x, 0).normalize();
    if (side.lengthSq() === 0) side.set(1, 0, 0);
    const front = new T.Vector3().crossVectors(side, axis);
    pen.position.set(nib.x, nib.y, 0.16 + 7 * unit * lift);
    pen.scale.setScalar(unit);
    pen.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(side, axis, front));
    const len = 7.2 - pressure * 1.35;
    grip.position.y = len + 25;
    barrel.position.y = len + 1;
    barrel.scale.y = 33;
    shoe.position.y = len + 1.23;
    collar.position.y = len + 0.25;
    binding.position.y = len + 2.64;
    seam.position.y = len + 3.17;
    const pull = x * side.x + y * side.y;
    for (let j = 0; j <= H; j++) {
      const u = j / H;
      const radius = (0.035 + 1.42 * Math.sin(u * Math.PI * 0.8) ** 1.36) * (0.92 + pressure * 0.36);
      const bend = pull * pressure * 1.46 * Math.sin(u * Math.PI);
      for (let k = 0; k <= N; k++) {
        const angle = (k * 2 * Math.PI) / N;
        pos.setXYZ(
          j * (N + 1) + k,
          bend + radius * Math.cos(angle),
          u * len,
          0.83 * radius * Math.sin(angle),
        );
      }
    }
    pos.needsUpdate = true;
    tuft.computeVertexNormals();
  };
}
