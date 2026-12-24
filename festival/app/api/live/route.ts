import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { command } from "@/lib/model";

const local = !!process.env.REHEARSAL_PORT && !process.env.VERCEL;
const password = process.env.ADMIN_PASSWORD?.trim() || "";
const secret = process.env.SESSION_SECRET?.trim() || "";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const key = process.env.SUPABASE_SECRET_KEY;
const cookie = "namu_xmas_session";
const ttl = 12 * 60 * 60;
function sign(s: string) {
  return createHmac("sha256", secret).update(s).digest("hex");
}
function same(a: string, b: string) {
  return timingSafeEqual(Buffer.from(sign(a)), Buffer.from(sign(b)));
}
// Only the designated event host accepts direct access. Other aliases stay protected.
function directAdmin(req: NextRequest) {
  const host = process.env.ADMIN_OPEN_HOST?.trim().toLowerCase();
  return !!host && req.headers.get("host")?.toLowerCase() === host;
}
function authorized(req: NextRequest) {
  if (directAdmin(req)) return true;
  const [exp, sig] = req.cookies.get(cookie)?.value.split(".") || [];
  return (
    !!exp &&
    !!sig &&
    +exp > Date.now() &&
    same(sig, sign("session:" + exp + ":" + password))
  );
}
function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}
const fail = (error: string, status: number) => reply({ error }, status);
async function run(op: string, p: object = {}) {
  const endpoint = local
    ? "http://127.0.0.1:" + Number(process.env.REHEARSAL_PORT)
    : url + "/rest/v1/rpc/nx_live";
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (local) headers.Authorization = "Bearer " + process.env.REHEARSAL_TOKEN;
  else {
    headers.apikey = key!;
    if (!key!.startsWith("sb_secret_")) headers.Authorization = "Bearer " + key;
  }
  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({ op, p }),
    cache: "no-store",
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) throw new Error("Database " + res.status);
  return res.json();
}
function ready() {
  return (
    password.length >= 12 &&
    secret.length >= 32 &&
    (local || (url && key && publicKey))
  );
}
export async function GET(req: NextRequest) {
  const view = req.nextUrl.searchParams.get("view");
  if (!ready()) return fail("행사 서버 설정을 확인해 주세요.", 503);
  if (view !== "admin" && view !== "guest" && view !== "screen")
    return fail("잘못된 요청입니다.", 400);
  if (view === "admin" && !authorized(req))
    return fail("로그인이 필요합니다.", 401);
  try {
    const data = await run(view);
    return reply(
      view === "admin"
        ? { ...data, local, directAdmin: directAdmin(req) }
        : { ...data, local },
    );
  } catch {
    return fail("행사 서버에 다시 연결하고 있어요.", 503);
  }
}
export async function POST(req: NextRequest) {
  if (!ready()) return fail("행사 서버 설정을 확인해 주세요.", 503);
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return fail("허용되지 않은 요청입니다.", 403);
  if (Number(req.headers.get("content-length")) > 80000)
    return fail("요청이 너무 큽니다.", 413);
  const raw = await req.text();
  if (raw.length > 80000) return fail("요청이 너무 큽니다.", 413);
  const input = command.safeParse(
    await Promise.resolve()
      .then(() => JSON.parse(raw))
      .catch(() => null),
  );
  if (!input.success) return fail("입력 내용과 글자 수를 확인해 주세요.", 400);
  const data = input.data;
  const net = sign(
    "net:" +
      (process.env.VERCEL
        ? req.headers.get("x-forwarded-for")?.split(",")[0]
        : "local"),
  );
  try {
    if (data.op === "login" || data.op === "logout") {
      const login = data.op === "login";
      if (login) {
        if (!(await run("login", { net })).allowed)
          return fail("잠시 후 다시 로그인해 주세요.", 429);
        if (!same(data.password, password))
          return fail("비밀번호를 확인해 주세요.", 401);
      }
      const exp = Date.now() + ttl * 1000;
      const res = reply({ ok: true });
      res.cookies.set(
        cookie,
        login ? exp + "." + sign("session:" + exp + ":" + password) : "",
        {
          httpOnly: true,
          sameSite: "strict",
          secure: !local && process.env.NODE_ENV === "production",
          path: "/",
          maxAge: login ? ttl : 0,
        },
      );
      return res;
    }
    if (data.op === "step") {
      const presenter = process.env.PRESENTER_KEY?.trim();
      if (!local && (!presenter || !same(data.key, presenter)))
        return fail("송출 전용 링크를 열어 주세요.", 403);
      const result = await run("step", {
        revision: data.revision,
        delta: data.delta,
      });
      return result.ok
        ? reply(result)
        : fail("현재 순서를 다시 확인해 주세요.", 409);
    }
    if (data.op === "phone") {
      if (!local || !authorized(req))
        return fail("관리자 로그인이 필요합니다.", 401);
      const result = await run("phone", { enabled: data.enabled });
      if (!result.ok)
        return fail(
          "휴대폰 참여를 열 수 없습니다. PC 네트워크와 3218 포트를 확인해 주세요.",
          409,
        );
      return reply({ ok: true });
    }
    if (data.op === "control" || data.op === "moderate" || data.op === "film") {
      if (!authorized(req)) return fail("다시 로그인해 주세요.", 401);
      if (
        data.op === "control" &&
        (data.pos >= data.cues.length ||
          (data.featured && (!data.showing || data.mode !== "messages")))
      )
        return fail("화면 설정을 확인해 주세요.", 400);
    }
    const result = await run(
      data.op,
      "device" in data
        ? { ...data, device: sign("device:" + data.device), net }
        : data,
    );
    if (result.error === "limit")
      return fail(
        data.op === "send"
          ? "메시지는 8초에 한 번 보낼 수 있어요."
          : "잠시 후 다시 눌러 주세요.",
        429,
      );
    if (result.error === "changed")
      return fail(
        "공연이 바뀌었어요. 무대 이름을 확인하고 다시 보내 주세요.",
        409,
      );
    if (result.error === "paused")
      return fail("지금은 참여를 잠시 쉬고 있어요.", 409);
    if (result.error === "stale")
      return fail(
        "다른 변경이 먼저 반영됐습니다. 최신 상태를 확인해 주세요.",
        409,
      );
    return reply(result);
  } catch {
    return fail("전송 확인에 실패했어요. 연결을 확인해 주세요.", 503);
  }
}
