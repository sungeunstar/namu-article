"use client";
import { useState, useRef } from "react";
import {
  Heart,
  Gift,
  Sparkles,
  Mic,
  Send,
  Check,
  MailCheck,
} from "lucide-react";
import { categories, reactionEmoji, symbols } from "@/lib/model";
import { post, useLive } from "@/lib/live";
import { Night } from "./winter";

function getDevice() {
  const key = "namu26-device";
  const saved = localStorage.getItem(key);
  if (saved) return saved;
  const id = "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const byte = crypto.getRandomValues(new Uint8Array(1))[0];
    return (c === "x" ? byte % 16 : (byte % 4) + 8).toString(16);
  });
  localStorage.setItem(key, id);
  return id;
}
const standby = {
  opening: [
    "성탄축제에 오신 걸 환영해요",
    "공연이 시작되면 이곳에서 응원을 보낼 수 있어요.",
  ],
  gift: ["마니또 선물 증정식", "다음 무대가 시작되면 응원창이 다시 열려요."],
  secret: ["비밀 특별무대", "다 함께 특별한 순간을 즐겨 주세요."],
  closing: ["메리 크리스마스!", "함께해 주셔서 감사합니다."],
};
const types = [Heart, Gift, Sparkles, Mic];
export default function GuestPage() {
  const { value, error } = useLive("guest");
  const [author, setAuthor] = useState(""),
    [anon, setAnon] = useState(false);
  const [category, select] = useState<(typeof categories)[number]>("응원");
  const [body, write] = useState(""),
    [busy, setBusy] = useState(false),
    [sent, setSent] = useState("");
  const waiting =
    value && value.mode !== "performance" && value.mode !== "messages"
      ? standby[value.mode]
      : null;
  const [notice, say] = useState(""),
    [reaction, react] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !value?.accepting || waiting) return;
    setBusy(true);
    say("");
    try {
      await post({
        op: "send",
        slideId: value.slideId,
        category,
        body,
        author: anon ? "익명" : author,
        device: getDevice(),
      });
      write("");
      setSent(value.slideId);
    } catch (e) {
      say((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function respond(symbol: (typeof symbols)[number]) {
    try {
      await post({
        op: "react",
        slideId: value?.slideId,
        symbol,
        device: getDevice(),
      });
      react(reactionEmoji[symbol] + " 보냈어요!");
    } catch (e) {
      react((e as Error).message);
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => react(""), 2100);
  }
  return (
    <main className="guest scene">
      <Night />
      <div className="letterbox">
        <header>
          <div className="wordmark">
            NAMU <b>CROSSMAS</b>
          </div>
          <h1>2026 나무십자가교회 성탄축제</h1>
        </header>
        <div className="paper">
          {!value || waiting ? (
            <div className="thanks standby" role="status">
              <div className="script">Merry Christmas</div>
              <h2>{waiting?.[0] || "연결 중입니다"}</h2>
              <p>{error || waiting?.[1]}</p>
              {value && value.mode !== "closing" && (
                <small>이 화면을 그대로 열어 두세요.</small>
              )}
            </div>
          ) : sent === value.slideId ? (
            <div className="thanks">
              <MailCheck size={52} />
              <h2>마음을 전했어요</h2>
              <p>보낸 글이 지금 순서의 스크린에 올라가요.</p>
              <button className="primary" onClick={() => setSent("")}>
                한 번 더 쓰기
              </button>
            </div>
          ) : (
            <form onSubmit={send}>
              <h2>따뜻한 한마디</h2>
              <p>
                {value?.cue?.mode === "performance"
                  ? "지금 무대 · " +
                    value.cue.name +
                    (value.cue.song ? "  /  " + value.cue.song : "")
                  : "무대 위 주인공에게 마음을 전해 주세요."}
              </p>
              <div className="flex items-center gap-3 my-4">
                <input
                  aria-label="보내는 분"
                  placeholder={anon ? "익명으로 보냅니다" : "보내는 분 이름"}
                  required={!anon}
                  disabled={anon}
                  value={anon ? "" : author}
                  onChange={(e) => setAuthor(e.target.value)}
                  maxLength={20}
                />
                <label className="flex items-center gap-2 shrink-0">
                  <input
                    type="checkbox"
                    checked={anon}
                    onChange={(e) => setAnon(e.target.checked)}
                  />
                  익명
                </label>
              </div>
              <div role="group" aria-label="메시지 종류" className="types">
                {categories.map((c, i) => {
                  const Icon = types[i];
                  return (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={c === category}
                      onClick={() => select(c)}
                    >
                      <Icon size={19} />
                      {i === 3 ? "MC에게" : c}
                    </button>
                  );
                })}
              </div>
              <div className="writing">
                <textarea
                  aria-label="메시지"
                  maxLength={200}
                  required
                  value={body}
                  onChange={(e) =>
                    write(e.target.value.replace(/[\r\n\t]+/g, " "))
                  }
                  placeholder={
                    [
                      "응원의 말을 남겨 주세요.",
                      "고마웠던 순간을 들려주세요.",
                      "어떤 점이 가장 좋았나요?",
                      "MC에게 한마디 남겨 주세요.",
                    ][categories.indexOf(category)]
                  }
                />
                <span>{body.length} / 200</span>
              </div>
              <button className="primary" disabled={busy || !value?.accepting}>
                {busy ? <Check size={18} /> : <Send size={18} />}
                {busy
                  ? "보내는 중…"
                  : value && !value.accepting
                    ? "잠시 접수를 쉬고 있어요"
                    : "메시지 보내기"}
              </button>
              <small role="status" className={notice || error ? "issue" : ""}>
                {notice ||
                  error ||
                  "보내는 즉시 이름과 글이 행사 화면에 공개됩니다."}
              </small>
            </form>
          )}
        </div>
        {value && !waiting && (
          <section className="respond">
            <p aria-live="polite">
              {reaction ||
                (value && !value.reactions
                  ? "리액션을 잠시 쉬고 있어요"
                  : "실시간 리액션")}
            </p>
            <div className="flex justify-center gap-2">
              {symbols.map((symbol) => (
                <button
                  key={symbol}
                  aria-label={symbol}
                  disabled={!value.reactions}
                  onClick={() => respond(symbol)}
                >
                  <span className="emoji" aria-hidden="true">
                    {reactionEmoji[symbol]}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
