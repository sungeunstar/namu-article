import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";

export const seed = (i: number) => {
  const n = Math.sin(1.37 + i * 13.719) * 13597.6;
  return n - Math.floor(n);
};

// Fixed grain, moving layers of haze and a single vanishing point for the light.
export function firmament() {
  const uniforms = {
    horizon: { value: new Color() },
    zenith: { value: new Color() },
    sun: { value: new Vector2() },
    clock: { value: 0 },
    radiance: { value: 0 },
  };
  const sky = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms,
      depthWrite: false,
      depthTest: false,
      vertexShader: `
      varying vec2 v;
      void main() {
        v = uv;
        gl_Position = vec4(position.xy, 1., 1.);
      }`,
      fragmentShader: `
      varying vec2 v;
      uniform vec3 horizon, zenith;
      uniform vec2 sun;
      uniform float clock, radiance;
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        q += dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec2 p=(v-.5)*vec2(14.222,8.);
        vec2 d=p-sun;
        float r=length(d);
        vec2 uv=vec2(p.x*.24+clock*.013, p.y*.85-.06*p.x);
        float cloud=noise(uv)*.52+noise(uv*2.15)*.26+noise(uv*4.7)*.14+noise(uv*9.5)*.08;
        float daylight=exp(-abs(p.y+2.+.55*cloud)*.56);
        float rays=noise(vec2(atan(d.y,d.x)*23.+clock*.095, .6*cloud));
        vec3 gold=vec3(1.,.63,.283);
        vec3 col=mix(zenith,horizon,daylight*(.48+cloud));
        col+=horizon*pow(cloud,3.)*.58;
        col+=gold*(.52+cloud+.43*rays)*radiance*exp(-r*.68);
        col+=gold*exp(-abs(d.y)*10.-abs(d.x)*.84)*.28*radiance;
        col*=1.-.47*dot(v-.5,v-.5);
        col+=(hash(gl_FragCoord.xy)-.5)*.026;
        gl_FragColor=vec4(col,1.);
      }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  return { sky, uniforms };
}

// Cut ridgelines at different depths. The gilded top edges follow the actual geometry.
export function hillside() {
  const hills = new Group();
  for (let layer = 0; layer < 6; layer++) {
    const edge: Vector3[] = [];
    const coords: number[] = [];
    const idx: number[] = [];
    const z = -10 + 2.58 * layer;
    for (let i = 0; i <= 240; i++) {
      const x = (i - 120) * 0.16;
      const y =
        -2.14 -
        0.18 * layer +
        0.55 * Math.sin(x * 0.62 + layer * 2.2) +
        0.2 * Math.cos(x * 1.47 - layer) +
        0.14 * Math.sin(2.1 * x + layer) +
        seed(i * 4 + layer) * 0.038 +
        Math.min(1, x * x * 0.012);
      edge.push(new Vector3(x, y, z));
      coords.push(x, y, z, x, -11, z);
      if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
    }
    const ridge = new BufferGeometry();
    ridge.setAttribute("position", new Float32BufferAttribute(coords, 3));
    ridge.setIndex(idx);
    hills.add(
      new Mesh(
        ridge,
        new MeshBasicMaterial({
          color: [0x523240, 0x402331, 0x301824, 0x1b101d, 0x120c14, 0x0a0810][layer],
        }),
      ),
    );
    hills.add(
      new Line(
        new BufferGeometry().setFromPoints(edge),
        new LineBasicMaterial({
          color: 0xffbe72,
          transparent: true,
          opacity: 0.21,
          depthWrite: false,
        }),
      ),
    );
  }
  return hills;
}

// Model the village in terraces. Shared masonry, roofs and openings take four draw calls.
export function bethlehem() {
  const group = new Group();
  const stone = new MeshStandardMaterial({ roughness: 0.9, flatShading: true });
  const glass = new MeshBasicMaterial({ color: 0xffda94 });
  const houses = new InstancedMesh(new BoxGeometry(), stone, 750);
  const domes = new InstancedMesh(
    new SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    stone,
    140,
  );
  const windows = new InstancedMesh(new BoxGeometry(), glass, 1300);
  const cypress = new InstancedMesh(new ConeGeometry(0.5, 1, 8), stone, 240);
  const parts = [houses, domes, windows, cypress];
  for (const m of parts) m.count = 0;
  const transform = new Object3D();
  function place(
    m: InstancedMesh,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color?: number,
  ) {
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    transform.updateMatrix();
    if (color) m.setColorAt(m.count, new Color(color));
    m.setMatrixAt(m.count++, transform.matrix);
  }
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 32; i++) {
      const k = 32 * row + i,
        x = (i - 15.5) * 0.65 + seed(k) * 0.39;
      const z = -6.7 + row * 1.4 + seed(k + 7) * 0.34;
      const y =
        -2.05 - row * 0.34 + 0.68 * Math.sin(x * 0.84 + row * 0.24) + 0.43 * seed(k + 1);
      const tower = k % 17 === 0;
      const w = tower ? 0.4 : 0.45 + seed(k + 5) * 0.43;
      const top = y + (tower ? 1.04 : 0);
      const color = [0xb77646, 0xc1946a, 0x9c664f, 0x7c4c41, 0xd9a779][k % 5];
      place(houses, x, top - 1.1, z, w, 2.2, w, color);
      place(houses, x, top, z, w + 0.04, 0.052, w + 0.04, 0xe0ad75);
      if (tower || seed(k + 2) < 0.25) {
        place(domes, x, top + 0.02, z, w * 0.9, w * 0.85, w * 0.9, 0xd79c59);
      }
      if (tower) place(houses, x, top + 0.28, z, 0.025, 0.44, 0.025, 0xfcc477);
      for (let n = 0; n < 3; n++) {
        if (seed(k * 17 + n) > 0.32) {
          place(windows, x + (n - 1) * w * 0.26, top - 0.18, z + w * 0.51, 0.056, 0.14, 0.028);
        }
        if (seed(k * 11 + n) < 0.44) {
          place(windows, x + w * 0.51, top - 0.18, z + (n - 1) * w * 0.28, 0.028, 0.13, 0.054);
        }
      }
      if (seed(k + 18) > 0.58) {
        place(
          cypress,
          x + w * 0.55,
          y - 0.31,
          z + w * 0.6,
          0.23,
          1.3 + seed(k + 22),
          0.24,
          0x12312b,
        );
      }
    }
  }
  group.add(...parts);
  return group;
}
