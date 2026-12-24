import assert from "node:assert/strict";
import { browser, open, base } from "../scripts/browser.mjs";

try {
  const { hostname, port } = new URL(base);
  assert.equal(hostname, "127.0.0.1");
  const api = base + "/api/live";
  const guest = await (await fetch(api + "?view=guest")).json();
  assert.ok(guest.local && guest.testing, "Use a disposable rehearsal DB");
  assert.equal(guest.directAdmin, undefined);
  const admin = await open("/admin", 1280, 820);
  await admin.waitForSelector(".console", { timeout: 8000 });
  assert.equal(await admin.locator('input[type="password"]').count(), 0);
  assert.equal(await admin.getByText("로그아웃").count(), 0);
  const cookies = await admin.context().cookies();
  assert.equal(cookies.some((c) => c.name === "namu_xmas_session"), false);
  const state = async () => (await fetch(api + "?view=admin")).json();
  const initial = await state();
  assert.equal(initial.directAdmin, true);
  assert.equal(initial.pos, 0);
  const other = "http://localhost:" + port + "/api/live";
  assert.equal((await fetch(other + "?view=admin")).status, 401);
  const denied = await fetch(other, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...initial, op: "control", pos: 1 }),
  });
  assert.equal(denied.status, 401);
  await admin.getByRole("button", { name: "다음 순서", exact: true }).click();
  await admin.locator(".now h1").filter({ hasText: initial.cues[1].name }).waitFor({timeout: 6000});
  assert.equal((await state()).pos, 1);
  await admin.reload();
  await admin.waitForSelector(".console");
  for (const width of [320, 375, 768, 1280]) {
    await admin.setViewportSize({ width, height: 820 });
    assert.ok(await admin.evaluate(() => document.body.scrollWidth <= innerWidth + 1));
  }
  await admin.screenshot({ path: ".local/direct-admin.png" });
  console.log("Direct access, live controls, refresh, layout and protected alias passed");
} finally {
  await browser.close();
}
