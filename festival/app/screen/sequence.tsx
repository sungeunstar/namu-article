import { useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { gsap } from "gsap";
import { fadeOutAt, scenes } from "@/lib/film";
import "./sequence.css";

const titleIndex = scenes.length - 1;

function Words({ text }: { text: string }) {
  return text.split(" ").map((word, i) => (
    <span key={i} className="word">
      {word}{" "}
    </span>
  ));
}
function Star() {
  return (
    <svg className="bethlehem" aria-hidden="true" viewBox="-100 -100 200 200">
      <path
        d="M0-100 Q3-6 66 0 Q3 6 0 100 Q-3 6-66 0 Q-3-6 0-100"
        fill="currentColor"
      />
      <path
        d="M-38-38 38 38 M-38 38 38-38 M-96 0H96"
        fill="none"
        stroke="currentColor"
        strokeWidth=".75"
      />
      <circle r="32" stroke="currentColor" fill="none" strokeWidth=".55" />
    </svg>
  );
}
export function Sequence({
  index,
  score,
  children,
}: {
  index: number;
  score: RefObject<gsap.core.Timeline | null>;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const context = gsap.context(() => {
      const tl = gsap.timeline({
        paused: true,
        defaults: { ease: "power3.inOut" },
      });
      score.current = tl;
      const q = gsap.utils.selector(el);
      const chapter = (i: number, sel = "") =>
        q('[data-chapter="' + i + '"] ' + sel);
      const enter = (
        i: number,
        sel: string,
        props: gsap.TweenVars,
        at: number,
        duration: number,
      ) => {
        tl.from(
          chapter(i, sel),
          { ease: "power3.out", duration, ...props, immediateRender: true },
          at,
        );
      };
      const tween = (
        selector: string,
        props: gsap.TweenVars,
        at: number,
        duration: number,
      ) => {
        tl.to(q(selector), { duration, ...props }, at);
      };
      const leave = (
        i: number,
        sel: string,
        props: gsap.TweenVars,
        at: number,
        duration: number,
      ) => {
        tl.to(chapter(i, sel), { duration, ...props }, at);
      };
      // All chapters share a single clock. A paused frame or a seek is a pure timeline sample.
      for (let i = 0; i < scenes.length; i++) {
        if (i !== 1 && i !== 4 && i !== 7 && i !== 8 && i > 0)
          enter(
            i,
            ".paper-stock",
            { opacity: 0, ease: "power1.inOut" },
            i * 10 - 0.7,
            1.4,
          );
        enter(i, ".caption", { opacity: 0, xPercent: -3 }, i * 10 + 0.12, 0.76);
        if (i < scenes.length - 1)
          leave(i, ".caption", { opacity: 0 }, i * 10 + 8.1, 0.65);
      }
      // The question starts in the center, then makes space for its translation.
      enter(0, ".ghost", { opacity: 0, scale: 1.38 }, 1.65, 2.25);
      enter(0, "h1", { opacity: 0, letterSpacing: ".1em" }, 0, 1.3);
      enter(0, "h2", { clipPath: "inset(0% 0% 0% 100%)" }, 0.65, 1.6);
      enter(
        0,
        ".lyric",
        { xPercent: -26, scale: 1.23, ease: "power4.inOut" },
        1.6,
        2.2,
      );
      leave(0, ".ghost", { xPercent: -24, opacity: 0 }, 7.85, 1.6);
      leave(0, "h1", { yPercent: -45, opacity: 0 }, 8.1, 0.9);
      leave(0, "h2", { scale: 1.22, transformOrigin: "100% 77%" }, 8, 1.7);
      // Expand the dot under the question mark. The new page is already set beneath the aperture.
      enter(
        1,
        "",
        { clipPath: "circle(0% at 94.5% 63%)", ease: "power3.inOut" },
        8.88,
        2.05,
      );
      enter(1, ".ghost", { xPercent: -34 }, 9.25, 2.8);
      enter(1, ".word", { xPercent: 26, opacity: 0, stagger: 0.22 }, 9.96, 1);
      enter(1, "h2", { clipPath: "inset(0 0 0 100%)" }, 11.1, 1.15);
      // The full stop becomes the star. Carry it along the baseline between pages.
      tl.to(q(".bethlehem"), { opacity: 1, duration: 0.1 }, 17);
      tween(".bethlehem", { scale: 0.23, rotation: 45 }, 17.1, 0.86);
      tween(
        ".bethlehem",
        { left: "36.6%", top: "48%", scale: 1, rotation: 180 },
        17.95,
        2.22,
      );
      leave(1, "h2", { clipPath: "inset(0 100% 0 0)" }, 17.95, 1.88);
      leave(1, "h1", { opacity: 0, xPercent: -10 }, 18, 0.88);
      leave(1, ".ghost", { opacity: 0, letterSpacing: ".025em" }, 18.3, 1.3);
      enter(2, ".ghost", { opacity: 0, scale: 0.72 }, 20.15, 1.8);
      enter(2, "h1", { clipPath: "inset(50% 0 50% 0)" }, 20.1, 1.27);
      enter(
        2,
        "h2",
        { opacity: 0, scale: 0.94, transformOrigin: "right center" },
        21.2,
        1.6,
      );
      tween(
        ".bethlehem",
        { left: "18.3%", top: "33%", scale: 0.65, rotation: 360 },
        24.4,
        4.85,
      );
      leave(2, ".ghost", { opacity: 0, yPercent: 36 }, 25.4, 2.65);
      // Two folded leaves meet under the star, then open into a manger.
      leave(
        2,
        ".lyric",
        { rotationX: 85, opacity: 0, transformOrigin: "50% 100%" },
        28,
        1.64,
      );
      tween(".fold-a", { rotation: 25, scaleX: 1 }, 27.15, 2.4);
      tween(".fold-b", { rotation: -25, scaleX: 1 }, 27.38, 2.4);
      enter(3, "h1", { opacity: 0, xPercent: -18 }, 29.93, 1.65);
      enter(
        3,
        "h2",
        { rotationX: -85, opacity: 0, transformOrigin: "50% 0%" },
        30.56,
        2.1,
      );
      tween(".cradle", { opacity: 1, scaleX: 1 }, 28.5, 1.45);
      tween(".cradle", { opacity: 0, scaleY: 0.04 }, 36.6, 1.24);
      tween(".fold-a", { rotation: 0, yPercent: 500 }, 36.7, 2);
      tween(".fold-b", { rotation: 0, yPercent: 500 }, 36.7, 2);
      tween(".bethlehem", { top: "81%", scale: 0, rotation: 450 }, 37, 2);
      tween(".fold-a", { scaleX: 0 }, 38.6, 0.8);
      tween(".fold-b", { scaleX: 0 }, 38.6, 0.8);
      // Use the horizontal rule as the hinge of the next spread.
      enter(
        4,
        "",
        { clipPath: "inset(81% 0% 19% 0%)", ease: "power4.inOut" },
        38.94,
        2.2,
      );
      enter(4, ".ghost", { scale: 1.8, rotation: -12 }, 39, 3.1);
      enter(4, "h1", { opacity: 0, yPercent: -50 }, 40.5, 1.35);
      enter(4, "h2", { opacity: 0, yPercent: 50 }, 40.5, 1.35);
      // Contract the actual grid rules into the strokes of a cross.
      leave(4, ".ghost", { opacity: 0, scale: 0.8 }, 46.75, 1.42);
      leave(4, ".lyric", { opacity: 0, scale: 0.92 }, 48, 1.2);
      tween(
        ".axis-x",
        { top: "39.8%", left: "8.15%", width: "20.3%", height: "4px" },
        47,
        2.56,
      );
      tween(
        ".axis-y",
        { left: "18.3%", top: "23.7%", height: "50%", width: "4px" },
        47.25,
        2.42,
      );
      tween(".axis", { backgroundColor: "#ffcf82", opacity: 1 }, 49.4, 0.62);
      tween(".dimensional", { opacity: 1, scale: 1 }, 49.5, 1.66);
      tween(".axis", { opacity: 0 }, 49.98, 0.98);
      enter(5, "h1", { opacity: 0 }, 50.43, 1.25);
      enter(5, "h2", { letterSpacing: ".22em", opacity: 0 }, 51.3, 2.04);
      // Keep the same sculpture in view while the text changes sides.
      leave(5, ".lyric", { xPercent: 82, opacity: 0 }, 57.46, 1.95);
      tween(".dimensional", { xPercent: 173, scale: 1.1 }, 57.6, 4.18);
      enter(6, "h1", { xPercent: -38, opacity: 0 }, 60.18, 1.84);
      enter(6, "h2", { xPercent: -28, opacity: 0 }, 60.62, 1.85);
      // Push through the gold outline into the next chapter.
      tween(
        ".dimensional",
        { scale: 8, opacity: 0, transformOrigin: "50% 35%", ease: "power3.in" },
        67.9,
        2.45,
      );
      leave(
        6,
        ".lyric",
        { scale: 1.28, opacity: 0, transformOrigin: "left" },
        68.1,
        1.55,
      );
      enter(
        7,
        "",
        {
          clipPath: "polygon(0% 0%,0% 0%,0% 100%,0% 100%)",
          ease: "power3.inOut",
        },
        69,
        1.95,
      );
      // Reuse the cross canvas in the left panel for the five brass emblems.
      tl.set(q(".dimensional"), {
        xPercent: 0, scale: 0.9, transformOrigin: "50% 50%",
      }, 70.4);
      tween(".dimensional", { opacity: 1, scale: 1 }, 70.45, 1.4);
      enter(7, "h1", { xPercent: 32, opacity: 0 }, 70, 1.46);
      enter(7, "h2", { yPercent: 38, opacity: 0 }, 71.65, 1.6);
      tl.set(
        q(".axis-x"),
        { top: "81%", left: "0%", width: "100%", height: "1px" },
        70,
      );
      tl.set(
        q(".axis-y"),
        { left: "36.6%", top: "14.6%", height: "85.4%", width: "1px" },
        70,
      );
      tween(".axis", { opacity: 0.5 }, 70.55, 1.1);
      leave(7, ".lyric", { opacity: 0, xPercent: 8 }, 78.2, 1.35);
      enter(
        8,
        "",
        { clipPath: "inset(47% 81.7% 53% 18.3%)", ease: "power3.inOut" },
        78.72,
        2.27,
      );
      enter(8, "h1", { opacity: 0, yPercent: -26 }, 80.45, 1.3);
      enter(8, "h2", { opacity: 0, yPercent: 26 }, 81.65, 1.5);
      leave(8, ".lyric", { opacity: 0 }, 88.3, 1.2);
      for (let i = 9; i < titleIndex; i++) {
        const at = i * 10;
        enter(i, "h1", { opacity: 0, yPercent: 20 }, at + 0.12, 1.35);
        enter(i, "h2", { clipPath: "inset(0 0 0 100%)" }, at + 1.18, 1.62);
        leave(i, ".lyric", { opacity: 0, yPercent: -9 }, at + 8.2, 1.32);
      }
      const titleAt = titleIndex * 10;
      tween(".dimensional", { scale: 0.48, opacity: 0 }, titleAt - 1.8, 1.75);
      enter(titleIndex, ".ghost", { opacity: 0, xPercent: -20 }, titleAt, 2);
      enter(titleIndex, "h1", { xPercent: 32, opacity: 0 }, titleAt, 1.46);
      enter(
        titleIndex,
        ".letter",
        { opacity: 0, rotationY: -92, scale: 1.7, stagger: 0.108 },
        titleAt + 0.4,
        1.45,
      );
      // Hold the title, then fade the whole screen to black.
      tween(".sequence-end", { opacity: 1, ease: "power1.inOut" }, fadeOutAt, 4);
      for (const [at, color, grid] of [
        [9.94, "#780016", "#780016"],
        [19.26, "#f8c772", "#ffcf82"],
        [39.9, "#780016", "#780016"],
        [49.47, "#f8c772", "#ffcf82"],
      ] as const) {
        tween(".mast,.folio", { color }, at, 0.56);
        if (at !== 49.47) tween(".axis", { backgroundColor: grid }, at, 0.52);
      }
      tl.time(0);
    }, el);
    return () => {
      context.revert();
      score.current = null;
    };
  }, [score]);
  return (
    <div className="sequence" ref={ref}>
      {scenes.map((s, i) => (
        <div
          className={"plate " + s.tone + (i === titleIndex ? " title" : "")}
          style={{
            visibility: Math.abs(index - i) <= 1 ? "visible" : "hidden",
          }}
          key={i}
          aria-hidden={i !== index}
          data-chapter={i}
        >
          <div className="paper-stock" />
          {[0, 1, 2, 4, titleIndex].includes(i) && (
            <div className="ghost" aria-hidden="true">
              {s.ghost}
            </div>
          )}
          <div className="caption">
            {String(i + 1).padStart(2, "0")} — {s.label}
          </div>
          <div className={"lyric" + (index === i ? " copy" : "")}>
            <h1>{i === 1 ? <Words text={s.line} /> : s.line}</h1>
            <h2>
              {i === titleIndex
                ? Array.from(s.accent, (letter, n) => (
                    <span key={n} className="letter">
                      {letter}
                    </span>
                  ))
                : s.accent}
            </h2>
          </div>
        </div>
      ))}
      <div className="axis axis-x" />
      <div className="axis axis-y" />
      <div className="dimensional">{children}</div>
      <div className="fold fold-a" />
      <div className="fold fold-b" />
      <svg
        className="cradle"
        aria-hidden="true"
        viewBox="0 0 200 100"
        stroke="currentColor"
        fill="none"
      >
        <path d="M10 26H190L144 60H56Z" fill="#180808" strokeWidth="1.5" />
        <path d="M20 32H180M31 39H169M42 46H158M53 53H147" opacity=".55" />
        <path d="M28 26L18 14 41 26 34 15 47 26M172 26L182 14 159 26 166 15 153 26" />
        <path d="M71 26Q100 0 129 26Z" fill="#ffcf82" />
      </svg>
      <Star />
      <header className="mast">
        <strong>
          NAMU CROSSMAS <em>2026</em>
        </strong>
        <span>FROM THE MANGER TO THE CROSS</span>
        <span>나무십자가교회 성탄축제</span>
      </header>
      <footer className="folio">
        <div className="signature">
          <i>N</i>amu Crossmas
        </div>
        <span>구유에서 십자가까지</span>
      </footer>
      <div className="sequence-end" aria-hidden="true" />
      <div className="meter" />
    </div>
  );
}
