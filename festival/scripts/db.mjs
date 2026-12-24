import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";

export async function database(path) {
  const db = new PGlite(path);
  const exists = await db.query("select to_regclass('public.nx_stage') as t");
  if (!exists.rows[0].t) {
    const sql = await readFile(
      new URL(
        "../supabase/migrations/20261224113002_namu_christmas_live.sql",
        import.meta.url,
      ),
      "utf8",
    );
    await db.exec(`begin;
 create role anon; create role authenticated; create role service_role bypassrls;
 create publication supabase_realtime;
 ${sql}
 commit;`);
  }
  const upgraded = await db.query(
    "select to_regprocedure('public.nx_event(text,jsonb)') as f",
  );
  if (!upgraded.rows[0].f) {
    const migration = await readFile(
      new URL(
        "../supabase/migrations/20261224114954_crossmas_transport.sql",
        import.meta.url,
      ),
      "utf8",
    );
    await db.exec("begin;" + migration + "commit;");
  }
  const loop = await readFile(
    new URL(
      "../supabase/migrations/20261224124500_crossmas_loop.sql",
      import.meta.url,
    ),
    "utf8",
  );
  await db.exec("begin;" + loop + "commit;");
  const slides = await readFile(
    new URL(
      "../supabase/migrations/20261224134500_crossmas_slides.sql",
      import.meta.url,
    ),
    "utf8",
  );
  await db.exec("begin;" + slides + "commit;");
  const performance = await readFile(
    new URL(
      "../supabase/migrations/20261224145500_crossmas_performance_only.sql",
      import.meta.url,
    ),
    "utf8",
  );
  await db.exec("begin;" + performance + "commit;");
  return db;
}
export async function call(db, op, p = {}) {
  return (
    await db.query("select public.nx_live($1,$2::jsonb) as result", [
      op,
      JSON.stringify(p),
    ])
  ).rows[0].result;
}
