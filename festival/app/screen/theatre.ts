import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  FogExp2,
  HemisphereLight,
  InstancedMesh,
  Material,
  MathUtils,
  Mesh,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { createEmblems } from "./emblems";
import { bethlehem, firmament, hillside, seed } from "./landscape";
import { firmamentGlobe, glow, glowMap, guidingStar, ramp, timber } from "./objects";

// Light cues are in chapter coordinates. The same sun travels between frames.
const cues = [
  [0x150a17, 0x98332b, 0, 2.39, 0.7],
  [0x031e27, 0xa67036, -3.6, 0.2, 1.1],
  [0x130611, 0x8b1422, -3.5, 0, 0.44],
  [0x040a24, 0x48426b, 3.5, 1, 0.65],
  [0x031d2c, 0xb05031, -3.5, -0.5, 0.98],
  [0x220817, 0xb21a22, -3.55, 0.82, 0.88],
  [0x180612, 0x930f1b, 3.58, 0.78, 0.68],
  [0x360917, 0x852321, 3.6, -0.58, 0.65],
  [0x041123, 0x286371, -3.6, 0.1, 0.42],
  [0x021d1e, 0x357962, -3.62, 0.04, 0.57],
  [0x130c20, 0x712237, 3.6, 0, 0.6],
  [0x151632, 0xd17c4a, 3.5, 1, 0.98],
  [0x200918, 0xa53521, 0, 2.44, 0.81],
  [0x150a17, 0x98332b, 0, 2.69, 0.51],
].map(([top, bottom, x, y, energy]) => ({
  top: new Color(top).convertLinearToSRGB(),
  bottom: new Color(bottom).convertLinearToSRGB(),
  x,
  y,
  energy,
}));
const sunrise = new Color(0xffad55).convertLinearToSRGB();
const { cos, sin, PI } = Math;
const mix = MathUtils.lerp;

export function createTheatre(node: HTMLDivElement) {
  const renderer = new WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  const scene = new Scene();
  const camera = new PerspectiveCamera((2 * Math.atan(1 / 3) * 180) / PI, 16 / 9, 0.14, 60);
  const fog = new FogExp2(0x43172a, 0.038);
  scene.fog = fog;
  const { sky, uniforms: u } = firmament();
  const key = new DirectionalLight(0xffefcb, 3.2);
  const rim = new DirectionalLight(0xffaf61, 4.1);
  const ambient = new HemisphereLight(0xffdfb5, 0x6e3141, 1.13);
  const map = glowMap();
  const star = guidingStar(map),
    globe = firmamentGlobe(map);
  const hills = hillside(),
    town = bethlehem();
  const wood = timber(map),
    emblems = createEmblems();
  const rays = glow(map, 1, 0xffc062);
  const dawn = glow(map, 1, 0xffe3ac);
  const galaxy = new BufferGeometry();
  const dust: number[] = [];
  for (let i = 0; i < 2500; i++) {
    const z = seed(i + 11) * 23 - 18;
    dust.push((seed(i) - 0.5) * 1.52 * (12 - z), (seed(i + 59) - 0.5) * 0.97 * (12 - z), z);
  }
  galaxy.setAttribute("position", new Float32BufferAttribute(dust, 3));
  const stars = new Points(
    galaxy,
    new PointsMaterial({
      map,
      size: 0.16,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      color: 0xffda8b,
    }),
  );
  scene.add(
    sky,
    ambient,
    key,
    rim,
    stars,
    star,
    globe.group,
    wood.group,
    hills,
    town,
    emblems.group,
    rays,
    dawn,
  );
  node.appendChild(renderer.domElement);
  let previous = -1;
  const size = () => {
    const w = node.clientWidth,
      h = node.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(1.6, devicePixelRatio, 1920 / w));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    previous = -1;
  };
  size();
  const ro = new ResizeObserver(size);
  ro.observe(node);
  const target = new Vector3();
  function draw(b: number, time: number) {
    if (previous === time) return;
    previous = time;
    const i = Math.floor(b);
    const prev = cues[Math.max(0, i - 1)],
      current = cues[i];
    const blend = ramp(b - i, 0, 0.23);
    const rising = ramp(b, 6.25, 6.68) * (1 - ramp(b, 6.78, 7.23));
    const city =
      ramp(b, 2.72, 3.54) * (1 - ramp(b, 4.68, 5.12)) +
      ramp(b, 8.87, 9.4) * (1 - ramp(b, 9.78, 10.13)) +
      ramp(b, 10.84, 11.57);
    const settle = ramp(b, 11.65, 12.48);
    const flight = sin(PI * ramp(b, 5.66, 6.18));
    const pulse = sin(PI * ramp(b, 10.89, 11.36));
    u.zenith.value.lerpColors(prev.top, current.top, blend);
    u.horizon.value.lerpColors(prev.bottom, current.bottom, blend).lerp(sunrise, rising);
    u.sun.value.set(mix(prev.x, current.x, blend), mix(prev.y, current.y, blend));
    u.radiance.value = mix(prev.energy, current.energy, blend) + rising * 0.49 + pulse;
    u.clock.value = time;
    fog.color.copy(u.horizon.value).convertSRGBToLinear().multiplyScalar(0.44);
    key.position.set(4 * cos(time * 0.57), 3.5, 4.5);
    rim.position.set(u.sun.value.x, 3, -4);
    ambient.intensity = 0.8 + city * 0.52;
    stars.rotation.set(0.05 * sin(time * 0.09), 0.014 * cos(time * 0.18), time * 0.004);
    stars.material.opacity = 0.69 + 0.19 * sin(time * 0.58);
    // Translate the camera past the timber, then through the rose window.
    const dolly = flight * 1.85 + 1.68 * pulse + city * 0.65 + 0.38 * ramp(b, 13, 14);
    const drift = 0.83 * sin(time * 0.155);
    camera.position.set(
      drift + flight * 1.53,
      0.42 * cos(time * 0.18) + flight * 0.42,
      12 - dolly,
    );
    target.set(0.06 * drift + 0.2 * pulse, 0, 0);
    camera.lookAt(target);
    camera.rotation.z = 0.006 * sin(time * 0.21) + flight * 0.064;
    hills.position.set(
      -0.61 * drift,
      -0.64 + city * 0.07 + flight * 0.45 - 1.33 * settle,
      -0.4,
    );
    town.visible = city > 0;
    town.position.set(
      1.31 * cos(time * 0.117),
      -4.5 * (1 - city) - 0.66 - 1.22 * settle,
      -1.36 + 0.84 * city,
    );
    town.rotation.y = 0.13 * sin(time * 0.127);
    globe.update(b);
    wood.update(b);
    emblems.update(b);
    const first = 1 - ramp(b, 0.81, 1.18);
    const promise = ramp(b, 2.57, 3.23) * (1 - ramp(b, 4.66, 5.16));
    const returns = ramp(b, 10.92, 11.36);
    const starSize =
      0.52 * first +
      promise * (1 - 0.55 * ramp(b, 3.68, 4.25)) +
      returns * (1.08 - 0.54 * ramp(b, 11.71, 12.29) - 0.1 * ramp(b, 12.9, 13.25));
    const fall = ramp(b, 2.62, 3.22),
      travel = ramp(b, 3.69, 4.22);
    const home = ramp(b, 11.76, 12.22);
    const sx =
      b < 2
        ? -3.6 * ramp(b, 0.8, 1.15)
        : b < 6
          ? -3.5 + 7.05 * (fall - travel)
          : 3.53 * (1 - home);
    const sy =
      b < 2
        ? 2.51 * (1 - ramp(b, 0.8, 1.15))
        : b < 6
          ? 1.01 * fall + travel * 0.83 + 1.43 * sin(PI * travel)
          : 1.06 + home * 1.26 + 0.52 * ramp(b, 12.82, 13.34);
    star.visible = starSize > 0.001;
    star.position.set(sx, sy, -0.26);
    star.scale.setScalar(starSize * (1 + 0.036 * sin(time * 1.5)));
    star.rotation.set(
      0.12 * sin(time * 0.34),
      0.27 * cos(time * 0.45),
      2 * PI * (travel + home) + 0.045 * sin(time * 0.68),
    );
    // Shafts of light descend into the crib and cross the empty horizon at dawn.
    const pillar = ramp(b, 3.92, 4.28) * (1 - ramp(b, 4.59, 4.97));
    rays.visible = pillar > 0 || rising > 0 || pulse > 0;
    rays.position.set(pillar > 0 ? -3.53 : 3.53, 0.61, -0.42);
    rays.scale.set(pillar > 0 ? 0.97 : 14, pillar > 0 ? 5.18 : 0.32, 1);
    rays.material.opacity = 0.76 * pillar + rising + 0.85 * pulse;
    dawn.visible = rising > 0 || pulse > 0;
    dawn.position.set(3.64, 0.8 + 0.87 * rising, -0.3);
    dawn.scale.setScalar(6 * rising + 11 * pulse);
    dawn.material.opacity = Math.max(rising, pulse);
    renderer.render(scene, camera);
  }
  function dispose() {
    ro.disconnect();
    const materials = new Set<Material>();
    const geometries = new Set<BufferGeometry>();
    scene.traverse((obj) => {
      if (obj instanceof InstancedMesh) obj.dispose();
      const drawable = obj as Mesh;
      if (drawable.geometry) geometries.add(drawable.geometry);
      if (drawable.material) materials.add(drawable.material as Material);
    });
    for (const m of materials) m.dispose();
    for (const g of geometries) g.dispose();
    map.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  }
  return { draw, dispose };
}
