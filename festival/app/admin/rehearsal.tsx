import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { Admin, Cue } from "@/lib/model";

export function PhonePanel({
  data,
  change,
}: {
  data: Admin;
  change: (enabled: boolean) => void;
}) {
  const url = data.phoneUrl;
  return (
    <div className="phone-panel">
      {url && (
        <QRCodeSVG
          title="리허설 참여 QR"
          value={url}
          level="M"
          marginSize={4}
          size={116}
        />
      )}
      <div>
        <strong>
          {url
            ? data.phoneSeen
              ? "참여 화면 연결 확인"
              : "휴대폰 접속 대기 중"
            : "이 PC에서만 리허설 중"}
        </strong>
        <p>
          {url
            ? "같은 네트워크에서 QR을 스캔하세요. 참여를 닫으면 기존 QR은 만료됩니다."
            : data.phoneAvailable
              ? "신뢰하는 네트워크에서만 여세요. 휴대폰에는 참여 화면만 열립니다."
              : "휴대폰 연결은 사설 네트워크에서 npm run rehearse:phone 으로 실행하세요."}
        </p>
        {(url || data.phoneAvailable) && (
          <button className={url ? "" : "green"} onClick={() => change(!url)}>
            {url ? "휴대폰 참여 닫기" : "휴대폰 참여 열기"}
          </button>
        )}
      </div>
    </div>
  );
}

type Draft = { key: string; songs: string[] };
export function Songs({
  cues,
  save,
  disabled,
}: {
  cues: Cue[];
  save: (cues: Cue[]) => Promise<boolean>;
  disabled: boolean;
}) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saved, setSaved] = useState(false);
  const items = cues
    .map((cue, index) => ({ cue, index }))
    .filter(
      ({ cue }) => cue.mode === "performance" && !/^MC(\s|$)/i.test(cue.kind),
    );
  if (!items.length && !draft) return null;
  const key = JSON.stringify(cues);
  const stale = !!draft && draft.key !== key;
  const missing = items.filter(({ cue }) => !cue.song).length;
  const start = () => {
    setSaved(false);
    setDraft({ key, songs: cues.map((cue) => cue.song) });
  };
  return (
    <div className="songs">
      {!draft ? (
        <div className="panelhead">
          <small role="status">
            {saved ? "저장 완료 · " : ""}
            {missing ? "곡명 미입력 " + missing + "개" : "공연 곡명 입력 완료"}
          </small>
          <button disabled={disabled} onClick={start}>
            곡명 일괄 입력
          </button>
        </div>
      ) : (
        <form
          className="editor"
          onSubmit={async (e) => {
            e.preventDefault();
            if (stale) return;
            const next = cues.map((cue, i) => ({
              ...cue,
              song: draft.songs[i].trim(),
            }));
            if (await save(next)) {
              setSaved(true);
              setDraft(null);
            }
          }}
        >
          <h3>공연 곡명</h3>
          {stale ? (
            <p role="alert">
              큐시트가 바뀌었습니다. 다시 열어 최신 순서를 확인하세요.
            </p>
          ) : (
            <>
              <small>현재 공연의 곡명은 저장 즉시 화면에 반영됩니다.</small>
              {items.map(({ cue, index }) => (
                <label key={index}>
                  {index + 1}. {cue.name} · {cue.kind}
                  <input
                    aria-label={cue.name + " 곡명"}
                    maxLength={60}
                    placeholder="곡 제목"
                    value={draft.songs[index]}
                    onChange={(e) => {
                      const songs = draft.songs.slice();
                      songs[index] = e.target.value;
                      setDraft({ ...draft, songs });
                    }}
                  />
                </label>
              ))}
            </>
          )}
          <div className="flex gap-2">
            {stale ? (
              <button type="button" onClick={start}>
                다시 열기
              </button>
            ) : (
              <button disabled={disabled} className="green">
                곡명 저장
              </button>
            )}
            <button type="button" onClick={() => setDraft(null)}>
              취소
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
