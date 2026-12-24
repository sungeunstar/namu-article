"use client";
import { useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
  Pencil,
  Trash2,
  ExternalLink,
  Plus,
} from "lucide-react";
import {
  categories,
  modes,
  type State,
  type Admin,
  type Cue,
  type Letter,
} from "@/lib/model";
import { post, useLive } from "@/lib/live";
import "./admin.css";
import { PhonePanel, Songs } from "./rehearsal";

const options = Object.entries(modes) as [Cue["mode"], string][];
const blank: Cue = { name: "", kind: "", song: "", mode: "performance" };
const tabs = { pending: "대기", approved: "승인", rejected: "반려" };
type Edit = { cue: Cue; index: number; revision: number };
export default function Control() {
  const { value: s, login, refresh, error, stream } = useLive("admin");
  const [busy, setBusy] = useState(false),
    [alert, warn] = useState("");
  const [edit, change] = useState<Edit | null>(null),
    [name, setName] = useState("");
  const [tab, filter] = useState<Letter["status"]>("pending"),
    [cat, category] = useState("전체");
  const lock = useRef(false);
  async function act(body: object) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    warn("");
    try {
      await post(body);
      return true;
    } catch (e) {
      warn((e as Error).message);
      return false;
    } finally {
      await refresh();
      lock.current = false;
      setBusy(false);
    }
  }
  if (!s)
    return (
      <main className="desk signin scene">
        <div>
          <div className="wordmark">
            NAMU <b>CROSSMAS</b>
          </div>
          {login ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void act({
                  op: "login",
                  password: new FormData(e.currentTarget).get("password"),
                });
              }}
            >
              <h1>진행자 로그인</h1>
              <input
                type="password"
                name="password"
                required
                aria-label="관리자 비밀번호"
                autoComplete="current-password"
                placeholder="관리자 비밀번호"
              />
              <button className="primary" disabled={busy}>
                로그인
              </button>
            </form>
          ) : (
            !error && "연결 중…"
          )}
          <p role="alert">{error || alert}</p>
        </div>
      </main>
    );
  const data: Admin = s;
  const { cues, pos, mode, revision, letters } = s;
  const current = cues[pos],
    next = cues[pos + 1];
  const pending = letters.filter((m) => m.status === "pending").length;
  const list = letters.filter(
    (m) => m.status === tab && (cat === "전체" || cat === m.category),
  );
  function update(patch: Partial<State>) {
    const { accepting, showing, reactions, featured, reveal } = data;
    return act({
      op: "control",
      revision,
      cues,
      pos,
      mode,
      accepting,
      showing,
      reactions,
      featured,
      reveal,
      ...patch,
    });
  }
  function switchTo(mode: Cue["mode"], index = pos) {
    setName("");
    return update({
      mode,
      pos: index,
      featured: null,
      reveal: "",
      ...(mode === "messages" ? { showing: true } : {}),
    });
  }
  function go(i: number) {
    return switchTo(cues[i].mode, i);
  }
  function move(i: number, j: number) {
    const copy = [...cues];
    copy.splice(j, 0, ...copy.splice(i, 1));
    void update({ cues: copy, pos: copy.indexOf(current) });
  }
  function remove(i: number) {
    if (i === pos || !confirm(cues[i].name + " 순서를 삭제할까요?")) return;
    void update({
      cues: cues.filter((_, j) => j !== i),
      pos: i < pos ? pos - 1 : pos,
    });
  }
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!edit) return;
    const copy = cues.slice();
    copy[edit.index] = edit.cue;
    const live = pos === edit.index && current.mode === mode;
    if (
      await update({
        cues: copy,
        revision: edit.revision,
        ...(live ? { mode: edit.cue.mode, reveal: "", featured: null } : {}),
      })
    )
      change(null);
  }
  function moderate(m: Letter, status: string) {
    if (status === "delete" && !confirm("이 메시지를 영구 삭제할까요?")) return;
    void act({ op: "moderate", id: m.id, from: m.status, status });
  }
  const picked = letters.find((m) => m.id === s.featured);
  const isBreak = mode !== current.mode || !!picked;
  return (
    <main className="desk">
      <header className="bar">
        <div className="wordmark">
          NAMU <b>CROSSMAS</b>
        </div>
        <span>
          {error
            ? "연결 확인 중"
            : s.local
              ? "로컬 운영"
              : stream
                ? "실시간 연결"
                : "주기적 동기화"}
        </span>
        <a href="/screen" target="_blank" rel="noopener">
          스크린 열기 <ExternalLink size={14} />
        </a>
        {s.directAdmin ? (
          <strong>로그인 없이 관리 중</strong>
        ) : (
          <button
            onClick={() => {
              change(null);
              setName("");
              void act({ op: "logout" });
            }}
          >
            로그아웃
          </button>
        )}
      </header>
      {(error || alert) && (
        <div role="alert" className="warning">
          {alert || error}
          <button
            onClick={() => {
              warn("");
              void refresh();
            }}
          >
            다시 확인
          </button>
        </div>
      )}
      <fieldset disabled={busy} className="console">
        <section className="board">
          {s.local && (
            <PhonePanel
              data={s}
              change={(enabled) => void act({ op: "phone", enabled })}
            />
          )}
          <div className="now">
            <div>
              <small>현재 송출 · {modes[mode]}</small>
              <h1>
                {picked
                  ? picked.author + " 님의 메시지"
                  : s.reveal ||
                    (mode === current.mode && mode !== "secret"
                      ? current.name
                      : modes[mode])}
              </h1>
              {mode === "performance" && mode === current.mode && (
                <p>
                  {[current.kind, current.song].filter(Boolean).join(" / ")}
                </p>
              )}
            </div>
            <div>
              <small>다음 순서</small>
              <h2>{next?.name || "마지막 순서입니다"}</h2>
              {next && (
                <p>{[next.kind, next.song].filter(Boolean).join(" / ")}</p>
              )}
            </div>
          </div>
          <div className="steps">
            <button disabled={!pos} onClick={() => go(pos - 1)}>
              <ChevronLeft size={18} />
              이전
            </button>
            {isBreak && <button onClick={() => go(pos)}>현재 순서 복귀</button>}
            <button
              className="next"
              disabled={!next}
              onClick={() => go(pos + 1)}
            >
              다음 순서
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="modes">
            {options.map(([m, title]) => (
              <button
                key={m}
                aria-pressed={mode === m}
                onClick={() => switchTo(m)}
              >
                {title}
              </button>
            ))}
          </div>
          {(mode === "gift" || mode === "secret") && (
            <form
              className="reveal"
              key={mode + pos}
              onSubmit={async (e) => {
                e.preventDefault();
                if (name.trim() && (await update({ reveal: name.trim() })))
                  setName("");
              }}
            >
              <input
                aria-label="공개할 이름"
                placeholder="공개할 이름을 직접 입력"
                required
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <button className="green" disabled={!name.trim()}>
                이름 공개
              </button>
              <button
                type="button"
                disabled={!s.reveal}
                onClick={() => update({ reveal: "" })}
              >
                숨김
              </button>
            </form>
          )}
          <div className="toggles">
            {(
              [
                ["accepting", "접수"],
                ["showing", "메시지 노출"],
                ["reactions", "리액션"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                role="switch"
                aria-checked={s[k]}
                onClick={() =>
                  update({
                    [k]: !s[k],
                    ...(k === "showing" ? { featured: null } : {}),
                  })
                }
              >
                {label} <b>{s[k] ? "ON" : "OFF"}</b>
              </button>
            ))}
          </div>
        </section>
        <section className="sheet panel">
          <div className="panelhead">
            <h2>
              큐시트{" "}
              <small>
                {pos + 1} / {cues.length}
              </small>
            </h2>
            <button
              disabled={!!edit || cues.length >= 100}
              onClick={() =>
                change({ cue: blank, index: cues.length, revision })
              }
            >
              <Plus size={16} />
              순서 추가
            </button>
          </div>
          <Songs
            cues={cues}
            disabled={!!edit}
            save={(next) => update({ cues: next })}
          />
          {edit && (
            <form className="editor" onSubmit={save}>
              <h3>
                {edit.index + 1}번 순서{" "}
                {edit.index === pos ? "· 저장 즉시 송출에 반영됩니다" : ""}
              </h3>
              <select
                aria-label="화면 모드"
                value={edit.cue.mode}
                onChange={(e) =>
                  change({
                    ...edit,
                    cue: { ...edit.cue, mode: e.target.value as Cue["mode"] },
                  })
                }
              >
                {options.map(([m, t]) => (
                  <option key={m} value={m}>
                    {t}
                  </option>
                ))}
              </select>
              {(["name", "kind", "song"] as const).map((k, i) => (
                <input
                  key={k}
                  aria-label={["출연자 또는 순서명", "공연 유형", "곡 제목"][i]}
                  required={!i}
                  placeholder={
                    [
                      "출연자 또는 순서명",
                      "공연 유형 (예: 듀엣 · LIVE)",
                      "곡 제목",
                    ][i]
                  }
                  maxLength={[40, 24, 60][i]}
                  value={edit.cue[k]}
                  onChange={(e) =>
                    change({
                      ...edit,
                      cue: { ...edit.cue, [k]: e.target.value },
                    })
                  }
                />
              ))}
              <div className="flex gap-2">
                <button type="button" onClick={() => change(null)}>
                  취소
                </button>
                <button className="green">저장</button>
              </div>
            </form>
          )}
          <ol>
            {cues.map((cue, i) => (
              <li className={pos === i ? "current" : ""} key={i}>
                <button className="cut" onClick={() => go(i)} title="바로 송출">
                  <small>{String(i + 1).padStart(2, "0")}</small>
                  <span>
                    {cue.name}
                    <small>
                      {[modes[cue.mode], cue.kind, cue.song]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </span>
                </button>
                <div className="tools">
                  <button
                    aria-label={i + 1 + "번 위로"}
                    disabled={!i || !!edit}
                    onClick={() => move(i, i - 1)}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    aria-label={i + 1 + "번 아래로"}
                    disabled={i === cues.length - 1 || !!edit}
                    onClick={() => move(i, i + 1)}
                  >
                    <ArrowDown />
                  </button>
                  <button
                    aria-label={i + 1 + "번 수정"}
                    disabled={!!edit}
                    onClick={() => {
                      change({ cue, index: i, revision });
                      document
                        .querySelector(".sheet")
                        ?.scrollIntoView({ block: "start" });
                    }}
                  >
                    <Pencil />
                  </button>
                  <button
                    aria-label={i + 1 + "번 삭제"}
                    disabled={i === pos || !!edit}
                    onClick={() => remove(i)}
                  >
                    <Trash2 />
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </section>
        <section className="inbox panel">
          <div className="panelhead">
            <h2>
              받은 메시지 <small>대기 {pending}</small>
            </h2>
            <select
              aria-label="유형 필터"
              value={cat}
              onChange={(e) => category(e.target.value)}
            >
              {["전체", ...categories].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="tabs">
            {(Object.keys(tabs) as (keyof typeof tabs)[]).map((t) => (
              <button
                key={t}
                aria-pressed={t === tab}
                onClick={() => filter(t)}
              >
                {tabs[t]} {letters.filter((m) => m.status === t).length}
              </button>
            ))}
          </div>
          {picked && (
            <button
              className="unpin"
              onClick={() => update({ featured: null })}
            >
              강조 해제 · {picked.author}
            </button>
          )}
          {!list.length && (
            <p className="empty">{tabs[tab]} 메시지가 없습니다.</p>
          )}
          {list.map((m) => (
            <article key={m.id}>
              <h3>
                {m.author} <small>{m.category}</small>
              </h3>
              <p>{m.body}</p>
              <div className="flex gap-2 flex-wrap">
                {tab !== "approved" ? (
                  <button
                    className="green"
                    onClick={() => moderate(m, "approved")}
                  >
                    승인
                  </button>
                ) : (
                  <button
                    disabled={s.featured === m.id}
                    className="green"
                    onClick={() =>
                      update({
                        mode: "messages",
                        showing: true,
                        featured: m.id,
                        reveal: "",
                      })
                    }
                  >
                    크게 송출
                  </button>
                )}
                {tab !== "rejected" && (
                  <button onClick={() => moderate(m, "rejected")}>반려</button>
                )}
                <button
                  className="issue ml-auto"
                  onClick={() => moderate(m, "delete")}
                >
                  삭제
                </button>
              </div>
            </article>
          ))}
        </section>
      </fieldset>
    </main>
  );
}
