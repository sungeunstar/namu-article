import { useLayoutEffect, useRef, useState } from "react";
import { filmLength, finale, frameAt, scenes } from "@/lib/film";
import "./sequence.css";

const ease = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

export function Sequence() {
  const root = useRef<HTMLElement>(null);
  const [index, select] = useState(0);
  useLayoutEffect(() => {
    const el = root.current!;
    const params = new URLSearchParams(location.search);
    const offset = params.get("ending") === "1" ? scenes[5].start : 0;
    const speed =
      params.get("preview") === "1" && params.get("duration") !== "120" ? filmLength / 90 : 1;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const start = performance.now();
    let disposed = false,
      raf = 0,
      last = -1;
    let theatre: ReturnType<typeof import("./theatre").createTheatre> | undefined;
    const host = el.querySelector<HTMLDivElement>(".world")!;
    void import("./theatre")
      .then(({ createTheatre }) => {
        if (disposed) return;
        theatre = createTheatre(host);
        el.classList.add("lit");
      })
      .catch(() => {
        // The captions and timing remain available without WebGL.
        if (!disposed) el.classList.add("no-gl");
      });

    function tick(now: number) {
      const t = offset + (((Math.max(0, now - start) * speed) / 1000) % (filmLength - offset));
      const { index: i, phase, duration } = frameAt(t);
      if (i !== last) {
        select(i);
        last = i;
      }
      const still = reduced.matches;
      const age = still ? duration / 2 : phase * duration;
      const left = duration - age;
      const delay = i === 6 ? 0.44 : 0.05;
      const rise = ease((age - delay) / 0.98);
      const second = ease((age - delay - (i === finale ? 0.6 : 0.47)) / 1.08);
      const style = el.style;
      style.setProperty("--rise", String(rise));
      style.setProperty("--second", String(second));
      const fade = i === 5 ? ease((left - 0.48) / 0.66) : ease(left / 0.75);
      style.setProperty("--leave", String(i === finale ? 1 : fade));
      style.setProperty(
        "--light",
        String(still ? 1 : Math.min(ease(t / 1.2), ease((filmLength - t) / 3.6))),
      );
      theatre?.draw(i + age / duration, scenes[i].start + age);
      raf = requestAnimationFrame(tick);
    }
    tick(start);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      theatre?.dispose();
    };
  }, []);
  const s = scenes[index];
  const english = index === 0 || index === 5 || index === finale;
  return (
    <section className="stage rolling" ref={root} data-scene={index}>
      <div className="sequence">
        <div className="world" aria-hidden="true" />
        <div className={"plate " + s.side} data-chapter={index} key={index}>
          <div className="shade" aria-hidden="true" />
          <div className={"lyric" + (english ? " latin" : "")}>
            {index !== finale && (
              <div className="caption">
                {String(index + 1).padStart(2, "0")} — {s.label}
              </div>
            )}
            <h1>{s.line}</h1>
            <h2>
              {index === finale ? (
                <>
                  CROSSMAS <span>2026</span>
                </>
              ) : (
                s.accent
              )}
            </h2>
          </div>
        </div>
      </div>
    </section>
  );
}
