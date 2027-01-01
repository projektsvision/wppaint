import type { IncomingMessage, ServerResponse } from "node:http";
import { api } from "./api.js";
import { postgres } from "./postgres.js";
export default async function hosted(
  req: IncomingMessage,
  res: ServerResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  try {
    const host = req.headers.host;
    if (!host || !/^[a-zA-Z0-9.-]+(:\d+)?$/.test(host))
      return res.writeHead(400).end();
    const url = new URL("https://" + host + req.url);
    url.pathname = url.pathname.replace(/\/$/, "");
    if (url.pathname === "/api/[endpoint]") {
      const endpoint = url.searchParams.get("endpoint") || "";
      if (!/^[a-z]+$/.test(endpoint)) return res.writeHead(404).end();
      url.pathname = "/api/" + endpoint;
    }
    const ip = String(req.headers["x-vercel-forwarded-for"] || "")
      .split(",")[0]
      .trim();
    await api(req, res, url, postgres, ip);
  } catch {
    if (!res.headersSent)
      res.writeHead(503, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        error: "The service is unavailable. Call (760) 421-3216.",
      }),
    );
  }
}
