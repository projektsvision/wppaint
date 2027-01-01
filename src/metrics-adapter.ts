/**
 * First-Party Website Measurement Adapter
 * (Phase 3 module for vercel-site/src/metrics-adapter.ts).
 *
 * Attaches to window.westPacificMetrics, preserves existing EventName events from
 * vercel-site/src/events.ts, and adds page_view, engaged_time, cta_impression, cta_clicked,
 * sms_clicked, and form_submit_failed.
 *
 * Privacy & Safety Guarantees:
 * - Zero CRM tokens or private URLs in browser code; posts only to same-origin /api/metrics
 *   and /api/metrics/join.
 * - Strictly honors DNT, GPC (navigator.globalPrivacyControl === true), and explicit
 *   withdrawConsent() opt-out; clears all identifiers immediately on withdrawal.
 * - Single activation UUID (event_id) per click prevents double-counting tel: clicks.
 * - Never captures typed inputs, phone numbers, email addresses, filenames, or raw query strings.
 * - Measurement failure or network outage never blocks navigation, tel: links, or form submission.
 */

export type LegacyEventName =
  | "service_selected"
  | "estimator_started"
  | "estimator_completed"
  | "color_visualizer_started"
  | "color_saved"
  | "coverage_checked"
  | "estimate_form_started"
  | "estimate_step_completed"
  | "estimate_validation_error"
  | "phone_clicked"
  | "email_clicked"
  | "gallery_comparison_used";

export type AddedEventName =
  | "page_view"
  | "engaged_time"
  | "cta_impression"
  | "cta_clicked"
  | "sms_clicked"
  | "form_submit_failed";

// Client-only legacy events from events.ts/form.ts that are not forwarded to CRM measurement
// (verified conversions are exclusively recorded server-side from wp_leads + measurementJoinRef).
export type IgnoredLegacyEventName =
  "estimate_accepted" | "callback_accepted" | "tool_handoff";

export type MeasurementEventName = LegacyEventName | AddedEventName;

export type Placement =
  "header" | "hero" | "sticky" | "service" | "contact" | "footer" | "form" | "";

export type ActionName =
  | "call"
  | "email"
  | "sms"
  | "estimate"
  | "calculator"
  | "visualizer"
  | "coverage"
  | "service"
  | "contact"
  | "process"
  | "projects";

export type DeviceClass = "mobile" | "tablet" | "desktop";
export type FormType = "estimate" | "callback";
export type AdSignal = "" | "google_ads" | "microsoft_ads" | "meta_ads";

export type ValidationErrorCode =
  | "property_required"
  | "services_required"
  | "scope_required"
  | "photos_pending"
  | "city_required"
  | "zip_invalid"
  | "street_required"
  | "name_required"
  | "phone_invalid"
  | "email_invalid"
  | "consent_required"
  | "unknown_validation";

export type SubmitErrorCode =
  | "validation_rejected"
  | "photo_expired"
  | "idempotency_conflict"
  | "rate_limited"
  | "service_unavailable"
  | "network_timeout"
  | "unknown_submit_error";

export interface LegacySendDetail {
  event: MeasurementEventName | IgnoredLegacyEventName;
  path: string;
  category?: string | undefined;
  step?: number | undefined;
  event_id?: string | undefined;
  placement?: Placement | undefined;
  action?: ActionName | undefined;
  form_type?: FormType | undefined;
  error_code?: ValidationErrorCode | SubmitErrorCode | undefined;
}

export interface InitWestPacificMetricsOptions {
  autoGrantFirstParty?: boolean;
  consentVersion?: string;
}

export interface WestPacificMetricsAdapter {
  readonly consent: boolean;
  readonly consentVersion: string;
  send: (detail: LegacySendDetail) => void;
  grantConsent: (version?: string) => boolean;
  withdrawConsent: () => Promise<void>;
  getJoinRef: () => Promise<string | null>;
  trackFormFailure: (
    formType: FormType,
    errorCode: SubmitErrorCode,
    step?: number,
  ) => void;
  flush: (useBeacon?: boolean) => void;
}

interface PersistedState {
  consent: true;
  consentVersion: string;
  visitorId: string;
  sessionId: string;
  lastActivityAt: number;
  landingPath: string;
}

interface CachedJoinRef {
  ref: string;
  sessionId: string;
  expiresAtMs: number;
}

interface BaseWireEvent {
  event_id: string;
  session_id: string;
  visitor_id: string;
  occurred_at: string;
  path: string;
  device: DeviceClass;
  consent_version: string;
}

type WireEvent =
  | (BaseWireEvent & {
      event: "page_view";
      view_id: string;
      landing_path: string;
      referrer_host?: string;
      utm_source?: string;
      utm_medium?: string;
      utm_campaign?: string;
      ad_signal?: AdSignal;
    })
  | (BaseWireEvent & {
      event: "engaged_time";
      view_id: string;
      interval_start: string;
      active_ms: number;
    })
  | (BaseWireEvent & {
      event: "cta_impression";
      view_id: string;
      placement: Placement;
      action: ActionName;
    })
  | (BaseWireEvent & {
      event: "phone_clicked" | "email_clicked" | "sms_clicked" | "cta_clicked";
      view_id?: string;
      placement: Placement;
      action: ActionName;
    })
  | (BaseWireEvent & {
      event: "estimate_form_started";
      view_id?: string;
      form_type: FormType;
      step?: number;
      placement?: Placement;
    })
  | (BaseWireEvent & {
      event: "estimate_step_completed";
      view_id?: string;
      form_type: FormType;
      step: number;
      placement?: Placement;
    })
  | (BaseWireEvent & {
      event: "estimate_validation_error";
      view_id?: string;
      form_type: FormType;
      step: number;
      error_code: ValidationErrorCode;
      placement?: Placement;
    })
  | (BaseWireEvent & {
      event: "form_submit_failed";
      view_id?: string;
      form_type: FormType;
      step?: number;
      error_code: SubmitErrorCode;
      placement?: Placement;
    })
  | (BaseWireEvent & {
      event:
        | "service_selected"
        | "estimator_started"
        | "estimator_completed"
        | "color_visualizer_started"
        | "color_saved"
        | "coverage_checked"
        | "gallery_comparison_used";
      view_id?: string;
      placement?: Placement;
      action?: ActionName;
    });

declare global {
  interface Navigator {
    globalPrivacyControl?: boolean;
  }
  interface Window {
    doNotTrack?: string;
    __wpMetricsInitialized?: boolean;
  }
}

const STORAGE_KEY = "wp_metrics_v1";
const OPT_OUT_KEY = "wp_metrics_optout_v1";
const METRICS_ENDPOINT = "/api/metrics/";
const JOIN_ENDPOINT = "/api/metrics/join/";
const DEFAULT_CONSENT_VERSION = "measurement-v1";
const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30-minute inactivity renewal
const ENGAGED_CHECKPOINT_MS = 15_000; // 15-second visible active-time checkpoints
const IDLE_TIMEOUT_MS = 60_000; // 60-second idle pause
const FLUSH_DEBOUNCE_MS = 5_000;
const JOIN_TIMEOUT_MS = 2_000;
const MAX_BATCH_EVENTS = 20;
const MAX_PAYLOAD_BYTES = 32 * 1024; // 32 KiB cap
const VALID_PLACEMENTS = new Set<Placement>([
  "header",
  "hero",
  "sticky",
  "service",
  "contact",
  "footer",
  "form",
  "",
]);
const CATEGORY_TO_VALIDATION_CODE: Record<string, ValidationErrorCode> = {
  type: "property_required",
  property: "property_required",
  work: "services_required",
  services: "services_required",
  scope: "scope_required",
  notes: "scope_required",
  photos: "photos_pending",
  city: "city_required",
  location: "city_required",
  zip: "zip_invalid",
  street: "street_required",
  name: "name_required",
  phone: "phone_invalid",
  email: "email_invalid",
  consent: "consent_required",
};
const CAMPAIGN_SLUG_RE = /^[a-z0-9][a-z0-9._-]{0,119}$/;
const PHONE_DIGITS_RE = /\d{10,}/;
const HOSTNAME_RE =
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

let activeAdapter: WestPacificMetricsAdapter | null = null;

function newUuid(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => {
    const n = Number(c);
    const bytes = new Uint8Array(1);
    crypto.getRandomValues(bytes);
    return (n ^ ((bytes[0] ?? 0) & (15 >> (n / 4)))).toString(16);
  });
}

export function hasPrivacySignal(): boolean {
  try {
    if (navigator.globalPrivacyControl === true) return true;
    if (navigator.doNotTrack === "1" || window.doNotTrack === "1") return true;
  } catch {
    return false;
  }
  return false;
}

function isOptedOut(): boolean {
  try {
    return localStorage.getItem(OPT_OUT_KEY) === "1";
  } catch {
    return false;
  }
}

function setOptedOut(optedOut: boolean): void {
  try {
    if (optedOut) localStorage.setItem(OPT_OUT_KEY, "1");
    else localStorage.removeItem(OPT_OUT_KEY);
  } catch {
    // Ignore storage access errors in private browsing modes.
  }
}

function getCanonicalPath(): string | null {
  try {
    const link = document.querySelector<HTMLLinkElement>("link[rel=canonical]");
    if (link?.href) {
      return normalizePath(new URL(link.href, location.origin).pathname);
    }
  } catch {
    return null;
  }
  return null;
}

function normalizePath(raw: string): string {
  const clean = raw.split("?")[0]?.split("#")[0]?.toLowerCase() ?? "/";
  if (!clean.startsWith("/")) return "/";
  return clean.endsWith("/") ? clean : `${clean}/`;
}

function detectDevice(): DeviceClass {
  const w = window.innerWidth || 1024;
  if (w <= 767) return "mobile";
  if (w <= 1024) return "tablet";
  return "desktop";
}

function detectFormType(): FormType {
  const inquiry = document.getElementById("inquiry");
  return inquiry?.dataset.quick === "yes" ? "callback" : "estimate";
}

function sanitizeCampaignParam(raw: string | null, maxLen: number): string {
  if (!raw) return "";
  const slug = raw.trim().toLowerCase().slice(0, maxLen);
  if (!slug || slug.includes("@") || PHONE_DIGITS_RE.test(slug)) return "";
  return CAMPAIGN_SLUG_RE.test(slug) ? slug : "";
}

function extractAttributionSignals(): {
  referrer_host?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  ad_signal?: AdSignal;
} {
  const out: {
    referrer_host?: string;
    utm_source?: string;
    utm_medium?: string;
    utm_campaign?: string;
    ad_signal?: AdSignal;
  } = {};

  try {
    if (document.referrer) {
      const refUrl = new URL(document.referrer);
      const refHost = refUrl.hostname.toLowerCase();
      const siteHost = location.hostname.toLowerCase();
      if (
        refHost &&
        refHost !== siteHost &&
        refHost !== `www.${siteHost}` &&
        `www.${refHost}` !== siteHost &&
        HOSTNAME_RE.test(refHost)
      ) {
        out.referrer_host = refHost;
      }
    }
  } catch {
    // Ignore malformed referrer URLs.
  }

  // Extract only approved campaign slugs and boolean ad-signal presence; discard raw query strings and click IDs.
  try {
    const params = new URLSearchParams(location.search);
    const src = sanitizeCampaignParam(params.get("utm_source"), 100);
    const med = sanitizeCampaignParam(params.get("utm_medium"), 60);
    const cmp = sanitizeCampaignParam(params.get("utm_campaign"), 120);
    if (src) out.utm_source = src;
    if (med) out.utm_medium = med;
    if (cmp) out.utm_campaign = cmp;

    if (params.has("gclid") || params.has("gbraid") || params.has("wbraid")) {
      out.ad_signal = "google_ads";
    } else if (params.has("msclkid")) {
      out.ad_signal = "microsoft_ads";
    } else if (params.has("fbclid")) {
      out.ad_signal = "meta_ads";
    }
  } catch {
    // Ignore search parse failures.
  }

  return out;
}

function resolvePlacement(el: Element | null, path: string): Placement {
  const explicit = el?.getAttribute("data-wp-placement") as Placement | null;
  if (explicit && VALID_PLACEMENTS.has(explicit)) return explicit;
  if (el?.closest(".dock")) return "sticky";
  if (el?.closest("header")) return "header";
  if (el?.closest("footer")) return "footer";
  if (el?.closest("#inquiry, .form-layout, .quick")) return "form";
  if (el?.closest(".hero, .hero-bleed, .opening, .proof")) return "hero";
  if (el?.closest(".services, .service-list, .surface-card, .audience-band")) {
    return "service";
  }
  if (path === "/contact/" || el?.closest(".contact, .local-nav")) {
    return "contact";
  }
  return path.startsWith("/services/") ? "service" : "";
}

function resolveCtaAction(href: string): ActionName {
  if (href.startsWith("tel:")) return "call";
  if (href.startsWith("mailto:")) return "email";
  if (href.startsWith("sms:")) return "sms";
  if (href.startsWith("/free-estimate/")) return "estimate";
  if (href.startsWith("/tools/painting-cost-calculator/")) return "calculator";
  if (href.startsWith("/tools/color-visualizer/")) return "visualizer";
  if (href.startsWith("/tools/service-area-checker/")) return "coverage";
  if (href.startsWith("/services/")) return "service";
  if (href.startsWith("/our-process/")) return "process";
  if (href.startsWith("/projects/")) return "projects";
  return "contact";
}

function readStoredState(fallbackPath: string): PersistedState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (
      parsed.consent !== true ||
      typeof parsed.visitorId !== "string" ||
      typeof parsed.sessionId !== "string" ||
      typeof parsed.lastActivityAt !== "number" ||
      typeof parsed.consentVersion !== "string"
    ) {
      return null;
    }
    return {
      consent: true,
      consentVersion: parsed.consentVersion,
      visitorId: parsed.visitorId,
      sessionId: parsed.sessionId,
      lastActivityAt: parsed.lastActivityAt,
      landingPath:
        typeof parsed.landingPath === "string"
          ? parsed.landingPath
          : fallbackPath,
    };
  } catch {
    return null;
  }
}

function writeStoredState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable in private mode; keep state in memory only.
  }
}

function clearStoredState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors.
  }
}

function utf8ByteLength(text: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(text).length;
  }
  return text.length * 2;
}

export function initWestPacificMetrics(
  options?: InitWestPacificMetricsOptions,
): WestPacificMetricsAdapter {
  if (window.__wpMetricsInitialized && activeAdapter) {
    return activeAdapter;
  }
  window.__wpMetricsInitialized = true;

  let state: PersistedState | null = null;
  let cachedJoin: CachedJoinRef | null = null;
  let currentViewId: string | null = null;
  let pageViewRecorded = false;
  let queue: WireEvent[] = [];
  let flushTimer: ReturnType<typeof setTimeout> | undefined;
  let engagedTimer: ReturnType<typeof setInterval> | undefined;
  let ctaObserver: IntersectionObserver | null = null;

  // Per-view CTA impression guard (at most one impression per rendered CTA per view_id).
  let impressedElements = new WeakSet<Element>();
  let impressedKeys = new Set<string>();

  // Single activation UUID per click Event prevents generic + specific handlers from double-counting.
  const clickActivationIds = new WeakMap<Event, string>();
  const emittedActivations = new Set<string>();
  let activeClick: {
    event: Event;
    activationId: string;
    anchor: Element | null;
  } | null = null;

  // Bounded visible active-time tracking state.
  let lastInteractionAt = Date.now();
  let intervalStartMs: number | null = null;
  let activeSegmentStartMs: number | null = null;
  let accumulatedActiveMs = 0;

  const initialPath = getCanonicalPath();
  if (hasPrivacySignal() || isOptedOut()) {
    clearStoredState();
  } else {
    state = readStoredState(initialPath ?? "/");
    if (!state && options?.autoGrantFirstParty && initialPath) {
      state = {
        consent: true,
        consentVersion: options.consentVersion ?? DEFAULT_CONSENT_VERSION,
        visitorId: newUuid(),
        sessionId: newUuid(),
        lastActivityAt: Date.now(),
        landingPath: initialPath,
      };
      writeStoredState(state);
    }
  }

  function ensureActiveSession(now: number): PersistedState | null {
    if (!state || hasPrivacySignal() || isOptedOut()) return null;
    if (now - state.lastActivityAt >= SESSION_TIMEOUT_MS) {
      const landing = getCanonicalPath();
      if (!landing) return null;
      state = {
        ...state,
        sessionId: newUuid(),
        lastActivityAt: now,
        landingPath: landing,
      };
      cachedJoin = null;
      writeStoredState(state);
    } else {
      state.lastActivityAt = now;
      writeStoredState(state);
    }
    return state;
  }

  function scheduleFlush(): void {
    if (queue.length >= MAX_BATCH_EVENTS) {
      flush(false);
      return;
    }
    if (flushTimer !== undefined) return;
    flushTimer = setTimeout(() => {
      flushTimer = undefined;
      flush(false);
    }, FLUSH_DEBOUNCE_MS);
  }

  function enqueue(evt: WireEvent): void {
    if (!state || hasPrivacySignal() || isOptedOut()) return;
    queue.push(evt);
    if (queue.length >= MAX_BATCH_EVENTS) {
      flush(false);
    } else {
      scheduleFlush();
    }
  }

  function popBoundedBatch(): string | null {
    if (!queue.length) return null;
    const chunk: WireEvent[] = [];
    while (queue.length > 0 && chunk.length < MAX_BATCH_EVENTS) {
      const nextEvt = queue[0];
      if (!nextEvt) break;
      const candidate = JSON.stringify({
        schema_version: 1,
        events: [...chunk, nextEvt],
      });
      if (utf8ByteLength(candidate) > MAX_PAYLOAD_BYTES) {
        if (chunk.length === 0) {
          // Single event unexpectedly exceeds limit; drop safely without stalling queue.
          queue.shift();
          continue;
        }
        break;
      }
      chunk.push(queue.shift() as WireEvent);
    }
    if (!chunk.length) return null;
    return JSON.stringify({ schema_version: 1, events: chunk });
  }

  function transmit(body: string, preferBeacon: boolean): void {
    try {
      if (
        preferBeacon &&
        typeof navigator !== "undefined" &&
        typeof navigator.sendBeacon === "function"
      ) {
        const blob = new Blob([body], { type: "application/json" });
        if (navigator.sendBeacon(METRICS_ENDPOINT, blob)) return;
      }
      void fetch(METRICS_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        keepalive: true,
        credentials: "same-origin",
      }).catch(() => {
        // Measurement failure must never disrupt visitor UX.
      });
    } catch {
      // Fail open silently.
    }
  }

  function flush(useBeacon = false): void {
    if (flushTimer !== undefined) {
      clearTimeout(flushTimer);
      flushTimer = undefined;
    }
    while (queue.length > 0) {
      const body = popBoundedBatch();
      if (!body) break;
      transmit(body, useBeacon);
    }
  }

  function buildBase(
    session: PersistedState,
    eventId: string,
    path: string,
  ): BaseWireEvent {
    return {
      event_id: eventId,
      session_id: session.sessionId,
      visitor_id: session.visitorId,
      occurred_at: new Date().toISOString(),
      path: normalizePath(path),
      device: detectDevice(),
      consent_version: session.consentVersion,
    };
  }

  function recordImpressionIfNeeded(el: Element): void {
    if (!state || !currentViewId || hasPrivacySignal() || isOptedOut()) return;
    if (impressedElements.has(el)) return;
    const path = getCanonicalPath();
    if (!path) return;
    const href = el.getAttribute("href") || "";
    const placement = resolvePlacement(el, path);
    const action = resolveCtaAction(href);
    const dedupeKey = `${currentViewId}:${placement}:${action}`;
    impressedElements.add(el);
    if (impressedKeys.has(dedupeKey)) return;
    impressedKeys.add(dedupeKey);

    const session = ensureActiveSession(Date.now());
    if (!session) return;
    enqueue({
      ...buildBase(session, newUuid(), path),
      event: "cta_impression",
      view_id: currentViewId,
      placement,
      action,
    });
  }

  function observeCtas(): void {
    if (ctaObserver) {
      ctaObserver.disconnect();
      ctaObserver = null;
    }
    if (
      !state ||
      !currentViewId ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }
    const selector =
      'a.cta, a[href^="tel:"], a[href^="mailto:"], a[href^="sms:"], [data-wp-cta]';
    const candidates = document.querySelectorAll(selector);
    if (!candidates.length) return;

    ctaObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const target = entry.target as HTMLElement;
          if (target.hidden || target.closest("[hidden]")) continue;
          recordImpressionIfNeeded(target);
          ctaObserver?.unobserve(target);
        }
      },
      { threshold: 0.25 },
    );
    candidates.forEach((el) => ctaObserver?.observe(el));
  }

  function flushEngagedDelta(now: number, useBeacon = false): void {
    if (activeSegmentStartMs !== null) {
      accumulatedActiveMs += Math.max(0, now - activeSegmentStartMs);
      activeSegmentStartMs = null;
    }
    const path = getCanonicalPath();
    if (
      !state ||
      !currentViewId ||
      !path ||
      accumulatedActiveMs <= 0 ||
      intervalStartMs === null
    ) {
      accumulatedActiveMs = 0;
      intervalStartMs = null;
      return;
    }
    const clampedMs = Math.min(
      ENGAGED_CHECKPOINT_MS,
      Math.max(1, Math.round(accumulatedActiveMs)),
    );
    const startIso = new Date(intervalStartMs).toISOString();
    accumulatedActiveMs = 0;
    intervalStartMs = null;

    const session = ensureActiveSession(now);
    if (!session) return;
    enqueue({
      ...buildBase(session, newUuid(), path),
      event: "engaged_time",
      view_id: currentViewId,
      interval_start: startIso,
      active_ms: clampedMs,
    });
    if (useBeacon) flush(true);
  }

  function startEngagedTracking(): void {
    if (engagedTimer !== undefined) return;
    const now = Date.now();
    lastInteractionAt = now;
    if (document.visibilityState === "visible") {
      intervalStartMs = now;
      activeSegmentStartMs = now;
    }
    engagedTimer = setInterval(() => {
      if (!state || hasPrivacySignal() || isOptedOut()) return;
      const tickNow = Date.now();
      const isVisible = document.visibilityState === "visible";
      const isIdle = tickNow - lastInteractionAt >= IDLE_TIMEOUT_MS;
      if (!isVisible || isIdle) {
        flushEngagedDelta(tickNow, false);
        return;
      }
      flushEngagedDelta(tickNow, false);
      intervalStartMs = tickNow;
      activeSegmentStartMs = tickNow;
    }, ENGAGED_CHECKPOINT_MS);
  }

  function stopEngagedTracking(): void {
    if (engagedTimer !== undefined) {
      clearInterval(engagedTimer);
      engagedTimer = undefined;
    }
    accumulatedActiveMs = 0;
    activeSegmentStartMs = null;
    intervalStartMs = null;
  }

  function markUserActivity(): void {
    const now = Date.now();
    lastInteractionAt = now;
    if (
      state &&
      !hasPrivacySignal() &&
      !isOptedOut() &&
      document.visibilityState === "visible" &&
      activeSegmentStartMs === null
    ) {
      intervalStartMs = intervalStartMs ?? now;
      activeSegmentStartMs = now;
    }
  }

  function recordPageView(forceNew = false): void {
    if (!state || hasPrivacySignal() || isOptedOut()) return;
    if (pageViewRecorded && !forceNew) return;
    const path = getCanonicalPath();
    if (!path) return;
    const docWithPrerender = document as Document & { prerendering?: boolean };
    if (
      docWithPrerender.prerendering === true ||
      document.visibilityState !== "visible"
    ) {
      return;
    }
    const now = Date.now();
    const session = ensureActiveSession(now);
    if (!session) return;

    pageViewRecorded = true;
    currentViewId = newUuid();
    impressedElements = new WeakSet<Element>();
    impressedKeys = new Set<string>();

    const attribution = extractAttributionSignals();
    enqueue({
      ...buildBase(session, newUuid(), path),
      event: "page_view",
      view_id: currentViewId,
      landing_path: session.landingPath,
      ...attribution,
    });
    observeCtas();
    startEngagedTracking();
  }

  function emitWithDedup(
    activationKey: string | null,
    buildEvent: (session: PersistedState) => WireEvent,
  ): boolean {
    const session = ensureActiveSession(Date.now());
    if (!session) return false;
    if (activationKey) {
      if (emittedActivations.has(activationKey)) return false;
      emittedActivations.add(activationKey);
      if (emittedActivations.size > 200) {
        const first = emittedActivations.values().next().value;
        if (first !== undefined) emittedActivations.delete(first);
      }
    }
    enqueue(buildEvent(session));
    return true;
  }

  function send(detail: LegacySendDetail): void {
    if (!state || hasPrivacySignal() || isOptedOut()) return;
    const canonical = getCanonicalPath();
    const rawPath = detail.path || canonical;
    if (!rawPath) return;
    const path = normalizePath(rawPath);
    const clickCtx = activeClick;
    const activationId = detail.event_id || clickCtx?.activationId || newUuid();
    const viewOpt = currentViewId ? { view_id: currentViewId } : {};

    switch (detail.event) {
      case "phone_clicked":
      case "email_clicked":
      case "sms_clicked":
      case "cta_clicked": {
        const clickEventName = detail.event;
        const action: ActionName =
          detail.action ??
          (clickEventName === "phone_clicked"
            ? "call"
            : clickEventName === "email_clicked"
              ? "email"
              : clickEventName === "sms_clicked"
                ? "sms"
                : "estimate");
        const placement =
          detail.placement ?? resolvePlacement(clickCtx?.anchor ?? null, path);
        const emitted = emitWithDedup(activationId, (session) => ({
          ...buildBase(session, activationId, path),
          ...viewOpt,
          event: clickEventName,
          placement,
          action,
        }));
        // Flush contact-intent clicks immediately via beacon so OS dialer/mail handoff never drops call clicks.
        if (
          emitted &&
          (clickEventName === "phone_clicked" ||
            clickEventName === "email_clicked" ||
            clickEventName === "sms_clicked")
        ) {
          flush(true);
        }
        return;
      }
      case "estimate_form_started": {
        const formType = detail.form_type ?? detectFormType();
        emitWithDedup(null, (session) => ({
          ...buildBase(session, activationId, path),
          ...viewOpt,
          event: "estimate_form_started",
          form_type: formType,
          ...(detail.step !== undefined ? { step: detail.step } : {}),
          placement: detail.placement ?? "form",
        }));
        return;
      }
      case "estimate_step_completed": {
        const formType = detail.form_type ?? detectFormType();
        const boundedStep = Math.min(
          5,
          Math.max(1, Math.round(detail.step ?? 1)),
        );
        emitWithDedup(null, (session) => ({
          ...buildBase(session, activationId, path),
          ...viewOpt,
          event: "estimate_step_completed",
          form_type: formType,
          step: boundedStep,
          placement: detail.placement ?? "form",
        }));
        return;
      }
      case "estimate_validation_error": {
        const formType = detail.form_type ?? detectFormType();
        const boundedStep = Math.min(
          5,
          Math.max(1, Math.round(detail.step ?? 1)),
        );
        const mappedFromCategory = detail.category
          ? CATEGORY_TO_VALIDATION_CODE[detail.category.toLowerCase()]
          : undefined;
        const code = (detail.error_code ??
          mappedFromCategory ??
          "unknown_validation") as ValidationErrorCode;
        emitWithDedup(null, (session) => ({
          ...buildBase(session, activationId, path),
          ...viewOpt,
          event: "estimate_validation_error",
          form_type: formType,
          step: boundedStep,
          error_code: code,
          placement: detail.placement ?? "form",
        }));
        return;
      }
      case "form_submit_failed": {
        const formType = detail.form_type ?? detectFormType();
        const code = (detail.error_code ??
          "unknown_submit_error") as SubmitErrorCode;
        emitWithDedup(null, (session) => ({
          ...buildBase(session, activationId, path),
          ...viewOpt,
          event: "form_submit_failed",
          form_type: formType,
          ...(detail.step !== undefined
            ? { step: Math.min(5, Math.max(1, Math.round(detail.step))) }
            : {}),
          error_code: code,
          placement: detail.placement ?? "form",
        }));
        return;
      }
      case "service_selected":
      case "estimator_started":
      case "estimator_completed":
      case "color_visualizer_started":
      case "color_saved":
      case "coverage_checked":
      case "gallery_comparison_used": {
        const toolEventName = detail.event;
        const dedupKey =
          toolEventName === "service_selected" && clickCtx
            ? activationId
            : null;
        emitWithDedup(dedupKey, (session) => ({
          ...buildBase(session, activationId, path),
          ...viewOpt,
          event: toolEventName,
          ...(detail.placement ? { placement: detail.placement } : {}),
          ...(detail.action ? { action: detail.action } : {}),
        }));
        return;
      }
      default:
        return;
    }
  }

  function onClickCapture(e: Event): void {
    if (!state || hasPrivacySignal() || isOptedOut()) return;
    const anchor = (e.target as Element | null)?.closest?.("a[href]") ?? null;
    if (!anchor) return;
    const path = getCanonicalPath();
    if (!path) return;
    const href = anchor.getAttribute("href") || "";

    let activationId = clickActivationIds.get(e);
    if (!activationId) {
      activationId = newUuid();
      clickActivationIds.set(e, activationId);
    }
    activeClick = { event: e, activationId, anchor };
    // Clear in a macrotask (not microtask) so bubble-phase listeners on the same click event share activationId.
    setTimeout(() => {
      if (activeClick?.event === e) activeClick = null;
    }, 0);

    const placement = resolvePlacement(anchor, path);

    if (
      href.startsWith("tel:") ||
      href.startsWith("mailto:") ||
      href.startsWith("sms:") ||
      anchor.matches("a.cta, [data-wp-cta]")
    ) {
      recordImpressionIfNeeded(anchor);
    }

    // Specific contact handlers own the single activation ID; generic CTA click does NOT double-emit.
    if (href.startsWith("tel:")) {
      send({
        event: "phone_clicked",
        path,
        event_id: activationId,
        placement,
        action: "call",
      });
    } else if (href.startsWith("mailto:")) {
      send({
        event: "email_clicked",
        path,
        event_id: activationId,
        placement,
        action: "email",
      });
    } else if (href.startsWith("sms:")) {
      send({
        event: "sms_clicked",
        path,
        event_id: activationId,
        placement,
        action: "sms",
      });
    } else if (anchor.matches("a.cta, [data-wp-cta]")) {
      send({
        event: "cta_clicked",
        path,
        event_id: activationId,
        placement,
        action: resolveCtaAction(href),
      });
    }
  }

  function grantConsent(version = DEFAULT_CONSENT_VERSION): boolean {
    if (hasPrivacySignal()) {
      clearStoredState();
      state = null;
      return false;
    }
    setOptedOut(false);
    const now = Date.now();
    if (!state) {
      const landing = getCanonicalPath();
      if (!landing) return false;
      state = {
        consent: true,
        consentVersion: version,
        visitorId: newUuid(),
        sessionId: newUuid(),
        lastActivityAt: now,
        landingPath: landing,
      };
      writeStoredState(state);
    }
    recordPageView(false);
    return true;
  }

  async function withdrawConsent(): Promise<void> {
    const prior = state;
    state = null;
    cachedJoin = null;
    currentViewId = null;
    pageViewRecorded = false;
    queue = [];
    if (flushTimer !== undefined) {
      clearTimeout(flushTimer);
      flushTimer = undefined;
    }
    stopEngagedTracking();
    ctaObserver?.disconnect();
    ctaObserver = null;
    clearStoredState();
    setOptedOut(true);

    if (!prior) return;
    try {
      await fetch(JOIN_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "withdraw",
          visitor_id: prior.visitorId,
        }),
        keepalive: true,
        credentials: "same-origin",
        signal: AbortSignal.timeout(JOIN_TIMEOUT_MS),
      });
    } catch {
      // Withdrawal already cleared browser state; never throw.
    }
  }

  async function getJoinRef(): Promise<string | null> {
    const session = ensureActiveSession(Date.now());
    if (!session) return null;
    if (
      cachedJoin &&
      cachedJoin.sessionId === session.sessionId &&
      cachedJoin.expiresAtMs > Date.now() + 30_000
    ) {
      return cachedJoin.ref;
    }
    try {
      const resp = await fetch(JOIN_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "issue",
          consent: true,
          visitor_id: session.visitorId,
          session_id: session.sessionId,
          consent_version: session.consentVersion,
        }),
        credentials: "same-origin",
        signal: AbortSignal.timeout(JOIN_TIMEOUT_MS),
      });
      if (!resp.ok) return null;
      const data = (await resp.json()) as {
        measurementJoinRef?: unknown;
        expiresAt?: unknown;
      };
      if (typeof data.measurementJoinRef !== "string") return null;
      const expiresAtMs =
        typeof data.expiresAt === "string"
          ? Date.parse(data.expiresAt)
          : Date.now() + 15 * 60 * 1000;
      cachedJoin = {
        ref: data.measurementJoinRef,
        sessionId: session.sessionId,
        expiresAtMs: Number.isFinite(expiresAtMs)
          ? expiresAtMs
          : Date.now() + 15 * 60 * 1000,
      };
      return cachedJoin.ref;
    } catch {
      return null;
    }
  }

  function trackFormFailure(
    formType: FormType,
    errorCode: SubmitErrorCode,
    step?: number,
  ): void {
    const path = getCanonicalPath();
    if (!path) return;
    send({
      event: "form_submit_failed",
      path,
      form_type: formType,
      error_code: errorCode,
      step,
    });
  }

  // Lifecycle listeners (passive and non-blocking).
  document.addEventListener("click", onClickCapture, { capture: true });
  for (const evtName of ["pointerdown", "keydown", "scroll", "touchstart"]) {
    window.addEventListener(evtName, markUserActivity, { passive: true });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      if (state && !pageViewRecorded) recordPageView(false);
      markUserActivity();
    } else {
      flushEngagedDelta(Date.now(), true);
      flush(true);
    }
  });
  document.addEventListener("prerenderingchange", () => {
    if (state && !pageViewRecorded) recordPageView(false);
  });
  window.addEventListener("pagehide", () => {
    flushEngagedDelta(Date.now(), true);
    flush(true);
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted && state && !hasPrivacySignal() && !isOptedOut()) {
      recordPageView(true);
    }
  });

  const adapter: WestPacificMetricsAdapter = {
    get consent() {
      return Boolean(state && !hasPrivacySignal() && !isOptedOut());
    },
    get consentVersion() {
      return state?.consentVersion ?? DEFAULT_CONSENT_VERSION;
    },
    send,
    grantConsent,
    withdrawConsent,
    getJoinRef,
    trackFormFailure,
    flush,
  };

  activeAdapter = adapter;
  window.westPacificMetrics = adapter;
  if (state) recordPageView(false);
  return adapter;
}

if (
  typeof window !== "undefined" &&
  typeof document !== "undefined" &&
  !window.westPacificMetrics
) {
  initWestPacificMetrics({ autoGrantFirstParty: true });
}
