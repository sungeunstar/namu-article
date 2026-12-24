import { useEffect, useRef, type RefObject } from "react";
import {
  AmbientLight,
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  LineBasicMaterial,
  LineLoop,
  BufferGeometry,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Shape,
  Path,
  Vector3,
  WebGLRenderer,
} from "three";
import { createEmblems } from "./emblems";

// Stacked, open brass contours catch the light as the camera passes the cross.
export default function Cross({
  motion,
  opening = false,
}: {
  motion: RefObject<{ phase: number; turn: number; beat: number }>;
  opening?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current!;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "low-power",
      });
    } catch {
      return;
    }
    const scene = new Scene(),
      camera = new PerspectiveCamera(34, 1, 0.1, 80);
    const gold = new MeshStandardMaterial({
      color: new Color("#e0a65f"),
      metalness: 0.56,
      roughness: 0.37,
    });
    const rim = new LineBasicMaterial({
      color: 0xffdf9e,
      transparent: true,
      opacity: 0.42,
    });
    const contour = (offset: number) => {
      const w = 0.24 + offset,
        x = 1.55 + offset,
        t = 2.25 + offset,
        b = -2.48 - offset,
        y = 0.78;
      return [
        [-w, t],
        [w, t],
        [w, y + w],
        [x, y + w],
        [x, y - w],
        [w, y - w],
        [w, b],
        [-w, b],
        [-w, y - w],
        [-x, y - w],
        [-x, y + w],
        [-w, y + w],
      ];
    };
    const shape = new Shape();
    contour(0).forEach(([x, y], i) =>
      i ? shape.lineTo(x, y) : shape.moveTo(x, y),
    );
    shape.closePath();
    const aperture = new Path();
    contour(-0.064)
      .reverse()
      .forEach(([x, y], i) =>
        i ? aperture.lineTo(x, y) : aperture.moveTo(x, y),
      );
    aperture.closePath();
    shape.holes.push(aperture);
    const body = new ExtrudeGeometry(shape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.013,
      bevelSegments: 4,
    });
    const sculpture = new Group();
    const solid = new Mesh(body, gold);
    sculpture.add(solid);
    const path = new BufferGeometry().setFromPoints(
      contour(0.06).map(([x, y]) => new Vector3(x, y, 0)),
    );
    const layers = Array.from({ length: 17 }, (_, i) => {
      const line = new LineLoop(path, rim);
      line.position.z = 0.18 - i * 0.07;
      sculpture.add(line);
      return line;
    });
    scene.add(sculpture);
    const emblems = opening ? createEmblems() : null;
    if (emblems) scene.add(emblems.group);
    const key = new DirectionalLight(0xffedcc, 3.4),
      edge = new DirectionalLight(0xffb363, 4);
    edge.position.set(-5, 4, -2);
    scene.add(key, edge, new AmbientLight(0xffdbb2, 1.35));
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    function size() {
      const w = node.clientWidth,
        h = node.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    const observer = new ResizeObserver(() => {
      size();
      previous = -1;
    });
    observer.observe(node);
    size();
    node.appendChild(renderer.domElement);
    let frame = 0,
      previous = -1;
    function draw() {
      const v = motion.current;
      const showEmblems = emblems && v.beat >= 70.4 && v.beat < 120;
      const stamp = showEmblems ? v.beat : v.phase;
      if (previous !== stamp) {
        const t = showEmblems ? v.beat * 0.17 : v.phase;
        previous = stamp;
        sculpture.visible = !showEmblems;
        if (emblems) {
          emblems.group.visible = !!showEmblems;
          if (showEmblems) emblems.update(v.beat);
        }
        const angle = 0.38 * Math.sin(t * 1.3 + 0.75);
        camera.position.set(
          0.8 * Math.sin(t),
          0.2 * Math.cos(t),
          10.5 + 0.4 * Math.cos(2 * t),
        );
        camera.lookAt(0, 0, 0);
        sculpture.rotation.set(
          0.08 * Math.cos(t * 1.4),
          angle + v.turn,
          -0.07 * Math.sin(t * 1.6),
        );
        key.position.set(3 * Math.cos(t * 3), 2.5, 3);
        layers.forEach((l, i) => {
          l.rotation.z = -0.005 * i * (0.6 + Math.sin(1.8 * t));
          l.scale.setScalar(1 + i * (0.011 + 0.004 * Math.sin(2 * t)));
        });
        renderer.render(scene, camera);
      }
      frame = requestAnimationFrame(draw);
    }
    draw();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.remove();
      body.dispose();
      path.dispose();
      gold.dispose();
      rim.dispose();
      emblems?.dispose();
      renderer.dispose();
    };
  }, [motion, opening]);
  return <div className="sculpture" aria-hidden="true" ref={ref} />;
}
