// Run after npm run build:vercel with WP_DATABASE_URL unset.
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import hosted from "../api/[endpoint].js";

if (
  (await import("node:fs")).existsSync(
    "node_modules/playwright-core/.local-browsers",
  )
)
  process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";
const { chromium } = await import("playwright");

assert(
  !process.env.WP_DATABASE_URL,
  "Unset WP_DATABASE_URL before test:hosted",
);

const prevEnv = {
  WP_RESEND_API_KEY: process.env.WP_RESEND_API_KEY,
  WP_RESEND_API_URL: process.env.WP_RESEND_API_URL,
  WP_LEAD_TO: process.env.WP_LEAD_TO,
  WP_LEAD_FROM: process.env.WP_LEAD_FROM,
  WP_LEAD_WEBHOOK_URL: process.env.WP_LEAD_WEBHOOK_URL,
  WP_LEAD_WEBHOOK_SECRET: process.env.WP_LEAD_WEBHOOK_SECRET,
};
delete process.env.WP_RESEND_API_KEY;
delete process.env.WP_RESEND_API_URL;
delete process.env.WP_LEAD_WEBHOOK_URL;
delete process.env.WP_LEAD_WEBHOOK_SECRET;

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      try {
        resolve({ raw, json: JSON.parse(raw) });
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

// Local mock Resend staging sink
const resendInbox = [];
let resendFailNext = false;
const mockResend = createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/emails") {
    return res.writeHead(404).end();
  }
  if (req.headers.authorization !== "Bearer test-resend-key") {
    return res.writeHead(401).end();
  }
  const { json } = await readJsonBody(req);
  if (resendFailNext) {
    resendFailNext = false;
    return res
      .writeHead(500, { "Content-Type": "application/json" })
      .end(JSON.stringify({ message: "Simulated upstream outage" }));
  }
  const id = "re_staging_" + (resendInbox.length + 1);
  resendInbox.push({
    id,
    idempotencyKey: req.headers["idempotency-key"],
    body: json,
  });
  res
    .writeHead(200, { "Content-Type": "application/json" })
    .end(JSON.stringify({ id }));
});

// Local mock Webhook staging sink (verifies Bearer + HMAC-SHA256 signature)
const webhookInbox = [];
let webhookFailNext = false;
const webhookSecret = "test-webhook-secret";
const mockWebhook = createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/leads") {
    return res.writeHead(404).end();
  }
  if (req.headers.authorization !== `Bearer ${webhookSecret}`) {
    return res.writeHead(401).end();
  }
  const { raw, json } = await readJsonBody(req);
  const expectedSig =
    "sha256=" + createHmac("sha256", webhookSecret).update(raw).digest("hex");
  if (req.headers["x-wp-signature-256"] !== expectedSig) {
    return res.writeHead(401).end();
  }
  if (webhookFailNext) {
    webhookFailNext = false;
    return res.writeHead(502).end();
  }
  webhookInbox.push({
    idempotencyKey: req.headers["idempotency-key"],
    body: json,
  });
  res
    .writeHead(200, { "Content-Type": "application/json" })
    .end(JSON.stringify({ accepted: true }));
});

// Local server mimicking Vercel HTTPS edge + static dist/site + api/[endpoint].js
const server = createServer((req, res) => {
  if (req.url.startsWith("/api/")) {
    // Hosted handler checks Origin against https://<host>; simulate Vercel TLS termination for same-host test traffic only.
    if (req.headers.origin === "http://" + req.headers.host) {
      req.headers.origin = "https://" + req.headers.host;
    }
    return hosted(req, res);
  }
  const url = new URL(req.url, "http://localhost");
  const p = url.pathname;
  if (!/^\/[a-z0-9/.-]*$/.test(p) || p.includes("..")) {
    return res.writeHead(404).end();
  }
  try {
    const file = readFileSync(
      "dist/site" + p + (p.endsWith("/") ? "index.html" : ""),
    );
    res.setHeader(
      "content-type",
      p.endsWith(".js")
        ? "text/javascript"
        : p.endsWith(".css")
          ? "text/css"
          : p.endsWith("/")
            ? "text/html; charset=utf-8"
            : p.endsWith(".svg")
              ? "image/svg+xml"
              : p.endsWith(".webp")
                ? "image/webp"
                : p.endsWith(".avif")
                  ? "image/avif"
                  : p.endsWith(".woff2")
                    ? "font/woff2"
                    : "application/octet-stream",
    );
    res.end(file);
  } catch {
    res.writeHead(404).end();
  }
});

await Promise.all([
  (async () => {
    mockResend.listen(0, "127.0.0.1");
    await once(mockResend, "listening");
  })(),
  (async () => {
    mockWebhook.listen(0, "127.0.0.1");
    await once(mockWebhook, "listening");
  })(),
  (async () => {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
  })(),
]);

const base = "http://127.0.0.1:" + server.address().port;
const httpsOrigin = base.replace("http:", "https:");
const resendBase = "http://127.0.0.1:" + mockResend.address().port;
const webhookBase = "http://127.0.0.1:" + mockWebhook.address().port;

const apiPost = (body, extraHeaders = {}) =>
  fetch(base + "/api/estimates", {
    method: "POST",
    headers: {
      origin: httpsOrigin,
      "x-wp-form": "1",
      "content-type": "application/json",
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  });

const makePayload = (overrides = {}) => ({
  idempotencyKey: randomUUID(),
  kind: "estimate",
  name: "Staging Test",
  contactMethod: "email",
  email: "staging@example.com",
  services: ["Interior"],
  location: "Vista 92083",
  notes: "Synthetic staging delivery check.",
  source: "/free-estimate/",
  website: "",
  consent: true,
  ...overrides,
});

const browser = await chromium.launch();
try {
  // 1. Unconfigured hosted mode: honest 503, NO "Open email app" / mailto: takeover
  assert.equal(
    (await (await fetch(base + "/api/pricing")).json()).status,
    "unavailable",
  );
  assert.equal(
    (await (await fetch(base + "/api/coverage?zip=92083")).json()).city,
    "Vista",
  );
  assert.equal(
    (await apiPost(makePayload(), { origin: "https://evil.example" })).status,
    403,
  );
  assert.equal((await apiPost(makePayload())).status, 503);

  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(10000);
  const pageErrors = [];
  p.on("pageerror", (e) => pageErrors.push(e.message));

  await p.goto(base + "/free-estimate/");
  await p.locator('#inquiry[data-mode="online"]').waitFor();
  assert.equal(
    await p.getByRole("button", { name: /Open email app/i }).count(),
    0,
    'Hosted estimate form must not render legacy "Open email app" takeover',
  );
  await p.check('input[name="work"][value="Cabinets"]');
  await p.fill('[name="name"]', "Unconfigured Test");
  await p.fill('[name="phone"]', "7605550110");
  await p.check('[name="consent"]');
  const unconfResp = p.waitForResponse(
    (r) =>
      r.url().endsWith("/api/estimates") && r.request().method() === "POST",
  );
  await p.click("#submit");
  assert.equal((await unconfResp).status(), 503);
  await p.getByText(/We couldn't confirm your request/i).waitFor();
  assert.equal(
    await p.getByText("Thanks, we received your request.").count(),
    0,
  );
  assert.equal(await p.inputValue('[name="name"]'), "Unconfigured Test");
  assert(await p.locator('#problem a[href="tel:+17604213216"]').isVisible());
  assert(
    await p.locator('#problem a[href="mailto:info@wppaint.com"]').isVisible(),
  );
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );

  await p.goto(base + "/contact/");
  await p.locator('#inquiry[data-mode="online"][data-quick="yes"]').waitFor();
  assert.equal(
    await p.getByRole("button", { name: /Open email app/i }).count(),
    0,
  );
  await p.fill('[name="name"]', "Callback Unconfigured");
  await p.fill('[name="phone"]', "7605550111");
  await p.check('[name="consent"]');
  const cbUnconfResp = p.waitForResponse(
    (r) =>
      r.url().endsWith("/api/estimates") && r.request().method() === "POST",
  );
  await p.click("#submit");
  assert.equal((await cbUnconfResp).status(), 503);
  await p.getByText(/We couldn't confirm your request/i).waitFor();
  assert.equal(
    await p.getByText("Thanks, we received your request.").count(),
    0,
  );

  // Planner handoff in hosted mode
  await p.goto(base + "/tools/paint-sheen-selector/");
  await p.locator("#transfer").waitFor();
  await p.click("#transfer");
  await p.locator('#inquiry[data-mode="online"]').waitFor();
  await p.locator("#context-bar:not([hidden])").waitFor();
  assert(((await p.textContent("#context")) || "").trim().length > 5);

  // 2. Configured Mock Resend staging sink
  process.env.WP_RESEND_API_KEY = "test-resend-key";
  process.env.WP_RESEND_API_URL = resendBase + "/emails";
  process.env.WP_LEAD_TO = "info@wppaint.com";

  await p.goto(base + "/free-estimate/");
  await p.check('input[name="work"][value="Interior"]');
  await p.fill('[name="name"]', "Resend Email Lead");
  await p.check('input[name="contactMethod"][value="email"]');
  await p.fill('[name="email"]', "staging@example.com");
  await p.fill('[name="location"]', "Vista 92083");
  await p.check('[name="consent"]');
  await p.click("#submit");
  await p.getByText("Thanks, we received your request.").waitFor();
  assert.equal(resendInbox.length, 1);
  assert.deepEqual(resendInbox[0].body.to, ["info@wppaint.com"]);
  assert.equal(resendInbox[0].body.reply_to, "staging@example.com");
  assert(resendInbox[0].body.text.includes("Resend Email Lead"));
  assert(!resendInbox[0].body.text.includes("Phone:"));

  await p.goto(base + "/contact/");
  await p.fill('[name="name"]', "Resend Callback Lead");
  await p.fill('[name="phone"]', "7605550112");
  await p.check('[name="consent"]');
  await p.click("#submit");
  await p.getByText("Thanks, we received your request.").waitFor();
  assert.equal(resendInbox.length, 2);
  assert(resendInbox[1].body.subject.includes("Callback request"));

  // Resend API replay 200, conflict 409, failure 503 + retry recovery
  const resendPayload = makePayload({ name: "Resend Replay Check" });
  const r1 = await apiPost(resendPayload);
  assert.equal(r1.status, 201);
  const r1Json = await r1.json();
  assert.equal(resendInbox.length, 3);

  const rReplay = await apiPost(resendPayload);
  assert.equal(rReplay.status, 200);
  const rReplayJson = await rReplay.json();
  assert.equal(rReplayJson.leadId, r1Json.leadId);
  assert.equal(rReplayJson.replay, true);
  assert.equal(resendInbox.length, 3, "Replay must not send duplicate email");

  const rConflict = await apiPost({ ...resendPayload, name: "Tampered Name" });
  assert.equal(rConflict.status, 409);
  assert.equal(resendInbox.length, 3);

  const resendRetryPayload = makePayload({ name: "Resend Outage Recovery" });
  resendFailNext = true;
  assert.equal((await apiPost(resendRetryPayload)).status, 503);
  assert.equal(resendInbox.length, 3);
  const rRecovered = await apiPost(resendRetryPayload);
  assert.equal(rRecovered.status, 201);
  assert.equal(resendInbox.length, 4);

  delete process.env.WP_RESEND_API_KEY;
  delete process.env.WP_RESEND_API_URL;

  // 3. Configured Mock Webhook staging sink (Bearer + HMAC-SHA256)
  process.env.WP_LEAD_WEBHOOK_URL = webhookBase + "/leads";
  process.env.WP_LEAD_WEBHOOK_SECRET = webhookSecret;

  await p.goto(base + "/free-estimate/");
  await p.check('input[name="work"][value="Exterior"]');
  await p.fill('[name="name"]', "Webhook Browser Lead");
  await p.fill('[name="phone"]', "7605550113");
  await p.check('[name="consent"]');
  await p.click("#submit");
  await p.getByText("Thanks, we received your request.").waitFor();
  assert.equal(webhookInbox.length, 1);
  assert.equal(webhookInbox[0].body.lead.name, "Webhook Browser Lead");
  assert.equal(webhookInbox[0].body.lead.phone, "+17605550113");

  const whPayload = makePayload({ name: "Webhook Replay Check" });
  const w1 = await apiPost(whPayload);
  assert.equal(w1.status, 201);
  const w1Json = await w1.json();
  assert.equal(webhookInbox.length, 2);

  const wReplay = await apiPost(whPayload);
  assert.equal(wReplay.status, 200);
  assert.equal((await wReplay.json()).leadId, w1Json.leadId);
  assert.equal(webhookInbox.length, 2, "Webhook replay must not duplicate");

  assert.equal(
    (await apiPost({ ...whPayload, name: "Changed Webhook" })).status,
    409,
  );
  assert.equal(webhookInbox.length, 2);

  const whRetryPayload = makePayload({ name: "Webhook Outage Recovery" });
  webhookFailNext = true;
  assert.equal((await apiPost(whRetryPayload)).status, 503);
  assert.equal(webhookInbox.length, 2);
  assert.equal((await apiPost(whRetryPayload)).status, 201);
  assert.equal(webhookInbox.length, 3);

  assert.deepEqual(pageErrors, []);
  console.log(
    `Hosted verification passed: unconfigured 503 (no mailto takeover), Resend staging (${resendInbox.length} delivered), Webhook staging (${webhookInbox.length} signed), replay 200, conflict 409, and 503 retry recovery.`,
  );
} finally {
  for (const [k, v] of Object.entries(prevEnv)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  await browser.close();
  server.close();
  mockResend.close();
  mockWebhook.close();
}
