import jsQR from "jsqr";
import { PNG } from "pngjs";
import assert from "node:assert/strict";
import { browser, open, base } from "../scripts/browser.mjs";
import { readFileSync } from "node:fs";
const see = (p, s) =>
  p.getByText(s, { exact: true }).first().waitFor({ timeout: 8500 });
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).click({ timeout: 6500 });
const shot = async (p, n) => {
  await p.waitForTimeout(900);
  await p.screenshot({ path: ".local/" + n + ".png", fullPage: true });
};
try {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  const admin = await open("/admin", 1280, 820);
  const screen = await open("/screen", 1152, 648);
  const guest = await open("/", 375, 812);
  const api = base + "/api/live";
  assert.equal((await guest.request.get(api + "?view=admin")).status(), 401);
  const config = await (await guest.request.get(api + "?view=guest")).json();
  assert.equal(config.local, true);
  assert.equal(config.testing, true, "Use --test with a disposable DB");
  await admin
    .getByLabel("관리자 비밀번호")
    .fill(readFileSync(".local/admin.txt", "utf8").trim());
  await click(admin, "로그인");
  await admin.waitForSelector(".console");
  const state = async () =>
    await (await admin.request.get(api + "?view=admin")).json();
  assert.equal(
    (
      await guest.request.post(api, {
        data: { ...(await state()), op: "control" },
      })
    ).status(),
    401,
  );
  assert.equal(
    (
      await guest.request.post(api, {
        data: {
          op: "send",
          author: "가",
          body: "가".repeat(201),
          device: crypto.randomUUID(),
          category: "응원",
        },
      })
    ).status(),
    400,
  );
  await screen.waitForSelector('[data-scene="0"] .sequence');
  await see(guest, "성탄축제에 오신 걸 환영해요");
  await shot(guest, "standby");
  assert.equal(await screen.locator(".slide-notes").count(), 0);
  await screen.waitForTimeout(950);
  const readQR = async (
    target = process.env.NEXT_PUBLIC_EVENT_URL || base + "/",
  ) => {
    const codes = screen.locator(".join:visible svg");
    assert.equal(await codes.count(), 1);
    const qr = PNG.sync.read(await codes.screenshot());
    assert.equal(
      jsQR(new Uint8ClampedArray(qr.data), qr.width, qr.height)?.data,
      target,
    );
  };
  assert.equal(await screen.locator(".join").count(), 0);
  await screen.mouse.move(200, 280);
  await click(screen, "전체화면");
  await see(screen, "전체화면 종료");
  await click(screen, "전체화면 종료");
  assert.equal(
    (
      await guest.request.post(api, {
        data: { op: "film", action: "play", duration: 90, revision: 1 },
      })
    ).status(),
    401,
  );
  const film = await browser.newPage({
    viewport: { width: 1152, height: 648 },
  });
  let requests = 0;
  film.on("request", (r) => {
    if (r.url().includes("/api/live")) requests++;
  });
  const start = new Date("2026-12-25T00:00:00Z");
  await film.clock.install({ time: start });
  await film.clock.pauseAt(new Date(+start + 1000));
  await film.goto(base + "/christmas");
  await film.waitForSelector('[data-scene="0"] .sequence');
  await film.keyboard.press("ArrowRight");
  await film.waitForSelector(".sequence canvas", { state: "attached" });
  await film.clock.fastForward(2000);
  assert.equal((await state()).pos, 0);
  await screen.keyboard.press("ArrowRight");
  await see(screen, "진행자 A · 진행자 B");
  assert.equal(await screen.locator(".sequence").count(), 0);
  await screen.keyboard.press("ArrowLeft");
  await screen.waitForSelector('[data-scene="0"] .sequence');
  assert.equal(await screen.locator(".join").count(), 0);
  await screen.keyboard.press("ArrowRight");
  await see(screen, "진행자 A · 진행자 B");
  for (const page of [screen, film]) {
    assert.equal(await page.locator("audio,input[type=file]").count(), 0);
  }
  const starts = [0, 5, 11.5, 19, 26, 33.5, 38, 47, 53, 61.5, 68, 74.5, 83, 90, 120];
  const chapters = [
    "성탄의 의미",
    "창조",
    "타락",
    "약속",
    "성탄",
    "구유에서 십자가까지",
    "십자가와 부활",
    "우리의 주님",
    "그리스도와의 연합",
    "이미 임한 하나님 나라",
    "한 몸 된 교회",
    "다시 오실 예수님",
    "성탄의 기쁨",
  ];
  // Sample two seconds into each chapter, including the first one after looping.
  for (let i = 0; i < starts.length; i++) {
    if (i > 0) {
      await film.clock.fastForward((starts[i] - starts[i - 1]) * 1000 - 64);
      await film.clock.runFor(64);
    }
    const chapter = i % 14;
    await film.waitForSelector('[data-scene="' + chapter + '"]', {
      timeout: 4500,
    });
    assert.equal(await film.locator(".join").count(), 0);
    const plate = film.locator('[data-chapter="' + chapter + '"]');
    if (chapter < chapters.length) {
      assert.equal(
        await plate.locator(".caption").textContent(),
        String(chapter + 1).padStart(2, "0") + " — " + chapters[chapter],
      );
    } else {
      await see(film, "NAMU");
      assert.equal(await plate.locator("h2").textContent(), "CROSSMAS 2026");
    }
    if (i === 6) await shot(film, "christmas-ending");
  }
  assert.equal(requests, 0);
  assert.equal(await film.locator(".slide-notes, .position").count(), 0);
  await film.close();
  await see(screen, "진행자 A · 진행자 B");
  await readQR();
  await click(admin, "다음 순서");
  await see(screen, "가수 A · 가수 B");
  await screen.reload();
  await see(screen, "가수 A · 가수 B");
  await see(screen, "성육신 (에레즈)");
  await see(guest, "지금 무대 · 가수 A · 가수 B / 성육신 (에레즈)");
  await guest.getByLabel("익명").check();
  await click(guest, "감사");
  await guest
    .getByLabel("메시지", { exact: true })
    .fill("연습한 모든 순간이 빛나는 무대였어요. 감사합니다!");
  const posted = guest.waitForResponse(
    (r) => r.url().endsWith("/api/live") && r.request().method() === "POST",
  );
  await click(guest, "메시지 보내기");
  const sent = await posted;
  assert.equal(sent.status(), 200);
  await see(guest, "마음을 전했어요");
  await click(guest, "한 번 더 쓰기");
  await see(screen, "연습한 모든 순간이 빛나는 무대였어요. 감사합니다!");
  await screen.keyboard.press("ArrowRight");
  await see(screen, "가수 C");
  await admin.waitForFunction(() =>
    document.querySelector(".now h1")?.textContent?.includes("가수 C"),
  );
  assert.equal(await screen.locator(".slide-notes").count(), 0);
  await screen.keyboard.press("ArrowLeft");
  await see(screen, "가수 A · 가수 B");
  await see(screen, "연습한 모든 순간이 빛나는 무대였어요. 감사합니다!");
  await admin.waitForFunction(() =>
    document.querySelector(".now h1")?.textContent?.includes("가수 A"),
  );
  await click(admin, "메시지");
  await see(screen, "우리의 한마디");
  await click(admin, "승인 1");
  await click(admin, "크게 송출");
  await admin.waitForSelector(".unpin");
  assert.ok((await state()).featured);
  assert.deepEqual(await guest.locator(".respond button").allTextContents(), [
    "❤️",
    "👏",
    "😂",
  ]);
  for (const [label, emoji] of [
    ["하트", "❤️"],
    ["박수", "👏"],
    ["웃음", "😂"],
  ]) {
    await click(guest, label);
    await see(guest, emoji + " 보냈어요!");
    await see(screen, emoji);
    if (label === "박수") await shot(screen, "emoji-burst");
  }
  await admin.locator(".unpin").click();
  await click(admin, "반려");
  await screen.waitForSelector(".invitation .join");
  await click(admin, "반려 1");
  admin.on("dialog", (d) => d.accept());
  await click(admin, "삭제");
  await see(admin, "반려 메시지가 없습니다.");
  await click(admin, "현재 순서 복귀");
  await see(screen, "가수 A · 가수 B");
  await click(admin, "3번 수정");
  await admin.getByLabel("곡 제목").fill("리허설 곡 제목");
  await click(admin, "저장");
  await see(screen, "리허설 곡 제목");
  await click(admin, "3번 수정");
  await admin.getByLabel("출연자 또는 순서명").fill("이".repeat(40));
  await admin.getByLabel("곡 제목").fill("성".repeat(60));
  await click(admin, "저장");
  await see(screen, "성".repeat(60));
  assert.ok(
    await screen.locator(".copy").evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return (
        rect.top >
          document.querySelector(".caption").getBoundingClientRect().bottom &&
        rect.bottom <
          document.querySelector(".folio").getBoundingClientRect().top
      );
    }),
  );
  await click(admin, "순서 추가");
  await admin.getByLabel("출연자 또는 순서명").fill("리허설 순서");
  await click(admin, "저장");
  await click(admin, "16번 위로");
  await admin.waitForFunction(() =>
    document.querySelectorAll("li")[14]?.textContent.includes("리허설 순서"),
  );
  await click(admin, "15번 삭제");
  await admin.waitForFunction(
    () => document.querySelectorAll("li").length === 15,
  );
  await click(admin, "마니또");
  await see(screen, "마니또 선물 증정식");
  await admin.getByLabel("공개할 이름").fill("마니또 리허설");
  await click(admin, "이름 공개");
  await see(screen, "마니또 리허설");
  await shot(screen, "gift");
  assert.equal(await screen.locator(".slide-notes").count(), 0);
  await click(admin, "특별무대");
  await see(screen, "Surprise!");
  assert.ok(!(await screen.innerText("body")).includes("마니또 리허설"));
  await shot(screen, "secret");
  await screen.context().setOffline(true);
  await click(admin, "클로징");
  await see(screen, "연결 복구 중");
  await see(screen, "Surprise!");
  await screen.context().setOffline(false);
  await see(screen, "함께해 주셔서 감사합니다.");
  await shot(screen, "closing");
  await see(guest, "메리 크리스마스!");
  await click(admin, "메시지");
  await admin.getByRole("switch", { name: /접수/ }).click();
  await see(guest, "잠시 접수를 쉬고 있어요");
  await admin.getByRole("switch", { name: /접수/ }).click();
  for (const [i, body] of [
    "가".repeat(200),
    "오늘 무대 정말 멋있었어요.",
    "모두 함께하는 따뜻한 성탄절이 되길 바랍니다.",
  ].entries()) {
    const send = await guest.request.post(api, {
      data: {
        op: "send",
        author: i ? "익명" : "테".repeat(20),
        category: "응원",
        device: crypto.randomUUID(),
        body,
      },
    });
    assert.ok(send.ok());
  }
  await screen.waitForSelector(".cards article:nth-child(3)");
  await shot(screen, "wall");
  assert.ok(
    await screen
      .locator(".cards p")
      .evaluateAll((nodes) =>
        nodes.every((n) => n.scrollHeight <= n.clientHeight + 1),
      ),
  );
  const overflow = await screen
    .locator(".cards article")
    .evaluateAll((cards) => cards.map((c) => c.scrollHeight - c.clientHeight));
  console.log("Card overflow", overflow);
  await click(admin, "승인 3");
  for (const width of [320, 375, 768, 1280]) {
    for (const [i, page] of [admin, guest, screen].entries()) {
      await page.setViewportSize({ width, height: 800 });
      const extra = await page.evaluate(
        () => document.body.scrollWidth - window.innerWidth,
      );
      assert.ok(
        extra <= 1,
        "overflow " + width + " " + page.url() + " " + extra,
      );
      if (i !== 2)
        await page.screenshot({
          path: ".local/" + (i ? "guest" : "desk") + width + ".png",
          fullPage: true,
        });
    }
  }
  await admin.getByRole("switch", { name: /메시지 노출/ }).click();
  await screen.waitForSelector(".cards", { state: "detached" });
  await admin.setViewportSize({ width: 1280, height: 820 });
  await screen.setViewportSize({ width: 1152, height: 648 });
  await admin.getByRole("switch", { name: /메시지 노출/ }).click();
  await click(admin, "오프닝");
  await click(admin, "곡명 일괄 입력");
  const fields = admin.locator(".songs input");
  assert.equal(await fields.count(), 7);
  for (let i = 0; i < 7; i++) await fields.nth(i).fill("테스트 곡 " + (i + 1));
  await click(admin, "곡명 저장");
  await see(admin, "저장 완료 · 공연 곡명 입력 완료");
  assert.equal((await state()).cues[11].song, "테스트 곡 7");
  assert.equal((await state()).cues[1].song, "");
  assert.equal(
    (
      await guest.request.post(api, { data: { op: "phone", enabled: true } })
    ).status(),
    401,
  );
  await click(admin, "휴대폰 참여 열기");
  await see(admin, "휴대폰 접속 대기 중");
  const invite = (await state()).phoneUrl;
  const origin = new URL(invite).origin;
  assert.equal(new URL(invite).hostname, "127.0.0.1");
  await screen.waitForTimeout(1300);
  assert.equal(await screen.locator(".join").count(), 0);
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  phone.on("pageerror", (e) => console.log(e.message));
  phone.on("response", (r) => {
    if (r.status() >= 400 && r.url().includes("_next"))
      console.log("asset error", new URL(r.url()).pathname);
  });
  assert.equal((await phone.request.get(origin + "/")).status(), 403);
  await phone.goto(invite);
  await see(admin, "참여 화면 연결 확인");
  await see(phone, "성탄축제에 오신 걸 환영해요");
  await screen.keyboard.press("ArrowRight");
  await phone.getByLabel("보내는 분").fill("리허설");
  await phone.getByLabel("메시지", { exact: true }).fill("휴대폰 참여 확인");
  await click(phone, "메시지 보내기");
  await see(phone, "마음을 전했어요");
  await click(phone, "하트");
  await screen.waitForSelector(".burst", { timeout: 5500 });
  await click(admin, "승인 4");
  await see(admin, "휴대폰 참여 확인");
  await shot(admin, "phone-admin");
  await see(screen, "휴대폰 참여 확인");
  await readQR(invite);
  for (const path of [
    "/admin",
    "/screen",
    "/api/live?view=admin",
    "/api/live?view=screen",
  ]) {
    assert.equal((await phone.request.get(origin + path)).status(), 404);
  }
  assert.equal(
    (
      await phone.request.post(origin + "/api/live", {
        headers: { origin },
        data: { op: "phone", enabled: false },
      })
    ).status(),
    403,
  );
  await click(admin, "휴대폰 참여 닫기");
  await see(admin, "이 PC에서만 리허설 중");
  await assert.rejects(fetch(invite, { signal: AbortSignal.timeout(2000) }));
  await phone.close();
  await screen.waitForTimeout(1300);
  await readQR();
  console.log(
    "Song editor, QR guest access, restricted routes and shutdown passed",
  );
  await click(admin, "로그아웃");
  await see(admin, "진행자 로그인");
  assert.equal((await admin.request.get(api + "?view=admin")).status(), 401);
  assert.deepEqual(overflow, [0, 0, 0]);
  console.log("Live flow passed");
} finally {
  await browser.close();
}
