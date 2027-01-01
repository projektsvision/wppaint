import { createServer } from "node:http";
import { gzip } from "node:zlib";
import { promisify } from "node:util";
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { api } from "./api.js";
import { handleMetricsRelay } from "./metrics-relay.js";
import * as local from "./store.js";
import { expirePhotos } from "./store.js";

const gzipAsync = promisify(gzip);

expirePhotos();
setInterval(expirePhotos, 900000).unref();

const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
  ".avif": "image/avif",
};

const redirects: Record<string, string> = {
  "/gallery/": "/projects/",
  "/about-us/": "/about/",
  "/faq/how-to-paint-exterior-walls-in-95-degree-inland-heat/":
    "/faq/can-you-paint-exterior-walls-in-95-degree-inland-heat/",
};

export const server = createServer(async (req, res) => {
  const host = "127.0.0.1:" + req.socket.localPort;
  if (process.env.WP_PUBLIC !== "1")
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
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
    const rawUrl = req.url || "";
    if (!rawUrl.startsWith("/") || rawUrl.startsWith("//")) {
      res.writeHead(400).end();
      return;
    }
    const url = new URL(rawUrl, "http://" + host);
    const path = url.pathname;
    if (path === "/api/metrics" || path.startsWith("/api/metrics/")) {
      await handleMetricsRelay(req, res, url);
      return;
    }
    if (path.startsWith("/api/")) {
      await api(req, res, url, local);
      return;
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405).end();
      return;
    }
    if (
      !/^\/(?:[a-z0-9-]+\/)*(?:[a-z0-9_-]+(?:\.[a-z0-9]+)?)?$/.test(path) ||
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
    const useGzip =
      compressible &&
      /(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers["accept-encoding"] || "");
    if (compressible) res.setHeader("Vary", "Accept-Encoding");
    if (useGzip) res.setHeader("Content-Encoding", "gzip");
    res
      .writeHead(200, { "Content-Type": mime })
      .end(useGzip ? await gzipAsync(bytes) : bytes);
  } catch {
    if (!res.headersSent)
      res.writeHead(404, { "Content-Type": types[".html"] });
    res.end(await readFile("dist/site/404.html").catch(() => "Page not found"));
  }
});

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  server.listen(4173, "127.0.0.1", () =>
    console.log("Private preview http://127.0.0.1:4173/"),
  );
