/**
 * Reviewed Website Measurement Relay (Phase 3 module for vercel-site/src/metrics-relay.ts).
 *
 * Handles same-origin POST /api/metrics, POST /api/metrics/join, and POST /api/metrics/withdraw.
 * - Server-only env vars: WP_CRM_RELAY_URL and WP_CRM_RELAY_SECRET (never exposed to browser JS).
 * - Strips raw IPs, cookies, query strings, and unrecognized/PII fields before forwarding to CRM.
 * - Fails open for visitors when CRM is disabled or unreachable so forms and tel: links never break.
 * - ADR-001: First-party tel: click telemetry only; zero telephony/voice provider webhooks.
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import { readFileSync } from "node:fs";
import { z } from "zod";

export const MAX_PAYLOAD_BYTES = 32 * 1024; // 32 KiB hard cap (Spec Section 07)
export const MAX_BATCH_EVENTS = 20;
const RELAY_TIMEOUT_MS = 3000;
const RATE_WINDOW_MS = 60_000;
const METRICS_RATE_LIMIT = 120;
const JOIN_RATE_LIMIT = 20;

const PLACEMENTS = [
  "header",
  "hero",
  "sticky",
  "service",
  "contact",
  "footer",
  "form",
  "",
] as const;

const ACTIONS = [
  "call",
  "email",
  "sms",
  "estimate",
  "calculator",
  "visualizer",
  "coverage",
  "service",
  "contact",
  "process",
  "projects",
] as const;

const DEVICES = ["mobile", "tablet", "desktop"] as const;
const FORM_TYPES = ["estimate", "callback"] as const;
const AD_SIGNALS = ["", "google_ads", "microsoft_ads", "meta_ads"] as const;

const VALIDATION_ERROR_CODES = [
  "property_required",
  "services_required",
  "scope_required",
  "photos_pending",
  "city_required",
  "zip_invalid",
  "street_required",
  "name_required",
  "phone_invalid",
  "email_invalid",
  "consent_required",
  "unknown_validation",
] as const;

const SUBMIT_ERROR_CODES = [
  "validation_rejected",
  "photo_expired",
  "idempotency_conflict",
  "rate_limited",
  "service_unavailable",
  "network_timeout",
  "unknown_submit_error",
] as const;

const RFC3339_UTC_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;
const CANONICAL_PATH_RE = /^\/(?:[a-z0-9-]+\/)*$/;
const CAMPAIGN_SLUG_RE = /^[a-z0-9][a-z0-9._-]{0,119}$/;
const CONSENT_VERSION_RE = /^[a-z0-9._-]{1,40}$/;
const HOSTNAME_RE =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const PHONE_DIGITS_RE = /\d{10,}/;

function isValidRfc3339(value: string): boolean {
  if (!RFC3339_UTC_RE.test(value)) return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

function isSafeSlug(value: string, maxLen: number): boolean {
  if (value === "") return true;
  if (value.length > maxLen) return false;
  if (value.includes("@") || PHONE_DIGITS_RE.test(value)) return false;
  return CAMPAIGN_SLUG_RE.test(value);
}

function sanitizeReferrerHost(raw: string, siteHost: string): string {
  const lower = raw.trim().toLowerCase();
  if (!lower || lower.length > 255) return "";
  if (
    lower.includes("/") ||
    lower.includes("?") ||
    lower.includes("#") ||
    lower.includes("@") ||
    lower.includes(":")
  ) {
    return "";
  }
  if (!HOSTNAME_RE.test(lower)) return "";
  const normalizedSiteHost = siteHost.split(":")[0].toLowerCase();
  if (
    lower === normalizedSiteHost ||
    lower === "www." + normalizedSiteHost ||
    "www." + lower === normalizedSiteHost
  ) {
    return "";
  }
  return lower;
}

function loadKnownRoutes(): ReadonlySet<string> | undefined {
  try {
    const raw = JSON.parse(readFileSync("content/routes.json", "utf8")) as {
      path: string;
    }[];
    return new Set(raw.map((r) => r.path));
  } catch {
    return undefined;
  }
}

const defaultKnownRoutes = loadKnownRoutes();

function buildEventSchemas(knownPaths?: ReadonlySet<string>) {
  const canonicalPath = z
    .string()
    .max(255)
    .refine(
      (p) =>
        CANONICAL_PATH_RE.test(p) &&
        !p.includes("?") &&
        !p.includes("#") &&
        (!knownPaths || knownPaths.has(p)),
      "Unknown or malformed canonical path",
    );

  const utcTimestamp = z
    .string()
    .max(40)
    .refine(isValidRfc3339, "Invalid RFC 3339 timestamp");

  const consentVersion = z
    .string()
    .regex(CONSENT_VERSION_RE, "Invalid consent_version");

  const placement = z.enum(PLACEMENTS);
  const action = z.enum(ACTIONS);
  const device = z.enum(DEVICES);
  const formType = z.enum(FORM_TYPES);
  const stepNum = z.number().int().min(1).max(5);

  const base = {
    event_id: z.uuid(),
    session_id: z.uuid(),
    visitor_id: z.uuid(),
    occurred_at: utcTimestamp,
    path: canonicalPath,
    device,
    consent_version: consentVersion,
  };

  const pageViewEvent = z.strictObject({
    ...base,
    event: z.literal("page_view"),
    view_id: z.uuid(),
    landing_path: canonicalPath,
    referrer_host: z
      .string()
      .max(255)
      .refine((v) => v === "" || HOSTNAME_RE.test(v.toLowerCase()))
      .optional(),
    utm_source: z
      .string()
      .max(100)
      .refine((v) => isSafeSlug(v, 100))
      .optional(),
    utm_medium: z
      .string()
      .max(60)
      .refine((v) => isSafeSlug(v, 60))
      .optional(),
    utm_campaign: z
      .string()
      .max(120)
      .refine((v) => isSafeSlug(v, 120))
      .optional(),
    ad_signal: z.enum(AD_SIGNALS).optional(),
  });

  const engagedTimeEvent = z.strictObject({
    ...base,
    event: z.literal("engaged_time"),
    view_id: z.uuid(),
    interval_start: utcTimestamp,
    active_ms: z.number().int().min(1).max(15_000),
  });

  const ctaImpressionEvent = z.strictObject({
    ...base,
    event: z.literal("cta_impression"),
    view_id: z.uuid(),
    placement,
    action,
  });

  const clickEvent = (
    name: "phone_clicked" | "email_clicked" | "sms_clicked" | "cta_clicked",
  ) =>
    z.strictObject({
      ...base,
      event: z.literal(name),
      view_id: z.uuid().optional(),
      placement,
      action,
    });

  const formStartedEvent = z.strictObject({
    ...base,
    event: z.literal("estimate_form_started"),
    view_id: z.uuid().optional(),
    form_type: formType,
    step: stepNum.optional(),
    placement: placement.optional(),
  });

  const formStepEvent = z.strictObject({
    ...base,
    event: z.literal("estimate_step_completed"),
    view_id: z.uuid().optional(),
    form_type: formType,
    step: stepNum,
    placement: placement.optional(),
  });

  const formValidationErrorEvent = z.strictObject({
    ...base,
    event: z.literal("estimate_validation_error"),
    view_id: z.uuid().optional(),
    form_type: formType,
    step: stepNum,
    error_code: z.enum(VALIDATION_ERROR_CODES),
    placement: placement.optional(),
  });

  const formSubmitFailedEvent = z.strictObject({
    ...base,
    event: z.literal("form_submit_failed"),
    view_id: z.uuid().optional(),
    form_type: formType,
    step: stepNum.optional(),
    error_code: z.enum(SUBMIT_ERROR_CODES),
    placement: placement.optional(),
  });

  const toolEvent = (
    name:
      | "service_selected"
      | "estimator_started"
      | "estimator_completed"
      | "color_visualizer_started"
      | "color_saved"
      | "coverage_checked"
      | "gallery_comparison_used",
  ) =>
    z.strictObject({
      ...base,
      event: z.literal(name),
      view_id: z.uuid().optional(),
      placement: placement.optional(),
      action: action.optional(),
    });

  const measurementEvent = z.discriminatedUnion("event", [
    pageViewEvent,
    engagedTimeEvent,
    ctaImpressionEvent,
    clickEvent("phone_clicked"),
    clickEvent("email_clicked"),
    clickEvent("sms_clicked"),
    clickEvent("cta_clicked"),
    formStartedEvent,
    formStepEvent,
    formValidationErrorEvent,
    formSubmitFailedEvent,
    toolEvent("service_selected"),
    toolEvent("estimator_started"),
    toolEvent("estimator_completed"),
    toolEvent("color_visualizer_started"),
    toolEvent("color_saved"),
    toolEvent("coverage_checked"),
    toolEvent("gallery_comparison_used"),
  ]);

  return z.strictObject({
    schema_version: z.literal(1),
    events: z.array(measurementEvent).min(1).max(MAX_BATCH_EVENTS),
  });
}

const joinIssueSchema = z.strictObject({
  action: z.literal("issue").optional(),
  consent: z.literal(true),
  visitor_id: z.uuid(),
  session_id: z.uuid(),
  consent_version: z.string().regex(CONSENT_VERSION_RE),
});

const consentWithdrawSchema = z.strictObject({
  action: z.literal("withdraw"),
  visitor_id: z.uuid(),
  session_id: z.uuid().optional(),
});

const joinRouteSchema = z.union([joinIssueSchema, consentWithdrawSchema]);

const crmJoinResponseSchema = z.object({
  join_ref: z.uuid(),
  expires_at: z.string().refine(isValidRfc3339),
});

// shortcut: in-memory per-process limiter, configure Vercel WAF rate limiting before production scale
const rateLimits = new Map<string, { count: number; until: number }>();

function isRateLimited(ip: string, bucket: string, max: number): boolean {
  const now = Date.now();
  if (rateLimits.size > 500) {
    for (const [k, v] of rateLimits) if (v.until <= now) rateLimits.delete(k);
  }
  if (rateLimits.size >= 2000) {
    const oldest = rateLimits.keys().next().value;
    if (oldest !== undefined) rateLimits.delete(oldest);
  }
  const key = `${bucket}:${ip}`;
  const current = rateLimits.get(key);
  if (current && current.until > now) return ++current.count > max;
  rateLimits.delete(key);
  rateLimits.set(key, { count: 1, until: now + RATE_WINDOW_MS });
  return false;
}

class PayloadTooLargeError extends Error {}
class StreamInputError extends Error {}

async function readBoundedBytes(
  req: IncomingMessage,
  limit: number,
): Promise<Buffer> {
  const declared = Number(req.headers["content-length"]);
  if (Number.isFinite(declared) && declared > limit) {
    throw new PayloadTooLargeError();
  }
  let size = 0;
  const chunks: Buffer[] = [];
  const timer = setTimeout(() => req.destroy(new StreamInputError()), 10_000);
  try {
    for await (const chunk of req) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buf.length;
      if (size > limit) throw new PayloadTooLargeError();
      chunks.push(buf);
    }
  } finally {
    clearTimeout(timer);
  }
  return Buffer.concat(chunks);
}

const mediaType = (header?: string): string =>
  (header || "").split(";")[0].trim().toLowerCase();

export interface RelayConfig {
  relayUrl?: string;
  relaySecret?: string;
  allowedOrigins?: readonly string[];
  knownPaths?: ReadonlySet<string>;
  fetchImpl?: typeof fetch;
}

function readServerConfig(override?: RelayConfig) {
  const rawUrl = (
    override?.relayUrl ??
    process.env.WP_CRM_RELAY_URL ??
    ""
  ).trim();
  const relayUrl = rawUrl.replace(/\/+$/, "");
  const relaySecret = (
    override?.relaySecret ??
    process.env.WP_CRM_RELAY_SECRET ??
    ""
  ).trim();
  const knownPaths = override?.knownPaths ?? defaultKnownRoutes;
  const fetchImpl = override?.fetchImpl ?? fetch;
  return { relayUrl, relaySecret, knownPaths, fetchImpl };
}

function isOriginAllowed(
  req: IncomingMessage,
  url: URL,
  allowedOrigins?: readonly string[],
): boolean {
  const host = req.headers.host;
  if (!host || !/^[a-zA-Z0-9.-]+(:\d+)?$/.test(host) || host !== url.host) {
    return false;
  }
  const origin = req.headers.origin;
  if (!origin) return false;
  if (allowedOrigins && allowedOrigins.length > 0) {
    return allowedOrigins.includes(origin);
  }
  return origin === url.origin;
}

function respondJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  extra?: Record<string, string>,
): void {
  res
    .writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "private, no-store",
      ...extra,
    })
    .end(JSON.stringify(body));
}

async function postToCrm(
  fetchImpl: typeof fetch,
  relayUrl: string,
  relaySecret: string,
  endpointPath: string,
  payload: unknown,
  extraHeaders?: Record<string, string>,
): Promise<Response> {
  // Never forward visitor IP, cookies, Authorization, or raw Referer headers to CRM.
  return fetchImpl(`${relayUrl}${endpointPath}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      "X-WP-Relay-Secret": relaySecret,
      ...extraHeaders,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(RELAY_TIMEOUT_MS),
  });
}

/**
 * Same-origin relay handler for vercel-site measurement endpoints:
 * - POST /api/metrics
 * - POST /api/metrics/join (issue or withdraw)
 * - POST /api/metrics/withdraw
 */
export async function handleMetricsRelay(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  clientIp?: string,
  config?: RelayConfig,
): Promise<void> {
  const path = url.pathname.replace(/\/$/, "");
  if (
    path !== "/api/metrics" &&
    path !== "/api/metrics/join" &&
    path !== "/api/metrics/withdraw"
  ) {
    return respondJson(res, 404, { error: "Not found" });
  }
  if (req.method !== "POST") {
    return respondJson(res, 405, { error: "Method not allowed" });
  }
  if (!isOriginAllowed(req, url, config?.allowedOrigins)) {
    return respondJson(res, 403, { error: "Forbidden origin" });
  }
  if (mediaType(req.headers["content-type"]) !== "application/json") {
    return respondJson(res, 415, { error: "Use application/json" });
  }

  // Raw IP is used only in the short-lived rate-limit map and never forwarded or persisted.
  const rateLimitIp = clientIp || req.socket?.remoteAddress || "unknown";
  const isJoin = path !== "/api/metrics";
  if (
    isRateLimited(
      rateLimitIp,
      isJoin ? "join" : "metrics",
      isJoin ? JOIN_RATE_LIMIT : METRICS_RATE_LIMIT,
    )
  ) {
    return respondJson(
      res,
      429,
      { error: "Too many requests" },
      { "Retry-After": "60" },
    );
  }

  let parsedBody: unknown;
  try {
    const raw = await readBoundedBytes(req, MAX_PAYLOAD_BYTES);
    parsedBody = JSON.parse(raw.toString("utf8"));
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      return respondJson(res, 413, { error: "Payload exceeds 32 KiB limit" });
    }
    return respondJson(res, 400, { error: "Invalid JSON payload" });
  }

  const { relayUrl, relaySecret, knownPaths, fetchImpl } =
    readServerConfig(config);
  const relayConfigured = Boolean(relayUrl && relaySecret);

  if (path === "/api/metrics") {
    const batchSchema = buildEventSchemas(knownPaths);
    const validated = batchSchema.safeParse(parsedBody);
    if (!validated.success) {
      return respondJson(res, 400, { error: "Invalid measurement batch" });
    }

    const sanitizedBatch = {
      schema_version: 1 as const,
      events: validated.data.events.map((evt) => {
        if (evt.event !== "page_view") return evt;
        return {
          ...evt,
          referrer_host: evt.referrer_host
            ? sanitizeReferrerHost(evt.referrer_host, url.host)
            : "",
        };
      }),
    };

    if (!relayConfigured) {
      return respondJson(res, 202, {
        accepted: 0,
        duplicate: 0,
        rejected: 0,
        status: "relay_disabled",
      });
    }

    try {
      const clientUa = String(req.headers["user-agent"] || "").slice(0, 256);
      const upstream = await postToCrm(
        fetchImpl,
        relayUrl,
        relaySecret,
        "/api/v1/integrations/events/",
        sanitizedBatch,
        {
          "X-WP-Client-Host": url.hostname,
          ...(clientUa ? { "X-WP-Client-User-Agent": clientUa } : {}),
        },
      );
      if (upstream.ok) {
        const summary = await upstream.json().catch(() => ({
          accepted: sanitizedBatch.events.length,
          duplicate: 0,
          rejected: 0,
        }));
        return respondJson(res, 202, summary);
      }
      // Fail open for visitor UX if CRM is degraded or rejects upstream.
      return respondJson(res, 202, {
        accepted: 0,
        duplicate: 0,
        rejected: 0,
        status: "crm_unavailable",
      });
    } catch {
      return respondJson(res, 202, {
        accepted: 0,
        duplicate: 0,
        rejected: 0,
        status: "crm_unreachable",
      });
    }
  }

  if (path === "/api/metrics/withdraw") {
    const withdrawParsed = consentWithdrawSchema.safeParse({
      action: "withdraw",
      ...(typeof parsedBody === "object" && parsedBody !== null
        ? parsedBody
        : {}),
    });
    if (!withdrawParsed.success) {
      return respondJson(res, 400, { error: "Invalid withdrawal request" });
    }
    return forwardWithdrawal(
      res,
      relayConfigured,
      fetchImpl,
      relayUrl,
      relaySecret,
      withdrawParsed.data,
    );
  }

  const joinParsed = joinRouteSchema.safeParse(parsedBody);
  if (!joinParsed.success) {
    return respondJson(res, 400, { error: "Invalid join request" });
  }

  if (joinParsed.data.action === "withdraw") {
    return forwardWithdrawal(
      res,
      relayConfigured,
      fetchImpl,
      relayUrl,
      relaySecret,
      joinParsed.data,
    );
  }

  if (!relayConfigured) {
    return respondJson(res, 200, {
      measurementJoinRef: null,
      status: "relay_disabled",
    });
  }

  try {
    const upstream = await postToCrm(
      fetchImpl,
      relayUrl,
      relaySecret,
      "/api/v1/integrations/join-token/",
      {
        visitor_id: joinParsed.data.visitor_id,
        session_id: joinParsed.data.session_id,
        consent_version: joinParsed.data.consent_version,
      },
    );
    if (!upstream.ok) {
      return respondJson(res, 200, {
        measurementJoinRef: null,
        status: "crm_unavailable",
      });
    }
    const parsedJoin = crmJoinResponseSchema.safeParse(
      await upstream.json().catch(() => null),
    );
    if (!parsedJoin.success) {
      return respondJson(res, 200, {
        measurementJoinRef: null,
        status: "crm_invalid_response",
      });
    }
    return respondJson(res, 200, {
      measurementJoinRef: parsedJoin.data.join_ref,
      expiresAt: parsedJoin.data.expires_at,
    });
  } catch {
    return respondJson(res, 200, {
      measurementJoinRef: null,
      status: "crm_unreachable",
    });
  }
}

async function forwardWithdrawal(
  res: ServerResponse,
  relayConfigured: boolean,
  fetchImpl: typeof fetch,
  relayUrl: string,
  relaySecret: string,
  data: { visitor_id: string },
): Promise<void> {
  if (!relayConfigured) {
    return respondJson(res, 200, {
      withdrawn: true,
      status: "relay_disabled",
    });
  }
  try {
    await postToCrm(
      fetchImpl,
      relayUrl,
      relaySecret,
      "/api/v1/integrations/consent-withdraw/",
      {
        visitor_id: data.visitor_id,
      },
    );
  } catch {
    // Always succeed locally so browser clears identifiers immediately.
  }
  return respondJson(res, 200, { withdrawn: true });
}
