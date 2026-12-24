import {
  CatmullRomCurve3,
  Color,
  BoxGeometry,
  BufferGeometry,
  DoubleSide,
  MeshBasicMaterial,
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
    transparent: true,
    color: 0xffcd78,
    metalness: 0.58,
    roughness: 0.29,
    emissive: 0x492003,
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
    wire((t) => polar(radius, tau * t, z), thickness);
  const ray = (a: number, inner: number, outer: number, z: number, thickness: number) =>
    wire((t) => polar(inner + (outer - inner) * t, a, z), thickness, false, 6);
  return { group, metal, wire, ring, ray, points };
}

// Nested tongues of flame, tilted around a shared vertical axis.
function flame() {
  const f = emblem();
  for (let i = 0; i < 9; i++) {
    const s = 1 - i * 0.09;
    f.wire(
      (t) => {
        const a = tau * t;
        const y = (1 + cos(a)) / 2;
        const x = 1.55 * sin(a) * (1 - y) + 0.52 * sin(2 * PI * y);
        return new Vector3(
          s * x * cos(i * 0.26),
          -1.91 + i * 0.105 + 4.13 * s * y,
          s * x * sin(i * 0.26) + i * 0.04,
        );
      },
      i % 3 ? 0.016 : 0.042,
    );
  }
  f.ring(2.34, -0.9, 0.009);
  return f;
}

function union() {
  const u = emblem();
  for (const side of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      const r = 1.49 + i * 0.054;
      u.wire(
        (t) => {
          const a = tau * t;
          return new Vector3(
            side * 0.84 + r * sin(a),
            side * 0.18 + r * cos(a) * 0.89,
            side * r * cos(a) * 0.46 + i * 0.035,
          );
        },
        i === 0 ? 0.055 : 0.014,
      );
    }
  }
  return u;
}

function crown() {
  const c = emblem();
  for (const y of [-1.17, -1.02, -0.8, -0.72]) {
    c.wire((t) => new Vector3(1.65 * sin(tau * t), y, 1.65 * cos(tau * t)), 0.036);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8;
    for (const side of [-1, 1]) {
      for (const offset of [0, 0.09, 0.18]) {
        c.wire(
          (t) => {
            const angle = a + side * (0.49 - offset) * (1 - t);
            const r = 1.64 + 0.49 * t * t;
            return new Vector3(r * sin(angle), -0.75 + 2.25 * t, r * cos(angle));
          },
          offset ? 0.014 : 0.041,
          false,
          24,
        );
      }
    }
    c.wire(
      (t) =>
        new Vector3(
          2.13 * sin(a) + 0.105 * cos(a) * sin(tau * t),
          1.61 + 0.14 * cos(tau * t),
          2.13 * cos(a) - 0.105 * sin(a) * sin(tau * t),
        ),
      0.032,
      true,
      18,
    );
  }
  return c;
}

// Twelve separate petals share one centre, like a rose window around a cross.
function church() {
  const c = emblem();
  for (const r of [0.9, 1, 2.18, 2.28, 2.42]) c.ring(r, 0, r === 2.28 ? 0.047 : 0.019);
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12;
    for (const s of [1, 0.7]) {
      c.wire(
        (t) =>
          polar(
            1.59 + 0.57 * s * cos(tau * t),
            a + 0.202 * s * sin(tau * t),
            0.35 * s * sin(tau * t),
          ),
        s === 1 ? 0.032 : 0.013,
        true,
        36,
      );
    }
  }
  c.ray(0, -0.71, 0.71, 0.3, 0.07);
  c.wire((t) => new Vector3(t - 0.5, 0.22, 0.3), 0.07, false, 8);
  return c;
}

// The rose sits in a pair of ribbed lancet arches. Their vertical hinges open
// outward onto the same valley that was visible above the manger.
function sanctuary(rose: Group) {
  const group = new Group();
  const panes = [0xd85239, 0x18b2a4, 0x2b74c6, 0xffb239].map(
    (color) =>
      new MeshBasicMaterial({
        color,
        side: DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
  );
  const vertices = [polar(1.59, 0, -0.04)];
  const indices: number[] = [];
  for (let j = 0; j <= 36; j++) {
    const t = (tau * j) / 36;
    vertices.push(polar(1.59 + 0.57 * cos(t), 0.202 * sin(t), 0.35 * sin(t) - 0.04));
    if (j > 0) indices.push(0, j, j + 1);
  }
  const pane = new BufferGeometry().setFromPoints(vertices);
  pane.setIndex(indices);
  for (let i = 0; i < 12; i++) {
    const petal = new Mesh(pane, panes[i % 4]);
    petal.rotation.z = (-tau * i) / 12;
    petal.renderOrder = -1;
    rose.add(petal);
  }
  const metal = new MeshStandardMaterial({
    color: 0xf8bb60,
    metalness: 0.46,
    roughness: 0.4,
    transparent: true,
  });
  const sides = [-1, 1].map((side) => {
    const half = new Group();
    for (let i = 0; i < 5; i++) {
      const radius = 2.64 + i * 0.12;
      const path = Array.from({ length: 61 }, (_, j) => {
        const a = j / 60;
        return new Vector3(
          side * (radius * Math.cos((a * PI) / 2) - 2.9),
          radius * (Math.sin((a * PI) / 2) + 0.32 * a ** 4),
          i * 0.08,
        );
      });
      half.add(
        new Mesh(
          new TubeGeometry(new CatmullRomCurve3(path), 60, i % 2 ? 0.073 : 0.018, 8, false),
          metal,
        ),
      );
      const col = new Mesh(new BoxGeometry(i % 2 ? 0.113 : 0.032, 6, 0.12), metal);
      col.position.set(side * (radius - 2.9), -3, i * 0.08);
      half.add(col);
    }
    half.position.x = side * 2.9;
    group.add(half);
    return half;
  });
  function update(b: number) {
    const arrive = ramp(b, 9.82, 10.34),
      open = ramp(b, 10.75, 11.45);
    group.visible = b > 9.82 && b < 11.5;
    group.position.set(3.6, 0.06, -0.38);
    group.scale.setScalar(0.76 + 0.09 * arrive + 0.36 * open);
    sides.forEach((s, i) => {
      s.rotation.y = (2 * i - 1) * open * 1.45;
    });
    panes.forEach((p, i) => {
      p.opacity =
        0.83 * ramp(b, 10.03 + i * 0.042, 10.41 + i * 0.042) * (1 - ramp(b, 10.73, 10.95));
    });
    metal.opacity = arrive * (1 - ramp(b, 11.06, 11.48));
  }
  return { group, update };
}

export function createEmblems() {
  const group = new Group();
  const forms = [flame(), union(), crown(), church()];
  const window = sanctuary(forms[3].group);
  group.add(window.group);
  for (const form of forms) group.add(form.group);
  const count = 1152;
  const sparks = new InstancedMesh(
    new OctahedronGeometry(1),
    new MeshStandardMaterial({
      metalness: 0.28,
      roughness: 0.32,
      emissive: 0x733400,
    }),
    count,
  );
  sparks.frustumCulled = false;
  group.add(sparks);
  const seed = (i: number) => MathUtils.euclideanModulo(sin(i * 48.71) * 9343.19, 1);
  const points = forms.map((form) =>
    Array.from(
      { length: count },
      (_, i) => form.points[Math.floor(seed(i + 31) * form.points.length)],
    ),
  );
  for (let i = 0; i < count; i++) sparks.setColorAt(i, new Color(i % 5 ? 0xffb844 : 0xfff6db));
  const bead = new Object3D();
  const from = new Vector3(),
    to = new Vector3();

  function update(b: number) {
    group.visible = b > 6.72 && b < 11.5;
    if (!group.visible) return;
    window.update(b);
    forms.forEach(({ group: form, metal }, i) => {
      const p = b - (7 + i);
      const side = i === 0 || i === 3 ? 1 : -1;
      form.visible = p > 0 && p < 1;
      const rise = ramp(p, 0, 0.25),
        leave = ramp(p, 0.78, 1);
      form.position.set(
        3.6 * side,
        (i === 2 ? 0.28 : 0) - 0.43 * (1 - rise) + 0.28 * leave,
        0,
      );
      form.rotation.set(
        i === 2 ? 0.24 : 0.07 * cos(b * 5),
        (i === 3 ? 0.045 : 0.34) * sin(b * 4.5) + (1 - rise) * 0.7 - leave * 0.64,
        i === 0 ? 0.09 * sin(p * 8) : 0,
      );
      form.scale.setScalar((i === 3 ? 0.85 : 1) * (0.88 + 0.12 * rise - 0.11 * leave));
      form.updateMatrix();
      metal.opacity = rise * (1 - leave);
    });
    // Each grain follows its own arc directly between the two wire frameworks.
    const next = Math.min(4, Math.max(0, Math.floor(b - 6.5)));
    const t = b - (next + 7);
    for (let i = 0; i < count; i++) {
      const u = ramp(t, -0.26 + seed(i) * 0.19, 0.08 + seed(i + 5) * 0.2);
      const arc = sin(PI * u);
      if (next === 0) from.set(3.62, 4.8 + seed(i) * 2, 0);
      else from.copy(points[next - 1][i]).applyMatrix4(forms[next - 1].group.matrix);
      if (next === 4) to.set(3.56, 1.08, -0.1);
      else to.copy(points[next][i]).applyMatrix4(forms[next].group.matrix);
      bead.position.lerpVectors(from, to, u);
      bead.position.y += arc * (1.8 * sin(i * 0.67) + 0.85);
      bead.position.z += arc * 2.2 * cos(i * 0.302);
      bead.position.x += arc * sin(i * 1.85);
      const size =
        (i % 19 ? 0.019 : 0.053) *
        (0.8 + 0.37 * sin(i + b * 16)) *
        (1 - ramp(b, 11.06, 11.32));
      bead.scale.set(size, size * 1.8, size);
      bead.rotation.y = b * 2 + seed(i);
      bead.updateMatrix();
      sparks.setMatrixAt(i, bead.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
  }
  return { group, update };
}

function ramp(value: number, lo: number, hi: number) {
  return MathUtils.smoothstep(value, lo, hi);
}
