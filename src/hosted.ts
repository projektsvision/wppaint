import { createHash, createHmac, randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { api, type Receipt, type Storage } from "./api.js";
import { handleMetricsRelay } from "./metrics-relay.js";
import { postgres } from "./postgres.js";

type LeadRecord = {
  kind?: string;
  name?: string;
  contactMethod?: string;
  phone?: string;
  email?: string;
  property?: string;
  services?: string[];
  location?: string;
  city?: string;
  zip?: string;
  street?: string;
  scope?: string;
  notes?: string;
  timeline?: string;
  preferredTime?: string;
  request?: string;
  source?: string;
  service?: string;
  calculation?: { summary?: string; result?: string };
  consentVersion?: string;
  measurementJoinRef?: string;
};

const propertyNames: Record<string, string> = {
  home: "House",
  condo: "Condominium",
  office: "Commercial property",
  community: "HOA / multifamily community",
};

const escHtml = (v: string) =>
  v
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

const oneLine = (v: string) => v.replace(/[\r\n]+/g, " ").trim();

const isAllowedEndpoint = (raw: string) => {
  try {
    const parsed = new URL(raw);
    return (
      parsed.protocol === "https:" ||
      (parsed.protocol === "http:" &&
        (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost"))
    );
  } catch {
    return false;
  }
};

function leadRows(leadId: string, lead: LeadRecord): [string, string][] {
  const kindLabel =
    lead.kind === "callback" ? "Callback request" : "Estimate request";
  const locationText =
    lead.location ||
    [lead.street, lead.city, lead.zip].filter(Boolean).join(", ");
  const rows: [string, string][] = [
    ["Reference", leadId],
    ["Type", kindLabel],
    ["Name", lead.name || ""],
    ["Preferred contact", lead.contactMethod === "email" ? "Email" : "Phone"],
    ["Phone", lead.phone || ""],
    ["Email", lead.email || ""],
    ["Services", (lead.services || []).join(", ")],
    ["Property", (lead.property && propertyNames[lead.property]) || ""],
    ["Location", locationText],
    ["Notes", lead.notes || ""],
    ["Scope", lead.scope || ""],
    ["Timing", lead.timeline || ""],
    ["Preferred time", lead.preferredTime || ""],
    ["Planner summary", lead.calculation?.summary || ""],
    ["Planner output", lead.calculation?.result || ""],
    ["Source page", lead.source || ""],
    ["Service page", lead.service || ""],
    ["Consent", lead.consentVersion || "inquiry-v1"],
  ];
  return rows.filter(([, value]) => Boolean(value));
}

function formatEmail(leadId: string, lead: LeadRecord) {
  const isCallback = lead.kind === "callback";
  const shortRef = leadId.slice(0, 8);
  const subjectPart = isCallback
    ? `Callback request — ${oneLine(lead.name || "Website visitor")}`
    : `Estimate request — ${oneLine((lead.services || []).join(", ") || "Painting")}`;
  const subject = `[West Pacific] ${subjectPart} (${shortRef})`.slice(0, 160);
  const rows = leadRows(leadId, lead);
  const text = rows.map(([k, v]) => `${k}: ${v}`).join("\n");
  const html = `<!doctype html><html><body><h2>${escHtml(
    isCallback ? "New callback request" : "New estimate request",
  )}</h2><table>${rows
    .map(
      ([k, v]) =>
        `<tr><th align="left" valign="top" style="padding:4px 12px 4px 0">${escHtml(k)}</th><td style="padding:4px 0;white-space:pre-wrap">${escHtml(v)}</td></tr>`,
    )
    .join("")}</table></body></html>`;
  return { subject, text, html };
}

async function sendResend(
  key: string,
  leadId: string,
  lead: LeadRecord,
  apiKey: string,
) {
  const endpoint = (
    process.env.WP_RESEND_API_URL || "https://api.resend.com/emails"
  ).trim();
  if (!isAllowedEndpoint(endpoint)) throw Error("Invalid email endpoint");

  const configuredTo = (process.env.WP_LEAD_TO || "info@wppaint.com").trim();
  const to = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configuredTo)
    ? configuredTo
    : "info@wppaint.com";
  const from = oneLine(
    process.env.WP_LEAD_FROM || "West Pacific Website <leads@wppaint.com>",
  );
  const { subject, text, html } = formatEmail(leadId, lead);

  const body: Record<string, unknown> = {
    from,
    to: [to],
    subject,
    text,
    html,
  };
  if (
    lead.contactMethod === "email" &&
    lead.email &&
    /^[^\s@\r\n]+@[^\s@\r\n]+\.[^\s@\r\n]+$/.test(lead.email)
  ) {
    body.reply_to = lead.email;
  }

  const resp = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": key,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
  if (resp.status !== 200 && resp.status !== 201) {
    throw Error(`Resend rejected delivery (${resp.status})`);
  }
  const data = (await resp.json().catch(() => null)) as { id?: unknown } | null;
  if (!data || typeof data.id !== "string" || !data.id) {
    throw Error("Resend response missing message id");
  }
}

async function sendWebhook(
  key: string,
  leadId: string,
  lead: LeadRecord,
  webhookUrl: string,
) {
  if (!isAllowedEndpoint(webhookUrl)) throw Error("Invalid webhook URL");
  const body = JSON.stringify({
    leadId,
    receivedAt: new Date().toISOString(),
    lead,
  });
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Idempotency-Key": key,
  };
  const secret = (process.env.WP_LEAD_WEBHOOK_SECRET || "").trim();
  if (secret) {
    headers.Authorization = `Bearer ${secret}`;
    headers["X-WP-Signature-256"] =
      "sha256=" + createHmac("sha256", secret).update(body).digest("hex");
  }
  const resp = await fetch(webhookUrl, {
    method: "POST",
    headers,
    body,
    signal: AbortSignal.timeout(12000),
  });
  if (!resp.ok) {
    throw Error(`Webhook rejected delivery (${resp.status})`);
  }
}

// shortcut: in-memory idempotency cache resets on serverless cold start; configure WP_DATABASE_URL for cross-instance replay durability
const recent = new Map<
  string,
  { leadId: string; hash: string; until: number }
>();
const inflight = new Map<string, { hash: string; promise: Promise<Receipt> }>();

function hashPayload(payload: object) {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

function pruneRecent(now: number) {
  if (recent.size > 500) {
    for (const [k, v] of recent) if (v.until <= now) recent.delete(k);
  }
  if (recent.size >= 2000) {
    const oldest = recent.keys().next().value;
    if (oldest !== undefined) recent.delete(oldest);
  }
}

function directDeliveryStore(
  transport: "resend" | "webhook" | "resend+webhook",
  deliver: (key: string, leadId: string, lead: LeadRecord) => Promise<void>,
): Storage {
  return {
    async savePhoto() {
      throw Error("Photo storage is not configured");
    },
    async removePhoto() {
      throw Error("Photo storage is not configured");
    },
    async receive(key, payload, photos) {
      if (photos.length) return { error: "photo" };
      const now = Date.now();
      const hash = hashPayload(payload);
      const cached = recent.get(key);
      if (cached && cached.until > now) {
        return cached.hash === hash
          ? { leadId: cached.leadId, replay: true }
          : { error: "changed" };
      }
      const pending = inflight.get(key);
      if (pending) {
        if (pending.hash !== hash) return { error: "changed" };
        const result = await pending.promise;
        return result.leadId ? { leadId: result.leadId, replay: true } : result;
      }

      const lead = payload as LeadRecord;
      const leadId = randomUUID();
      const promise = (async (): Promise<Receipt> => {
        await deliver(key, leadId, lead);
        pruneRecent(Date.now());
        recent.set(key, { leadId, hash, until: Date.now() + 3600000 });
        console.info(
          JSON.stringify({
            event: "lead_delivered",
            leadId,
            kind: lead.kind || "estimate",
            transport,
            status: "confirmed",
          }),
        );
        return { leadId, replay: false };
      })();

      inflight.set(key, { hash, promise });
      try {
        return await promise;
      } finally {
        inflight.delete(key);
      }
    },
  };
}

function resolveStorage(): Storage | undefined {
  const resendKey = (process.env.WP_RESEND_API_KEY || "").trim();
  const webhookUrl = (process.env.WP_LEAD_WEBHOOK_URL || "").trim();

  const db = postgres;
  if (db) {
    if (!resendKey && !webhookUrl) return db;
    const transport =
      resendKey && webhookUrl
        ? "resend+webhook"
        : resendKey
          ? "resend"
          : "webhook";
    return {
      savePhoto: (image) => db.savePhoto(image),
      removePhoto: (id) => db.removePhoto(id),
      async receive(key, payload, photos) {
        const receipt = await db.receive(key, payload, photos);
        if (receipt.error || receipt.replay || !receipt.leadId) return receipt;
        const lead = payload as LeadRecord;
        try {
          const tasks: Promise<void>[] = [];
          if (webhookUrl) {
            tasks.push(sendWebhook(key, receipt.leadId, lead, webhookUrl));
          }
          if (resendKey) {
            tasks.push(sendResend(key, receipt.leadId, lead, resendKey));
          }
          await Promise.all(tasks);
          await db.markDelivered(receipt.leadId).catch(() => {});
          console.info(
            JSON.stringify({
              event: "lead_delivered",
              leadId: receipt.leadId,
              kind: lead.kind || "estimate",
              transport,
              status: "confirmed",
            }),
          );
        } catch {
          await db.markDeliveryFailed(receipt.leadId).catch(() => {});
          console.warn(
            JSON.stringify({
              event: "lead_queued",
              leadId: receipt.leadId,
              kind: lead.kind || "estimate",
              transport,
              status: "outbox_retry",
            }),
          );
        }
        return receipt;
      },
    };
  }

  if (resendKey && webhookUrl) {
    return directDeliveryStore("resend+webhook", async (key, leadId, lead) => {
      const [webhookRes, resendRes] = await Promise.allSettled([
        sendWebhook(key, leadId, lead, webhookUrl),
        sendResend(key, leadId, lead, resendKey),
      ]);
      if (webhookRes.status === "rejected" && resendRes.status === "rejected") {
        throw webhookRes.reason;
      }
      if (webhookRes.status === "rejected") {
        console.warn(
          JSON.stringify({
            event: "lead_partial_delivery",
            leadId,
            kind: lead.kind || "estimate",
            delivered: "resend",
            failed: "webhook",
          }),
        );
      } else if (resendRes.status === "rejected") {
        console.warn(
          JSON.stringify({
            event: "lead_partial_delivery",
            leadId,
            kind: lead.kind || "estimate",
            delivered: "webhook",
            failed: "resend",
          }),
        );
      }
    });
  }

  if (resendKey) {
    return directDeliveryStore("resend", (key, leadId, lead) =>
      sendResend(key, leadId, lead, resendKey),
    );
  }

  if (webhookUrl) {
    return directDeliveryStore("webhook", (key, leadId, lead) =>
      sendWebhook(key, leadId, lead, webhookUrl),
    );
  }

  return undefined;
}

export default async function hosted(
  req: IncomingMessage,
  res: ServerResponse,
) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Strict-Transport-Security",
    "max-age=63072000; includeSubDomains; preload",
  );
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  );
  try {
    const host = req.headers.host;
    const rawUrl = req.url || "";
    if (
      !host ||
      !/^[a-zA-Z0-9.-]+(:\d+)?$/.test(host) ||
      !rawUrl.startsWith("/") ||
      rawUrl.startsWith("//")
    )
      return res.writeHead(400).end();
    const url = new URL("https://" + host + rawUrl);
    url.pathname = url.pathname.replace(/\/$/, "");
    if (url.pathname === "/api/[endpoint]") {
      const endpoint = url.searchParams.get("endpoint") || "";
      if (!/^[a-z]+$/.test(endpoint)) return res.writeHead(404).end();
      url.pathname = "/api/" + endpoint;
    }
    const ip = String(req.headers["x-vercel-forwarded-for"] || "")
      .split(",")[0]
      .trim();
    if (
      url.pathname === "/api/metrics" ||
      url.pathname.startsWith("/api/metrics/")
    ) {
      await handleMetricsRelay(req, res, url, ip);
      return;
    }
    await api(req, res, url, resolveStorage(), ip);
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
