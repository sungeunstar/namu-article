"use client";
import {
  useState,
  createContext,
  useContext,
  useCallback,
  useRef,
  useEffect,
  useLayoutEffect,
} from "react";
import dynamic from "next/dynamic";
import { gsap } from "gsap";
import { Maximize, Minimize } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { reactionEmoji } from "@/lib/model";
import { post, useLive } from "@/lib/live";
import { filmUnits, indexAt, scenes } from "@/lib/film";
import type { Screen, Pulse } from "@/lib/model";
import "@fontsource/bodoni-moda/latin-400.css";
import "@fontsource/bodoni-moda/latin-400-italic.css";
import "@fontsource/noto-serif-kr/korean-500.css";
import "@fontsource/noto-serif-kr/korean-700.css";
import "@fontsource/noto-serif-kr/latin-700.css";
import "./screen.css";
import { Sequence } from "./sequence";

const Cross = dynamic(() => import("./cross"), { ssr: false });
const ParticipationUrl = createContext("");
function Join({
  compact = false,
  corner = false,
}: {
  compact?: boolean;
  corner?: boolean;
}) {
  const url =
    useContext(ParticipationUrl) ||
    process.env.NEXT_PUBLIC_EVENT_URL ||
    window.location.origin + "/";
  return (
    <div className={corner ? "join corner" : compact ? "join mini" : "join"}>
      <QRCodeSVG
        title="참여용 QR 코드"
        bgColor="#fffdf6"
        fgColor="#082821"
        value={url}
        marginSize={4}
        size={320}
        level="M"
      />
      <p>QR로 참여하기</p>
    </div>
  );
}
function TextFit({ body }: { body: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const node = ref.current!;
    function fit() {
      node.style.fontSize = "";
      const px = parseFloat(getComputedStyle(node).fontSize);
      for (
        let i = 1;
        i <= 16 &&
        (node.scrollHeight > node.clientHeight + 1 ||
          node.scrollWidth > node.clientWidth + 1);
        i++
      ) {
        node.style.fontSize = px * (1 - i * 0.045) + "px";
      }
    }
    const observer = new ResizeObserver(fit);
    observer.observe(node);
    fit();
    return () => observer.disconnect();
  }, [body]);
  return (
    <p ref={ref} className={body.length <= 65 ? "short" : ""}>
      {body}
    </p>
  );
}
function SlideNotes({ data }: { data: Screen }) {
  const visible = 3;
  const [page, setPage] = useState(0);
  const newest = data.letters[0]?.id;
  const pages = Math.ceil(data.letters.length / visible);
  useEffect(() => {
    setPage(0);
    if (pages <= 1) return;
    const timer = setInterval(() => setPage((p) => (p + 1) % pages), 12500);
    return () => clearInterval(timer);
  }, [newest, pages]);
  if (!pages || !data.showing) return null;
  const offset = (page % pages) * visible;
  return (
    <aside
      className="slide-notes"
      aria-label="이 순서에 도착한 메시지"
      aria-live="polite"
    >
      {data.letters.slice(offset, offset + visible).map((m) => (
        <article key={m.id}>
          <div>
            <b>{m.category}</b>
            <span>{m.author}</span>
          </div>
          <TextFit body={m.body} />
        </article>
      ))}
    </aside>
  );
}

function Stepper({
  data,
  refresh,
}: {
  data: Screen & { local: boolean };
  refresh: () => Promise<void>;
}) {
  const [key, setKey] = useState("");
  const [issue, report] = useState("");
  const [busy, wait] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    const token = new URLSearchParams(location.hash.slice(1)).get("present");
    if (token) {
      sessionStorage.setItem("crossmas-present", token);
      history.replaceState(null, "", location.pathname + location.search);
    }
    setKey(sessionStorage.getItem("crossmas-present") || "");
  }, []);
  const enabled = data.local || !!key;
  const move = useCallback(
    async (delta: number) => {
      if (
        !enabled ||
        lock.current ||
        data.pos + delta < 0 ||
        data.pos + delta >= data.total
      )
        return;
      lock.current = true;
      wait(true);
      report("");
      try {
        await post({ op: "step", revision: data.revision, delta, key });
      } catch (e) {
        report((e as Error).message);
      } finally {
        await refresh();
        lock.current = false;
        wait(false);
      }
    },
    [enabled, data.pos, data.total, data.revision, key, refresh],
  );
  useEffect(() => {
    if (!enabled) return;
    function press(e: KeyboardEvent) {
      if (e.altKey || e.metaKey || e.ctrlKey || e.repeat) return;
      if (
        e.code === "Space" &&
        (e.target as HTMLElement)?.closest("button,input,a")
      )
        return;
      const delta = ["ArrowRight", "PageDown", "Space"].includes(e.code)
        ? 1
        : ["ArrowLeft", "PageUp"].includes(e.code)
          ? -1
          : 0;
      if (delta) {
        e.preventDefault();
        void move(delta);
      }
    }
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [enabled, move]);
  if (!enabled) return null;
  return (
    <>
      <button disabled={busy || !data.pos} onClick={() => move(-1)}>
        이전 순서
      </button>
      <span className="position">
        {data.pos + 1} / {data.total}
      </span>
      <button
        disabled={busy || data.pos >= data.total - 1}
        onClick={() => move(1)}
      >
        다음 순서
      </button>
      {issue && <span role="alert">{issue}</span>}
    </>
  );
}

function Wall({ data }: { data: Screen }) {
  const { letters, featured } = data;
  const [offset, shift] = useState(0);
  useEffect(() => {
    if (letters.length <= 3) return;
    const timer = setInterval(
      () => shift((n) => (n + 3) % letters.length),
      12000,
    );
    return () => clearInterval(timer);
  }, [letters.length, letters[0]?.id]);
  const first = offset % Math.max(1, letters.length);
  const group = letters
    .slice(first)
    .concat(letters.slice(0, first))
    .slice(0, 3);
  const big = featured || group.length === 1;
  return (
    <>
      <div className="walltop">
        <div className="wordmark">
          NAMU <b>CROSSMAS</b>
        </div>
        <h2>{data.showing ? "우리의 한마디" : "Merry Christmas!"}</h2>
      </div>
      {!group.length ? (
        <div className="invitation">
          {data.accepting
            ? "따뜻한 마음을 보내 주세요"
            : "함께해 주셔서 감사합니다"}
          {data.accepting && <Join />}
        </div>
      ) : (
        <div
          className={
            "cards " + (big ? "solo" : letters.length > 3 ? "cycling" : "")
          }
          key={[
            letters.length,
            letters[0]?.id,
            ...group.map((m) => m.id),
          ].join()}
        >
          {group.map((m) => (
            <article
              key={m.id}
              style={{
                fontSize:
                  (big
                    ? m.body.length > 120
                      ? 2.65
                      : m.body.length > 52
                        ? 3.5
                        : 4.6
                    : m.body.length > 125
                      ? 1.63
                      : m.body.length > 70
                        ? 2.05
                        : 2.65) + "cqw",
              }}
            >
              <span>{m.category}</span>
              <TextFit body={m.body} />
              <footer>{m.author}</footer>
            </article>
          ))}
        </div>
      )}
      {group.length > 0 && data.accepting && <Join compact />}
    </>
  );
}

function Burst({ pulse }: { pulse: Pulse }) {
  if (!pulse.symbol) return null;
  const emoji = reactionEmoji[pulse.symbol];
  return (
    <div className="burst" role="img" aria-label={pulse.symbol}>
      {[0, 1, 2].map((i) => (
        <span
          className="emoji"
          key={i}
          style={{ animationDelay: i * 0.2 + "s" }}
        >
          {emoji}
        </span>
      ))}
    </div>
  );
}

type Slide = Omit<(typeof scenes)[number], "ghost"> & { ghost: string };
const title = {
  line: "NAMU",
  accent: "CROSSMAS",
  tone: "ink",
  ghost: "",
  label: "2026 나무십자가교회 성탄축제",
};
type Projection = Screen | { mode: "opening" };
function resolve(data: Projection, index: number): Slide {
  switch (data.mode) {
    case "performance":
      return {
        label: data.cue?.kind || "공연 소개",
        line: data.cue?.name || "잠시 후 공연이 시작됩니다",
        accent: data.cue?.song || "",
        ghost: "Live",
        tone: "ivory",
      };
    case "gift":
      return {
        label: "마니또 선물 증정식",
        line: data.cue?.name || "마니또 선물 증정식",
        accent: data.reveal,
        ghost: "Gift",
        tone: "red",
      };
    case "secret":
      return {
        label: "특별무대",
        line: "Surprise!",
        accent: data.reveal || "비밀 특별무대",
        ghost: "",
        tone: "ink",
      };
    case "closing":
      return {
        label: "2026 나무십자가교회 성탄축제",
        line: "Merry Christmas!",
        accent: "함께해 주셔서 감사합니다.",
        ghost: "",
        tone: "red",
      };
    case "messages":
      return { ...title, tone: "ink" };
    default:
      return index < 0 ? title : scenes[index];
  }
}

function SpecialArt({ gift }: { gift: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className="special-art"
      viewBox="-150 -150 300 300"
      stroke="currentColor"
      fill="none"
    >
      {gift ? (
        <g strokeLinejoin="round">
          <g className="ribbon" strokeWidth="2">
            <path d="M-2 -36 C-30 -109 -108 -129 -94 -77 C-85 -49 -40 -43 -2 -36 M2 -36 C30 -109 108 -129 94 -77 C85 -49 40 -43 2 -36" />
            <path
              d="M-2 -36 C-61 -83 -108 -82 -76 -58 M2 -36 C61 -83 108 -82 76 -58 M-13 -40 Q0 -70 13 -40"
              strokeWidth="1.1"
            />
          </g>
          <path
            d="M-93 -36H93V-5H-93Z M-84 -5V101H84V-5 M-13 -36V101 M13 -36V101"
            strokeWidth="2"
          />
          <path
            d="M-76 4V93H-21V4Z M76 4V93H21V4Z M-7 -36V101 M7 -36V101"
            opacity=".62"
          />
          {[-1, 1].map((k) => (
            <path
              key={k}
              transform={"translate(" + k * 49 + " 46)"}
              d="M0 -24 Q1 -2 16 0 Q1 2 0 24 Q-1 2 -16 0 Q-1 -2 0 -24"
              fill="currentColor"
            />
          ))}
        </g>
      ) : (
        <>
          <g className="rays">
            {Array.from({ length: 48 }, (_, i) => (
              <path
                key={i}
                d={"M0 -90V-" + (i % 6 === 0 ? 139 : i % 2 ? 103 : 119)}
                transform={"rotate(" + i * 7.5 + ")"}
                opacity={i % 2 ? 0.45 : 1}
              />
            ))}
          </g>
          <circle r="80" strokeWidth=".75" />
          <circle r="74" strokeWidth=".5" opacity=".5" />
          <text
            textAnchor="middle"
            x="-5"
            y="43"
            fontSize="122"
            stroke="none"
            fill="currentColor"
            fontStyle="italic"
            fontFamily="Bodoni Moda, serif"
          >
            ?
          </text>
        </>
      )}
    </svg>
  );
}

function Show({ data, film }: { data: Projection; film: boolean }) {
  const [index, select] = useState(film ? 0 : -1);
  const scene = useRef<HTMLElement>(null);
  const motion = useRef({ phase: 0, turn: 0 });
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const score = useRef<gsap.core.Timeline | null>(null);
  const opening = data.mode === "opening";
  const slide = resolve(data, index);
  const isTitle = opening && (index === -1 || index === scenes.length - 1);
  const full = opening && index >= 0;
  const key = [data.mode, index, slide.line, slide.accent, slide.label].join(
    "|",
  );
  const reduce = useRef(false);
  const previewStart = useRef(0);
  const previewLength = useRef(90);
  const previewOffset = useRef(0);
  const [still, setStill] = useState(false);
  useLayoutEffect(() => {
    const media = matchMedia("(prefers-reduced-motion:reduce)");
    const change = () => setStill(media.matches);
    change();
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useLayoutEffect(() => {
    const node = scene.current!;
    reduce.current = matchMedia("(prefers-reduced-motion:reduce)").matches;
    if (reduce.current || full) return;
    const q = gsap.utils.selector(node);
    const tl = gsap.timeline({
      paused: true,
      defaults: { ease: "power3.out" },
    });
    timeline.current = tl;
    const animate = (target: string, from: gsap.TweenVars, at: number) => {
      if (q(target).length) tl.from(q(target), from, at);
    };
    animate(
      ".wash",
      {
        scaleX: 0,
        duration: 0.74,
        transformOrigin: index % 2 === 0 ? "left" : "right",
      },
      0,
    );
    animate(
      ".vertical",
      { scaleY: 0, transformOrigin: "top", duration: 1.2 },
      0.05,
    );
    animate(
      ".horizontal",
      { scaleX: 0, transformOrigin: "left", duration: 1.05 },
      0.14,
    );
    animate(
      ".special-art",
      { opacity: 0, scale: 0.86, transformOrigin: "center" },
      0.14,
    );
    animate(".ghost", { xPercent: -26, opacity: 0, duration: 1.8 }, 0.16);
    animate(".caption", { opacity: 0, y: 12, duration: 0.7 }, 0.2);
    animate(
      "h1.slice>span",
      { yPercent: 116, rotation: 1.2, duration: 1.05 },
      0.26,
    );
    animate("h2.slice>span", { yPercent: 116, duration: 1.12 }, 0.44);

    tl.time(0);
    return () => {
      tl.revert();
      timeline.current = null;
    };
  }, [key, full, index, still]);
  useLayoutEffect(() => {
    const root = scene.current!;
    let raf = 0;
    let lastProgress = -1;
    const entered = performance.now();
    if (film && !previewStart.current) {
      const params = new URLSearchParams(location.search);
      const length =
        params.get("preview") === "1" && params.get("duration") !== "120"
          ? 90
          : 120;
      previewStart.current = performance.now();
      previewLength.current = length;
      previewOffset.current =
        params.get("ending") === "1" ? (length * 56) / filmUnits : 0;
    }
    function tick(now: number) {
      const duration = previewLength.current;
      const elapsed =
        previewOffset.current +
        ((Math.max(0, now - previewStart.current) / 1000) %
          (duration - previewOffset.current));
      const n = film ? indexAt(elapsed, duration) : -1;
      if (n !== index) {
        select(n);
        return;
      }
      const phase = full
        ? Math.min(1, (elapsed * filmUnits) / duration / 10 - index)
        : 0;
      motion.current.phase = reduce.current ? 0.5 : now * 0.00019;
      if (full && !reduce.current) {
        const beat = (elapsed / duration) * filmUnits;
        const t = Math.min(1, Math.max(0, (beat - 57.6) / 4.18));
        motion.current.turn = t * t * (3 - 2 * t) * Math.PI;
        motion.current.phase = Math.min(71, Math.max(48, beat)) * 0.23;
      } else motion.current.turn = 0;
      if (full) {
        const progress = elapsed / duration;
        if (lastProgress !== progress) {
          score.current?.time(progress * filmUnits);
          root.style.setProperty("--film", String(progress));
          root.style.setProperty(
            "--drift",
            reduce.current ? "0%" : phase * 6 - 3 + "%",
          );
          lastProgress = progress;
        }
      }
      if (!full) timeline.current?.time(Math.min(2, (now - entered) / 1000));
      raf = requestAnimationFrame(tick);
    }
    tick(performance.now());
    return () => cancelAnimationFrame(raf);
  }, [opening, index, full, film, key, still]);
  if (full && !still)
    return (
      <section ref={scene} data-scene={index} className="stage rolling">
        <Sequence index={index} score={score}>
          <Cross motion={motion} />
        </Sequence>
      </section>
    );
  const sculpt =
    data.mode === "closing" ||
    (opening && (!slide.ghost || [3, 5, 6].includes(index)));
  const number = full
    ? String(index + 1).padStart(2, "0")
    : !opening
      ? String(data.pos + 1).padStart(2, "0")
      : null;
  const long = Math.max(
    ...slide.line.split("\n").map((line) => line.length),
    slide.accent.length,
  );
  return (
    <section
      ref={scene}
      data-scene={index}
      className={[
        "stage",
        data.mode,
        slide.tone,
        isTitle ? "title" : "",
        full ? "rolling" : "",
      ].join(" ")}
    >
      <div key={key} className="edition">
        <div className="wash" />
        <header className="mast">
          <strong>
            NAMU CROSSMAS <em>2026</em>
          </strong>
          <span>FROM THE MANGER TO THE CROSS</span>
          <span>나무십자가교회 성탄축제</span>
        </header>
        {data.mode === "messages" ? (
          <Wall data={data} />
        ) : (
          <>
            <div className="vertical" />
            <div className="horizontal" />
            {data.mode === "gift" || data.mode === "secret" ? (
              <SpecialArt gift={data.mode === "gift"} />
            ) : (
              !sculpt && (
                <div className="ghost" aria-hidden="true">
                  {slide.ghost}
                </div>
              )
            )}
            <div className="caption">
              {number && number + " — "}
              {slide.label}
            </div>
            <div
              className="copy"
              style={
                !isTitle && long > 13
                  ? {
                      fontSize:
                        (long > 40 ? 2.75 : long > 24 ? 3.55 : 4.1) + "cqw",
                    }
                  : undefined
              }
            >
              <h1 className="slice">
                <span>{slide.line}</span>
              </h1>
              {slide.accent && (
                <h2 className="slice">
                  <span>{slide.accent}</span>
                </h2>
              )}
            </div>
            <footer className="folio">
              <div className="signature">
                <i>N</i>amu Crossmas
              </div>
              <span>
                {opening && index < 0
                  ? "Merry Christmas!"
                  : data.mode === "closing"
                    ? "NAMU CROSSMAS 2026"
                    : "구유에서 십자가까지"}
              </span>
            </footer>
            {full && <div className="meter" />}
          </>
        )}
      </div>
      {data.mode !== "messages" && sculpt && <Cross motion={motion} />}
      {data.mode !== "messages" && !opening && <Join corner />}
      {data.mode === "performance" && (
        <SlideNotes data={data} key={data.slideId} />
      )}
    </section>
  );
}
export function LiveScreen() {
  const live = useLive("screen");
  return <Projector live={live} />;
}

export function ChristmasFilm() {
  return <Projector />;
}

function Projector({ live }: { live?: ReturnType<typeof useLive<"screen">> }) {
  const { value, error, pulse } = live ?? {};
  const [mounted, setMounted] = useState(false);
  const [full, toggle] = useState(false),
    [hint, setHint] = useState("");
  const [tools, show] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  function wake() {
    show(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => show(false), 3000);
  }
  useEffect(() => {
    setMounted(true);
    const sync = () => toggle(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    wake();
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      clearTimeout(timer.current);
    };
  }, []);
  async function expand() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
      setHint("");
    } catch {
      setHint("브라우저의 전체화면 메뉴를 이용해 주세요.");
    }
  }
  return (
    <main
      className={"projector " + (tools ? "" : "quiet")}
      onPointerMove={wake}
      onPointerDown={wake}
      onKeyDown={wake}
    >
      <div className="canvasbox">
        {!live && mounted ? (
          <Show data={{ mode: "opening" }} film />
        ) : value ? (
          <ParticipationUrl.Provider value={value.phoneUrl || ""}>
            <Show
              key={value.slideId + value.mode}
              data={value}
              film={value.pos === 0 && value.mode === "opening"}
            />
          </ParticipationUrl.Provider>
        ) : (
          <p>{error || "NAMU CROSSMAS"}</p>
        )}
        {live &&
          value?.reactions &&
          (value.mode === "performance" || value.mode === "messages") &&
          pulse && <Burst key={pulse.stamp} pulse={pulse} />}
      </div>
      <div className="screen-tools" onFocus={wake}>
        {live && value && <Stepper data={value} refresh={live.refresh} />}
        <button onClick={expand}>
          {full ? <Minimize size={16} /> : <Maximize size={16} />}
          {full ? "전체화면 종료" : "전체화면"} {hint}
        </button>
      </div>
      {value && error && <small className="signal">연결 복구 중</small>}
    </main>
  );
}
