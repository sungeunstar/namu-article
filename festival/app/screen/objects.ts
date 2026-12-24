import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PointLight,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
} from "three";
import { seed } from "./landscape";

const { PI, sin, cos } = Math;
const tau = PI * 2;
export const ramp = (x: number, a: number, b: number) => MathUtils.smoothstep(x, a, b);
const mix = MathUtils.lerp;
const brass = () =>
  new MeshStandardMaterial({
    color: 0xffc268,
    roughness: 0.34,
    metalness: 0.53,
    emissive: 0x422008,
  });

export function glowMap() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const light = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, alpha] of [
    [0, 1],
    [0.06, 0.79],
    [0.19, 0.32],
    [0.5, 0.067],
    [1, 0],
  ])
    light.addColorStop(at, "rgba(255,255,255," + alpha + ")");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}
export function glow(map: CanvasTexture, size: number, color: number) {
  const sprite = new Sprite(
    new SpriteMaterial({
      map,
      color,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  sprite.scale.setScalar(size);
  return sprite;
}

// Eight folded, ridged points. The two faces of each point catch different light.
export function guidingStar(map: CanvasTexture) {
  const group = new Group();
  const geo = new BufferGeometry(),
    vertices: number[] = [],
    values: number[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    const length = i === 4 ? 1.72 : i % 2 ? 0.58 : i % 4 ? 0.94 : 1.22;
    for (const side of [-1, 1]) {
      vertices.push(
        0,
        0,
        0.34,
        sin(a) * length,
        cos(a) * length,
        0,
        0.18 * sin(a + (side * PI) / 8),
        0.18 * cos(a + (side * PI) / 8),
        0,
      );
      values.push(
        1,
        1,
        0.84,
        1,
        0.52,
        0.13,
        ...(side > 0 ? [1, 0.86, 0.45] : [0.56, 0.16, 0.02]),
      );
    }
  }
  geo.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new Float32BufferAttribute(values, 3));
  const star = new Mesh(geo, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
  const flare = glow(map, 3.2, 0xffb348);
  const beam = glow(map, 1, 0xffdb85);
  beam.scale.set(5, 0.085, 1);
  beam.position.z = 0.35;
  const core = glow(map, 0.64, 0xfffdd9);
  core.position.z = 0.36;
  const etched = new Mesh(new TorusGeometry(0.61, 0.006, 6, 100), brass());
  etched.position.z = -0.08;
  group.add(star, flare, beam, core, etched);
  return group;
}

// A split celestial globe with engraved contours and meridians on each physical half.
export function firmamentGlobe(map: CanvasTexture) {
  const group = new Group();
  const metal = brass();
  const atlas = new ShaderMaterial({
    side: DoubleSide,
    vertexShader: `
      varying vec3 v, n;
      void main() {
        v=position;
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader: `
      varying vec3 v, n;
      void main(){
        vec3 p=normalize(v);
        float height=sin(p.x*8.+2.*cos(p.z*5.))+sin(p.y*7.+2.*p.x)+
          .5*sin(16.*p.z+2.1*sin(p.y*13.))+.22*sin(dot(p,vec3(27.,19.,15.)));
        float bands=abs(fract(height*2.6)-.5);
        float ink=1.-smoothstep(.015,.02+fwidth(height)*2.7,bands);
        float rim=pow(1.-abs(normalize(n).z),2.);
        float light=.5+.5*dot(normalize(n),normalize(vec3(.75,.6,.35)));
        vec3 c=mix(vec3(.014,.054,.085),vec3(.035,.30,.29),light);
        c+=vec3(1.,.68,.21)*(ink*(.08+.23*light)+rim*.86);
        c+=vec3(.23,.145,.07)*smoothstep(.3,.38,height);
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const halves = [-1, 1].map((side) => {
    const half = new Group();
    half.add(new Mesh(new SphereGeometry(1.84, 72, 52, (side * PI) / 2, PI), atlas));
    for (let i = -4; i <= 4; i++) {
      const ring = new Mesh(
        new TorusGeometry(Math.sqrt(1.86 ** 2 - (i * 0.37) ** 2), 0.011, 5, 64, PI),
        metal,
      );
      ring.rotation.set(PI / 2, 0, (-side * PI) / 2);
      ring.position.y = i * 0.37;
      half.add(ring);
    }
    const rim = new Mesh(new TorusGeometry(1.864, 0.042, 8, 112), metal);
    rim.rotation.y = PI / 2;
    half.add(rim);
    group.add(half);
    return half;
  });
  const orbits = [2.08, 2.32, 2.55].map((r, i) => {
    const hoop = new Group();
    hoop.add(new Mesh(new TorusGeometry(r, i === 1 ? 0.034 : 0.018, 8, 136), metal));
    const ticks: number[] = [];
    for (let j = 0; j < 120; j++) {
      const a = (tau * j) / 120;
      const rr = r + (j % 10 === 0 ? 0.155 : 0.052);
      ticks.push(r * sin(a), r * cos(a), 0, rr * sin(a), rr * cos(a), 0);
    }
    const marks = new BufferGeometry();
    marks.setAttribute("position", new Float32BufferAttribute(ticks, 3));
    hoop.add(new LineSegments(marks, new LineBasicMaterial({ color: 0xffdd92 })));
    const moon = new Mesh(new OctahedronGeometry(0.095, 1), metal);
    moon.position.set(r, 0, 0);
    hoop.add(moon);
    group.add(hoop);
    return hoop;
  });
  const core = glow(map, 3, 0xffad32);
  group.add(core);
  function update(b: number) {
    const split = ramp(b, 1.92, 2.38),
      collapse = ramp(b, 2.65, 3.14);
    const scale = ramp(b, 0.83, 1.3) * (1 - collapse);
    group.visible = scale > 0.001;
    if (!group.visible) return;
    group.scale.setScalar(scale * 0.91);
    group.position.set(-3.62, 0.08 - 2 * collapse, 0);
    group.rotation.set(0.13 * sin(2 * b), 0.5 * sin(3 * b) * (1 - split), 0.24 - 0.52 * split);
    halves.forEach((half, i) => {
      const side = 2 * i - 1;
      half.position.set(
        side * split * 0.91,
        -0.36 * split + i * 0.6 * split,
        side * split * 0.39,
      );
      half.rotation.set(0, side * split * 0.35, -side * split * 0.45);
    });
    orbits.forEach((ring, i) => {
      ring.rotation.set(
        0.59 + i * 0.47 + b * 0.13 + split * i * 0.49,
        i * 1.03 + b * 0.46,
        b * 0.8 + i,
      );
      ring.position.y = -split * (i - 0.65) * 1.18;
    });
    core.material.opacity = split;
    core.scale.set(2.4, 6.3, 1);
  }
  return { group, update };
}

// Two gilded trestles leave the crib and lock together as the upright and crossbar.
export function timber(map: CanvasTexture) {
  const group = new Group(),
    crib = new Group();
  const oak = new MeshStandardMaterial({ color: 0x984824, roughness: 0.81 });
  const trim = brass(),
    dark = new MeshStandardMaterial({ color: 0x481f1b });
  const unit = new BoxGeometry();
  function plank(root: Group, w: number, h: number, d: number, mat = oak) {
    const m = new Mesh(unit, mat);
    m.scale.set(w, h, d);
    root.add(m);
    return m;
  }
  const legs = [0, 1].map(() => {
    const leg = new Group();
    plank(leg, 1, 0.31, 0.25);
    plank(leg, 0.988, 0.202, 0.258, dark);
    for (const side of [-1, 1])
      plank(leg, 1.006, 0.024, 0.269, trim).position.y = side * 0.147;
    for (let i = 0; i < 4; i++)
      plank(leg, 0.94, 0.007, 0.264, oak).position.y = (i - 1.5) * 0.045;
    group.add(leg);
    return leg;
  });
  for (const side of [-1, 1]) {
    const wall = plank(crib, 2.8, 0.7, 0.09);
    wall.rotation.x = side * 0.8;
    wall.position.set(0, 0.41, side * 0.34);
    plank(crib, 2.94, 0.068, 0.09, trim).position.set(0, 0.65, side * 0.59);
    const rear = plank(crib, 2.12, 0.13, 0.18, dark);
    rear.position.set(0, -0.29, -0.6);
    rear.rotation.z = side * 0.92;
  }
  const hay = plank(crib, 2.44, 0.22, 0.9, trim);
  hay.position.y = 0.53;
  for (let i = 0; i < 58; i++) {
    const straw = plank(crib, 0.33 + seed(i) * 0.57, 0.024, 0.026, trim);
    straw.position.set(
      (seed(i + 63) - 0.5) * 2.81,
      0.62 + seed(i + 184) * 0.1,
      seed(i + 134) - 0.5,
    );
    straw.rotation.set(0, seed(i) * 1.5, seed(i + 5) - 0.5);
  }
  const light = new PointLight(0xffac49, 8, 5);
  light.position.set(0, 1, 0.35);
  const aura = glow(map, 3.4, 0xffb057);
  aura.position.set(0, 0.83, 0.69);
  const spark = glow(map, 1, 0xfff4ce);
  spark.scale.set(3.8, 1.4, 1);
  spark.position.set(0, 0.7, 0.74);
  crib.add(light, aura, spark);
  group.add(crib);
  function update(b: number) {
    const open = ramp(b, 3.83, 4.22),
      lift = ramp(b, 4.76, 5.26);
    const shift = ramp(b, 5.65, 6.2),
      away = ramp(b, 6.73, 7.16);
    group.visible = open > 0 && away < 1;
    group.position.set(
      -3.56 + 7.14 * shift,
      -1.14 - 2 * (1 - open) + 1.08 * lift + 5.2 * away,
      0.46 * open + 1.9 * sin(shift * PI),
    );
    group.rotation.set(0.26 * (1 - lift), 0.4 * cos(b * 2) + PI * shift, -0.04 * lift);
    group.scale.setScalar(0.95 + 0.15 * open - 0.14 * lift);
    crib.scale.setScalar(Math.max(0.001, 1 - ramp(b, 4.7, 5.06)));
    crib.visible = b < 5.06;
    light.intensity = 7 * (1 - lift);
    legs.forEach((leg, i) => {
      leg.rotation.z = mix(i ? -0.82 : 0.82, i ? 0 : PI / 2, lift);
      leg.scale.x = mix(2.12, i ? 3.25 : 5.22, lift);
      leg.position.set(
        0,
        mix(-0.26, i ? 0.91 : 0, lift),
        mix(0.61 + i * 0.26, i ? 0.134 : 0, lift),
      );
    });
  }
  return { group, update };
}
