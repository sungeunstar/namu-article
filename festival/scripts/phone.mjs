import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { networkInterfaces } from "node:os";
import { once } from "node:events";

function address() {
  const addresses = Object.entries(networkInterfaces()).flatMap(
    ([name, entries]) =>
      entries
        .filter(
          ({ family, internal, address }) =>
            family === "IPv4" &&
            !internal &&
            /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(address) &&
            (process.env.PHONE_IP
              ? process.env.PHONE_IP === address
              : !/virtual|vEthernet|vmware|docker|WSL|hyper-v/i.test(name)),
        )
        .map((e) => e.address),
  );
  return addresses.length === 1 ? addresses[0] : undefined;
}

// Bind only on an operator's request. The Next server and DB stay on loopback.
export function phoneAccess({ testing, port, prod }) {
  const upstream = "http://127.0.0.1:" + port;
  let active,
    changing = false;
  function status() {
    return {
      phoneAvailable: prod && Boolean(active || testing || address()),
      phoneUrl: active?.url || "",
      phoneSeen: Boolean(active && Date.now() - active.lastGuest < 12000),
    };
  }
  async function set(enabled) {
    if (changing) return { error: "stale" };
    if (Boolean(active) === enabled) return { ok: true };
    changing = true;
    try {
      if (!enabled) {
        const { server } = active;
        active = undefined;
        server.close();
        server.closeAllConnections();
        return { ok: true };
      }
      const host = testing ? "127.0.0.1" : address();
      if (!prod || !host) return { error: "unavailable" };
      const invite = randomBytes(16).toString("base64url");
      const server = createServer(async (req, res) => {
        res.setHeader("Cache-Control", "private, no-store");
        res.setHeader("Referrer-Policy", "no-referrer");
        const deny = (code = 403) => res.writeHead(code).end();
        try {
          if (active?.server !== server || req.headers.host !== active.host)
            return deny();
          const path = req.url;
          if (req.method === "GET" && path === "/?join=" + invite) {
            res.setHeader(
              "Set-Cookie",
              "crossmas_guest=" + invite + "; HttpOnly; Path=/; SameSite=Lax",
            );
            return res.writeHead(303, { Location: "/" }).end();
          }
          if (
            !req.headers.cookie
              ?.split(/;\s*/)
              .includes("crossmas_guest=" + invite)
          )
            return deny();
          const guestView = path === "/api/live?view=guest";
          const options = {
            redirect: "error",
            signal: AbortSignal.timeout(10000),
          };
          if (req.method === "GET") {
            const asset =
              /^\/_next\/static\/[a-zA-Z0-9_./-]+\.(css|js|woff2?|png|svg)(\?[^#]*)?$/.test(
                path,
              ) && !path.includes("..");
            if (path !== "/" && !asset && !guestView) return deny(404);
          } else if (req.method === "POST" && path === "/api/live") {
            if (
              req.headers.origin !== "http://" + active.host ||
              req.headers["content-type"]?.split(";")[0] !== "application/json"
            )
              return deny();
            const chunks = [];
            let bytes = 0;
            for await (const chunk of req) {
              bytes += chunk.length;
              if (bytes > 4096) return deny(413);
              chunks.push(chunk);
            }
            let command;
            try {
              command = JSON.parse(Buffer.concat(chunks).toString("utf8"));
            } catch {
              return deny(400);
            }
            if (command?.op !== "send" && command?.op !== "react")
              return deny();
            options.body = JSON.stringify(command);
            options.method = "POST";
            options.headers = { "Content-Type": "application/json" };
          } else return deny(404);
          // Never pass through browser credentials, user-supplied headers or redirects.
          const response = await fetch(upstream + path, options);
          if (guestView && response.ok && active?.server === server)
            active.lastGuest = Date.now();
          const data = Buffer.from(await response.arrayBuffer());
          res.writeHead(response.status, {
            "Content-Type":
              response.headers.get("content-type") ||
              "application/octet-stream",
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
          });
          res.end(data);
        } catch {
          if (!res.headersSent) deny(503);
          else res.destroy();
        }
      });
      server.listen(testing ? 0 : 3218, host);
      await once(server, "listening");
      const authority = host + ":" + server.address().port;
      active = {
        server,
        host: authority,
        url: "http://" + authority + "/?join=" + invite,
        lastGuest: 0,
      };
      return { ok: true };
    } catch {
      return { error: "unavailable" };
    } finally {
      changing = false;
    }
  }
  return { status, set };
}
