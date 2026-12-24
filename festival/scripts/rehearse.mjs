import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { phoneAccess } from "./phone.mjs";
import { database, call } from "./db.mjs";

for (const name of [
  "__NEXT_PRIVATE_ORIGIN",
  "__NEXT_PRIVATE_STANDALONE_CONFIG",
  "NEXT_DEPLOYMENT_ID",
])
  delete process.env[name];
await mkdir(".local", { recursive: true });
const random = () => randomBytes(24).toString("base64url");
try {
  await writeFile(".local/admin.txt", random(), { flag: "wx", mode: 0o600 });
} catch (e) {
  if (e.code !== "EEXIST") throw e;
}
const password = (await readFile(".local/admin.txt", "utf8")).trim();
const testing = process.argv.includes("--test");
const prod = process.argv.includes("--start");
const port = process.env.PORT || "3216";
const phone = phoneAccess({ prod, testing, port });
const db = await database(testing ? undefined : ".local/database");
const token = random();
const server = createServer(async (req, res) => {
  if (req.headers.authorization !== "Bearer " + token)
    return res.writeHead(403).end();
  try {
    let raw = "";
    for await (const c of req) raw += c;
    const { op, p } = JSON.parse(raw);
    const result =
      op === "phone" ? await phone.set(p.enabled) : await call(db, op, p);
    if (op === "admin") Object.assign(result, phone.status());
    if (op === "screen") result.phoneUrl = phone.status().phoneUrl;
    if (testing && op === "guest") result.testing = true;
    res.end(JSON.stringify(result));
  } catch (e) {
    console.error(e.message);
    res.writeHead(500).end();
  }
});
server.listen(0, "127.0.0.1", () => {
  const child = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      ...(prod ? ["start"] : ["dev", "--webpack"]),
      "-H",
      "127.0.0.1",
      "-p",
      port,
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        NODE_ENV: prod ? "production" : "development",
        REHEARSAL_PORT: String(server.address().port),
        REHEARSAL_TOKEN: token,
        ADMIN_PASSWORD: password,
        SESSION_SECRET: random(),
      },
    },
  );
  child.once("exit", async (code) => {
    await phone.set(false);
    server.close();
    await db.close();
    process.exit(code ?? 0);
  });
});
