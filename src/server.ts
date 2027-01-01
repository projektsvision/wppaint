import { createServer } from "node:http";
import { gzipSync } from "node:zlib";
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { api } from "./api.js";
import * as local from "./store.js";
import { expirePhotos } from "./store.js";
expirePhotos();
setInterval(expirePhotos, 900000).unref();
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".xml": "application/xml",
  ".txt": "text/plain",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
};
const redirects: Record<string, string> = {
  "/gallery/": "/projects/",
  "/about-us/": "/about/",
};
export const server = createServer(async (req, res) => {
  const host = "127.0.0.1:" + req.socket.localPort;
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; img-src 'self' blob: data:",
  );
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.headers.host !== host) {
      res.writeHead(403).end();
      return;
    }
    const url = new URL(req.url!, "http://" + host);
    const path = url.pathname;
    if (path.startsWith("/api/")) {
      await api(req, res, url, local);
      return;
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405).end();
      return;
    }
    if (
      !/^\/(?:[a-z0-9-]+\/)*(?:[a-z0-9-]+(?:\.[a-z0-9]+)?)?$/.test(path) ||
      path.endsWith(".html")
    )
      throw Error();
    const canonical = path.endsWith("/") || extname(path) ? path : path + "/";
    const target = redirects[canonical] || canonical;
    const file = target.endsWith("/") ? target + "index.html" : target;
    const mime = types[extname(file)];
    if (!mime) throw Error();
    const bytes = await readFile(resolve("dist/site", "." + file));
    if (target !== path) {
      res.writeHead(301, { Location: target + url.search }).end();
      return;
    }
    const compressible = mime.startsWith("text/") || mime === "image/svg+xml";
    const gzip =
      compressible &&
      /(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers["accept-encoding"] || "");
    if (compressible) res.setHeader("Vary", "Accept-Encoding");
    if (gzip) res.setHeader("Content-Encoding", "gzip");
    res
      .writeHead(200, { "Content-Type": mime })
      .end(gzip ? gzipSync(bytes) : bytes);
  } catch {
    res
      .writeHead(404, { "Content-Type": types[".html"] })
      .end(await readFile("dist/site/404.html").catch(() => "Page not found"));
  }
});
if (import.meta.url === pathToFileURL(process.argv[1]).href)
  server.listen(4173, "127.0.0.1", () =>
    console.log("Private preview http://127.0.0.1:4173/"),
  );
