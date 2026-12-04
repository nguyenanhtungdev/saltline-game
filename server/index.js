import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { WebSocketServer } from "ws";
import { ProfileStore } from "./profileStore.js";
import { Matchmaker } from "./matchmaker.js";

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".glb": "model/gltf-binary",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};
export function createMultiplayerServer({
  database = process.env.DATABASE_PATH || "data/saltline.sqlite",
  dist = resolve("dist"),
  rules,
  origins = process.env.ALLOWED_ORIGINS?.split(",") || [],
} = {}) {
  const profiles = new ProfileStore(database),
    matcher = new Matchmaker(profiles, { rules }),
    limits = new Map();
  const respond = (res, status, value) => {
    res.writeHead(status, {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    });
    res.end(JSON.stringify(value));
  };
  const allowedOrigin = (req) =>
    !req.headers.origin ||
    origins.includes(req.headers.origin) ||
    (() => {
      try {
        return new URL(req.headers.origin).host === req.headers.host;
      } catch {
        return false;
      }
    })();
  const body = async (req) => {
    let content = "";
    for await (const chunk of req) {
      content += chunk;
      if (content.length > 2048)
        throw Object.assign(Error("Yêu cầu quá lớn."), { status: 413 });
    }
    try {
      return JSON.parse(content);
    } catch {
      throw Object.assign(Error("Dữ liệu gửi lên không hợp lệ."), {
        status: 400,
      });
    }
  };
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      if (url.pathname.startsWith("/api/")) {
        if (!allowedOrigin(req))
          return respond(res, 403, {
            error: "Kết nối từ địa chỉ này không được phép.",
          });
        if (url.pathname === "/api/health" && req.method === "GET")
          return respond(res, 200, {
            ok: true,
            players: matcher.peers.size,
            queued: matcher.queue.length,
          });
        if (url.pathname === "/api/profiles" && req.method === "POST") {
          const ip = req.socket.remoteAddress,
            now = Date.now(),
            bucket = limits.get(ip) || { count: 0, start: now };
          if (now - bucket.start > 60000) {
            bucket.count = 0;
            bucket.start = now;
          }
          if (++bucket.count > 30)
            return respond(res, 429, {
              error: "Tạo hồ sơ quá nhanh. Vui lòng đợi một phút.",
            });
          limits.set(ip, bucket);
          return respond(res, 201, profiles.create(await body(req)));
        }
        const token = req.headers.authorization?.replace(/^Bearer /, ""),
          id = profiles.authenticate(token);
        if (!id)
          return respond(res, 401, {
            error: "Hồ sơ không hợp lệ. Hãy tạo hoặc kết nối lại hồ sơ.",
          });
        if (url.pathname === "/api/profile" && req.method === "GET")
          return respond(res, 200, { profile: profiles.get(id) });
        if (url.pathname === "/api/profile" && req.method === "PATCH") {
          const peer = matcher.peers.get(id);
          if (peer?.queued || peer?.room)
            return respond(res, 409, {
              error: "Hãy rời hàng chờ hoặc trận trước khi sửa hồ sơ.",
            });
          return respond(res, 200, {
            profile: profiles.update(id, await body(req)),
          });
        }
        return respond(res, 404, {
          error: "Không tìm thấy chức năng được yêu cầu.",
        });
      }
      if (!["GET", "HEAD"].includes(req.method))
        return respond(res, 405, { error: "Yêu cầu không được hỗ trợ." });
      const pathname = decodeURIComponent(url.pathname),
        file = resolve(dist, `.${pathname === "/" ? "/index.html" : pathname}`);
      if (file !== dist && !file.startsWith(dist + sep))
        return respond(res, 403, { error: "Bạn không có quyền truy cập." });
      const data = await readFile(file).catch(() => null);
      if (!data)
        return respond(res, 404, {
          error: "Không thể tải trò chơi. Vui lòng thử lại sau.",
        });
      res.writeHead(200, {
        "content-type": mime[extname(file)] || "application/octet-stream",
        "x-content-type-options": "nosniff",
      });
      res.end(req.method === "HEAD" ? undefined : data);
    } catch (error) {
      respond(res, error.status || 500, {
        error: error.status
          ? error.message
          : "Máy chủ không thể xử lý yêu cầu.",
      });
      if (!error.status) console.error(error);
    }
  });
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 8192,
    maxFragments: 32,
    maxBufferedChunks: 32,
    perMessageDeflate: false,
  });
  server.on("upgrade", (req, socket, head) => {
    if (req.url !== "/socket" || !allowedOrigin(req)) {
      socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) =>
      wss.emit("connection", ws, req),
    );
  });
  wss.on("connection", (ws) => {
    let peer = null,
      budget = 100,
      last = Date.now(),
      alive = true;
    const timeout = setTimeout(
      () => ws.close(4001, "Authentication required"),
      5000,
    );
    ws.on("pong", () => {
      alive = true;
    });
    ws.on("error", () => {});
    const heartbeat = setInterval(() => {
      if (!alive) {
        ws.terminate();
        return;
      }
      alive = false;
      ws.ping();
    }, 15000);
    ws.on("message", (data, isBinary) => {
      const now = Date.now();
      budget = Math.min(100, budget + (now - last) * 0.08);
      last = now;
      if (isBinary || --budget < 0) {
        ws.close(4008, "Too many messages");
        return;
      }
      let message;
      try {
        message = JSON.parse(data.toString());
      } catch {
        ws.close(4002, "Invalid JSON");
        return;
      }
      if (!peer) {
        if (message?.type !== "authenticate") {
          ws.close(4001, "Authentication required");
          return;
        }
        const id = profiles.authenticate(message.token);
        if (!id) {
          ws.close(4001, "Invalid profile");
          return;
        }
        if (matcher.peers.has(id)) {
          ws.close(4009, "Profile already connected");
          return;
        }
        clearTimeout(timeout);
        peer = matcher.connect(id, (value) => {
          if (ws.readyState === 1) {
            if (ws.bufferedAmount > 262144)
              ws.close(4008, "Connection too slow");
            else ws.send(JSON.stringify(value));
          }
        });
      } else {
        try {
          matcher.handle(peer, message);
        } catch (error) {
          console.error("Match action failed", error);
          ws.close(1011, "Server error");
        }
      }
    });
    ws.on("close", () => {
      clearTimeout(timeout);
      clearInterval(heartbeat);
      if (peer) matcher.disconnect(peer);
    });
  });
  const tick = setInterval(() => {
    try {
      matcher.tick();
    } catch (error) {
      console.error("Match tick failed", error);
    }
  }, 50);
  const prune = setInterval(() => {
    for (const [key, b] of limits)
      if (Date.now() - b.start > 120000) limits.delete(key);
  }, 60000);
  let closing = null;
  return {
    server,
    wss,
    profiles,
    matcher,
    close() {
      closing ||= (async () => {
        clearInterval(tick);
        clearInterval(prune);
        for (const ws of wss.clients) ws.terminate();
        await new Promise((r) => wss.close(r));
        await new Promise((r) => server.close(r));
        profiles.close();
      })();
      return closing;
    },
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const app = createMultiplayerServer(),
    port = Number(process.env.PORT || 5182),
    host = process.env.HOST || "127.0.0.1";
  app.server.listen(port, host, () =>
    console.log(`Saltline multiplayer: http://${host}:${port}`),
  );
  app.server.on("error", (error) => {
    console.error(error.message);
    process.exitCode = 1;
    void app.close();
  });
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => void app.close().then(() => process.exit()));
}
