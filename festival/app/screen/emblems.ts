import {
  CatmullRomCurve3,
  Color,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  TubeGeometry,
  Vector3,
} from "three";

const { sin, cos, PI } = Math;
const tau = 2 * PI;
const polar = (radius: number, a: number, z = 0) =>
  new Vector3(radius * sin(a), radius * cos(a), z);

// Each wire has a solid brass core and a set of points for travelling highlights.
function emblem() {
  const group = new Group();
  const metal = new MeshStandardMaterial({
    color: 0xffcd78, metalness: 0.58, roughness: 0.29, emissive: 0x492003,
  });
  const points: Vector3[] = [];
  const wire = (path: (t: number) => Vector3, thickness: number, closed = true, n = 80) => {
    const curve = new CatmullRomCurve3(
      Array.from({ length: closed ? n : n + 1 }, (_, i) => path(i / n)),
      closed,
    );
    const tube = new TubeGeometry(curve, n, thickness, 8, closed);
    group.add(new Mesh(tube, metal));
    points.push(...curve.getSpacedPoints(n));
  };
  const ring = (radius: number, z: number, thickness: number) =>
    wire(t => polar(radius, tau * t, z), thickness);
  const ray = (a: number, inner: number, outer: number, z: number, thickness: number) =>
    wire(t => polar(inner + (outer - inner) * t, a, z), thickness, false, 6);
  return { group, metal, wire, ring, ray, points };
}

// Nested tongues of flame, tilted around a shared vertical axis.
function flame() {
  const f = emblem();
  for (let i = 0; i < 9; i++) {
    const s = 1 - i * 0.09;
    f.wire(t => {
      const a = tau * t;
      const y = (1 + cos(a)) / 2;
      const x = 1.55 * sin(a) * (1 - y) + 0.52 * sin(2 * PI * y);
      return new Vector3(
        s * x * cos(i * 0.26),
        -1.91 + i * 0.105 + 4.13 * s * y,
        s * x * sin(i * 0.26) + i * 0.04,
      );
    }, i % 3 ? 0.016 : 0.042);
  }
  f.ring(2.34, -0.9, 0.009);
  return f;
}

function union() {
  const u = emblem();
  for (const side of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      const r = 1.49 + i * 0.054;
      u.wire(t => {
        const a = tau * t;
        return new Vector3(
          side * 0.84 + r * sin(a),
          side * 0.18 + r * cos(a) * 0.89,
          side * r * cos(a) * 0.46 + i * 0.035,
        );
      }, i === 0 ? 0.055 : 0.014);
    }
  }
  return u;
}

function crown() {
  const c = emblem();
  for (const y of [-1.17, -1.02, -0.8, -0.72]) {
    c.wire(t => new Vector3(1.65 * sin(tau * t), y, 1.65 * cos(tau * t)), 0.036);
  }
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8;
    for (const side of [-1, 1]) {
      for (const offset of [0, 0.09, 0.18]) {
        c.wire(t => {
          const angle = a + side * (0.49 - offset) * (1 - t);
          const r = 1.64 + 0.49 * t * t;
          return new Vector3(r * sin(angle), -0.75 + 2.25 * t, r * cos(angle));
        }, offset ? 0.014 : 0.041, false, 24);
      }
    }
    c.wire(t => new Vector3(
      2.13 * sin(a) + 0.105 * cos(a) * sin(tau * t),
      1.61 + 0.14 * cos(tau * t),
      2.13 * cos(a) - 0.105 * sin(a) * sin(tau * t),
    ), 0.032, true, 18);
  }
  return c;
}

// Twelve separate petals share one centre, like a rose window around a cross.
function church() {
  const c = emblem();
  for (const r of [0.9, 1, 2.18, 2.28, 2.42]) c.ring(r, 0, r === 2.28 ? 0.047 : 0.019);
  for (let i = 0; i < 12; i++) {
    const a = tau * i / 12;
    for (const s of [1, 0.7]) {
      c.wire(t => polar(
        1.59 + 0.57 * s * cos(tau * t),
        a + 0.202 * s * sin(tau * t),
        0.35 * s * sin(tau * t),
      ), s === 1 ? 0.032 : 0.013, true, 36);
    }
  }
  c.ray(0, -0.71, 0.71, 0.3, 0.07);
  c.wire(t => new Vector3(t - 0.5, 0.22, 0.3), 0.07, false, 8);
  return c;
}

function star() {
  const s = emblem();
  for (let i = 0; i < 8; i++) {
    const a = tau * i / 8;
    const length = i % 2 ? 1.46 : i % 4 ? 2.04 : 2.56;
    for (const side of [-1, 1]) {
      s.wire(t => polar(0.38 + (length - 0.38) * t,
        a + side * PI / 8 * (1 - t) ** 4, 0.52 * (1 - t)),
        0.031, false, 32);
    }
    s.ray(a, 0, length, 0, 0.021);
  }
  s.ring(1.61, -0.36, 0.016);
  s.ring(1.69, -0.36, 0.009);
  for (let i = 0; i < 48; i++) {
    if (i % 6 !== 0) s.ray(tau * i / 48, 1.78, i % 3 ? 1.95 : 2.29, -0.33, 0.011);
  }
  return s;
}

export function createEmblems() {
  const group = new Group();
  const forms = [flame(), union(), crown(), church(), star()];
  for (const form of forms) group.add(form.group);
  const count = 1100;
  const geometry = new OctahedronGeometry(1);
  const material = new MeshStandardMaterial({
    metalness: 0.28, roughness: 0.32, emissive: 0x733400,
  });
  const sparks = new InstancedMesh(geometry, material, count);
  sparks.frustumCulled = false;
  group.add(sparks);
  const seed = (i: number) => MathUtils.euclideanModulo(sin(i * 48.71) * 9343.19, 1);
  const points = forms.map(form => Array.from({ length: count }, (_, i) =>
    form.points[Math.floor(seed(i + 31) * form.points.length)]));
  const dust = Array.from({ length: count }, (_, i) => {
    sparks.setColorAt(i, new Color(i % 5 ? 0xffb844 : 0xfff6db));
    return polar(0.6 + seed(i) * 2.2, i * 2.39996, 2.3 * sin(i));
  });
  const bead = new Object3D();
  const from = new Vector3(), to = new Vector3();
  // Sample the film clock directly so a loop, seek or dropped frame needs no reset.
  function update(beat: number) {
    const index = Math.min(4, Math.floor((beat - 70) / 10));
    const t = beat - 70 - index * 10;
    const turn = 0.26 * sin(beat * 0.38);
    forms.forEach((form, i) => { form.group.visible = i === index; });
    const form = forms[index].group;
    form.rotation.set(index === 2 ? 0.22 : 0.12 * cos(beat * 0.4), turn, 0);
    const arrive = MathUtils.smoothstep(t, 0, 2.5);
    const leave = MathUtils.smoothstep(t, 8.1, 10);
    form.scale.setScalar(0.87 + arrive * 0.13 - leave * 0.13);
    form.updateMatrix();
    const metal = forms[index].metal;
    metal.transparent = true;
    metal.opacity = arrive * (1 - leave);
    for (let i = 0; i < count; i++) {
      const delay = (i % 17) / 17;
      const gather = MathUtils.smoothstep(t, delay * 0.75, 1.9 + delay) *
        (1 - MathUtils.smoothstep(t, 7.55 + delay, 10));
      const p = dust[i];
      const angle = beat * 0.25 + p.z;
      from.set(p.x * cos(angle) - p.y * sin(angle),
        p.x * sin(angle) + p.y * cos(angle), p.z);
      to.copy(points[index][i]).applyMatrix4(form.matrix);
      bead.position.lerpVectors(from, to, i % 11 ? gather : 0);
      const size = (i % 17 ? 0.019 : 0.048) * (0.76 + 0.39 * sin(i + beat * 2));
      bead.scale.set(size, size * (i % 17 ? 1.3 : 2.1), size);
      bead.rotation.y = angle;
      bead.updateMatrix();
      sparks.setMatrixAt(i, bead.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
  }
  function dispose() {
    sparks.dispose();
    geometry.dispose();
    material.dispose();
    for (const form of forms) {
      form.group.traverse(child => {
        if (child instanceof Mesh) child.geometry.dispose();
      });
      form.metal.dispose();
    }
  }
  return { group, update, dispose };
}
