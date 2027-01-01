import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIR = path.resolve(ROOT_DIR, "dist", "client");
const SERVER_ENTRY = path.resolve(ROOT_DIR, "dist", "server", "server.js");
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".webmanifest": "application/manifest+json",
  ".xml": "application/xml; charset=utf-8",
  ".map": "application/json; charset=utf-8",
};

const { default: handler } = await import(SERVER_ENTRY);

function getProtocol(req) {
  const forwarded = req.headers["x-forwarded-proto"];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  if (raw) {
    const first = raw.split(",")[0].trim().toLowerCase();
    if (first === "https" || first === "http") return first;
  }
  return "http";
}

function getHost(req) {
  const forwarded = req.headers["x-forwarded-host"];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  const candidate = (raw ? raw.split(",")[0].trim() : req.headers.host) || `localhost:${PORT}`;
  return candidate.replace(/[^a-zA-Z0-9.:[\]-]/g, "") || `localhost:${PORT}`;
}

async function tryServeStatic(req, res, pathname) {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  if (pathname === "/" || pathname === "/index.html") return false;

  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad Request");
    return true;
  }

  const relative = decoded.replace(/^\/+/, "");
  if (!relative || relative.includes("\0")) return false;

  const filePath = path.resolve(CLIENT_DIR, relative);
  if (filePath !== CLIENT_DIR && !filePath.startsWith(CLIENT_DIR + path.sep)) {
    return false;
  }

  let fileStat;
  try {
    fileStat = await stat(filePath);
  } catch {
    return false;
  }
  if (!fileStat.isFile()) return false;

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const cacheControl = pathname.startsWith("/assets/")
    ? "public, max-age=31536000, immutable"
    : "public, max-age=3600";

  res.writeHead(200, {
    "Content-Type": contentType,
    "Content-Length": fileStat.size,
    "Cache-Control": cacheControl,
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Embedder-Policy": "credentialless",
  });

  if (req.method === "HEAD") {
    res.end();
    return true;
  }

  const stream = createReadStream(filePath);
  stream.on("error", () => {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
  stream.pipe(res);
  return true;
}

function toWebRequest(req, targetUrl) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) headers.append(key, item);
    } else {
      headers.set(key, value);
    }
  }

  const init = { method: req.method, headers };
  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = Readable.toWeb(req);
    init.duplex = "half";
  }

  return new Request(targetUrl, init);
}

async function sendWebResponse(req, res, webRes) {
  const setCookies = typeof webRes.headers.getSetCookie === "function" ? webRes.headers.getSetCookie() : [];
  for (const [key, value] of webRes.headers.entries()) {
    if (key.toLowerCase() === "set-cookie") continue;
    res.setHeader(key, value);
  }
  if (setCookies.length > 0) {
    res.setHeader("set-cookie", setCookies);
  }
  if (!res.hasHeader("Cross-Origin-Opener-Policy")) {
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  }
  if (!res.hasHeader("Cross-Origin-Embedder-Policy")) {
    res.setHeader("Cross-Origin-Embedder-Policy", "credentialless");
  }

  res.writeHead(webRes.status, webRes.statusText);

  if (req.method === "HEAD" || webRes.status === 204 || webRes.status === 304 || !webRes.body) {
    res.end();
    return;
  }

  await new Promise((resolve, reject) => {
    const nodeStream = Readable.fromWeb(webRes.body);
    nodeStream.on("error", reject);
    res.on("finish", resolve);
    res.on("close", resolve);
    nodeStream.pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const rawUrl = req.url || "/";
    const protocol = getProtocol(req);
    const host = getHost(req);
    const url = new URL(rawUrl, `${protocol}://${host}`);

    if (await tryServeStatic(req, res, url.pathname)) return;

    if (url.pathname === "/index.html") {
      url.pathname = "/";
    }

    const webReq = toWebRequest(req, url.href);
    const webRes = await handler.fetch(webReq);
    await sendWebResponse(req, res, webRes);
  } catch (error) {
    console.error("[server]", error);
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Internal Server Error");
    } else {
      res.end();
    }
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Sakina listening on http://${HOST}:${PORT}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
