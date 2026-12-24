import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";
const {
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
  SUPABASE_SECRET_KEY: secret,
  SESSION_SECRET,
  ADMIN_PASSWORD,
} = process.env;
assert.ok(
  url &&
    key &&
    secret &&
    SESSION_SECRET?.length >= 32 &&
    ADMIN_PASSWORD?.length >= 12,
  "환경변수 5개를 확인하세요.",
);
assert.ok(
  key !== secret && !key.startsWith("sb_secret_"),
  "공개 키와 서버 키를 분리하세요.",
);
const client = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const server = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data, error } = await server.rpc("nx_live", { op: "guest", p: {} });
assert.ok(!error && data?.mode, "서버 키와 nx_live 함수 권한을 확인하세요.");
const { error: denied } = await client.rpc("nx_live", { op: "admin", p: {} });
assert.ok(
  denied,
  "공개 키로 운영 함수에 접근할 수 있습니다. 송출을 중지하세요.",
);
for (const table of ["nx_letters", "nx_stage", "nx_limits"]) {
  const result = await client.from(table).select("*", { head: true });
  assert.ok(result.error, "공개 키의 테이블 권한을 확인하세요. " + table);
}
const { data: topics } = await client.from("nx_pulse").select("topic");
assert.equal(
  topics?.length,
  4,
  "nx_pulse 읽기 권한과 초기 데이터를 확인하세요.",
);
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Realtime 연결 지연")), 15000);
    client
      .channel("namu-check")
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "nx_pulse",
          filter: "topic=in.(stage,wall,reaction)",
        },
        () => {},
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          clearTimeout(timer);
          resolve();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          clearTimeout(timer);
          reject(Error("Realtime publication과 네트워크를 확인하세요."));
        }
      });
  });
  console.log(
    "서버 조회, 공개 권한 제한, Realtime 구독 확인. 실제 변경 전파는 별도 리허설에서 확인하세요.",
  );
} finally {
  await client.removeAllChannels();
  client.realtime.disconnect();
}
