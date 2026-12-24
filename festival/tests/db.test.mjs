import test from "node:test";
import assert from "node:assert/strict";
import { database, call } from "../scripts/db.mjs";
test("성탄축제 즉시 송출, 순서별 분리, 동시 변경, 공개 범위와 권한", async () => {
  const db = await database();
  const run = (op, p) => call(db, op, p);
  try {
    await db.exec("set role anon");
    await db.query("select * from public.nx_pulse");
    for (const sql of [
      "select public.nx_live('admin','{}')",
      "select * from public.nx_stage",
      "select * from public.nx_letters",
      "update public.nx_pulse set symbol=null",
    ]) {
      await assert.rejects(db.query(sql), /permission denied/);
    }
    await db.exec("set role service_role");
    const film = async (action) =>
      run("film", {
        action,
        duration: 90,
        revision: (await run("admin")).revision,
      });
    assert.equal((await run("screen")).film.loop, true);
    assert.ok((await film("loop")).ok);
    assert.equal((await run("screen")).film.loop, true);
    await db.exec(
      "update public.nx_stage set film=jsonb_set(film,'{anchor}',to_jsonb(extract(epoch from clock_timestamp())-183))",
    );
    assert.ok((await film("pause")).ok);
    const paused = (await run("screen")).film;
    assert.ok(paused.position >= 3 && paused.position < 5);
    assert.ok(paused.loop);
    assert.ok((await film("stop")).ok);
    assert.equal((await run("screen")).film.loop, false);
    assert.ok((await film("play")).ok);
    assert.ok((await run("screen")).film.playing);
    assert.equal(
      (await run("film", { action: "stop", duration: 90, revision: 1 })).error,
      "stale",
    );
    assert.ok((await film("pause")).ok);
    assert.ok((await film("next")).ok);
    assert.equal((await run("screen")).film.position, 10);
    assert.ok((await film("previous")).ok);
    assert.equal((await run("screen")).film.position, 0);
    assert.ok((await film("stop")).ok);
    assert.equal((await run("screen")).film.anchor, 0);
    assert.equal((await run("guest")).film, undefined);
    assert.ok((await film("restart")).ok);
    const stage = await run("admin");
    assert.equal(stage.cues.length, 15);
    const p = {
      net: "shared",
      device: "a",
      author: "익명",
      body: "감사해요",
      category: "감사",
    };
    const step = async (delta) =>
      run("step", { delta, revision: (await run("screen")).revision });
    const opening = await run("guest");
    assert.equal(opening.accepting, false);
    assert.equal((await run("send", p)).error, "paused");
    assert.equal((await run("react", p)).error, "paused");
    assert.ok((await step(1)).ok);
    assert.equal(
      (await run("send", { ...p, slideId: opening.slideId })).error,
      "changed",
    );
    assert.ok((await run("send", p)).ok);
    assert.equal((await run("send", p)).error, "limit");
    const id = (await run("admin")).letters[0].id;
    assert.equal((await run("screen")).letters[0].body, p.body);
    assert.ok((await step(1)).ok);
    assert.deepEqual((await run("screen")).letters, []);
    assert.ok((await run("send", { ...p, device: "b", body: "MC 응원" })).ok);
    assert.equal((await run("screen")).letters[0].body, "MC 응원");
    const mid = (await run("screen")).letters[0].id;
    assert.ok((await step(-1)).ok);
    assert.equal((await run("screen")).letters[0].body, p.body);
    await run("moderate", { id: mid, from: "approved", status: "delete" });
    assert.ok(
      (await run("control", { ...(await run("admin")), mode: "messages" })).ok,
    );
    assert.equal((await run("screen")).film.playing, false);
    assert.equal((await film("play")).error, "stale");
    assert.equal((await run("control", stage)).error, "stale");
    assert.equal((await run("screen")).letters[0].body, p.body);
    assert.ok(
      (await run("control", { ...(await run("admin")), featured: id })).ok,
    );
    assert.equal((await run("screen")).featured, id);
    assert.ok(
      (await run("moderate", { id, from: "approved", status: "rejected" })).ok,
    );
    assert.equal((await run("screen")).featured, null);
    assert.deepEqual((await run("screen")).letters, []);
    assert.ok(
      (await run("moderate", { id, from: "rejected", status: "delete" })).ok,
    );
    assert.equal((await run("admin")).letters.length, 0);
    for (const pos of [0, 4, 13, 14]) {
      const current = await run("admin");
      assert.ok(
        (
          await run("control", {
            ...current,
            pos,
            mode: current.cues[pos].mode,
          })
        ).ok,
      );
      assert.equal((await run("guest")).accepting, false);
      assert.deepEqual((await run("screen")).letters, []);
      for (const op of ["send", "react"])
        assert.equal((await run(op, p)).error, "paused");
    }
    stage.cues[13].name = "공개 금지";
    assert.ok(
      (
        await run("control", {
          ...(await run("admin")),
          cues: stage.cues,
          pos: 13,
          mode: "secret",
          accepting: false,
          reactions: false,
        })
      ).ok,
    );
    for (const op of ["screen", "guest"])
      assert.doesNotMatch(JSON.stringify(await run(op)), /공개 금지|cues/);
    for (const op of ["send", "react"])
      assert.equal((await run(op, p)).error, "paused");
  } finally {
    await db.close();
  }
});
