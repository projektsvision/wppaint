# West Pacific Painting Inc. — Production Release & Zero-Lead-Loss Rollback Runbook

**Platform:** Vercel (`dist/site` static output + `api/[endpoint].js` -> `dist/hosted.js` serverless API)  
**Canonical Origin:** `https://wppaint.com` · **Direct Fallbacks:** `(760) 421-3216` · `info@wppaint.com`

> **Hard Safety Interlock:** `src/build.ts` refuses `WP_PUBLIC=1` / `--publish` builds until `content/release-gates.json` has `ownerSignoffComplete: true` and all 6 owner gates `approved: true`. Keep `vercel.json` `X-Robots-Tag: noindex, nofollow` intact until Step 3 below. Never place API keys, database URLs, or webhook secrets into git or handoff reports.

---

## 1. Phase 0 Prerequisites (Owner Sign-Off Required Before Cutover)

Update `content/release-gates.json` (`ownerSignoffComplete: true` and each gate `approved: true`) only after owner sign-off on all 6 items:

1. `company_license_verified` — Legal name, Vista HQ/service-area setup, phone/SMS `(760) 421-3216`, hours, CSLB C-33 `#1134028`, GL/COI, and SB 216/1455 workers' comp status.
2. `legacy_301_map_approved` — Legacy `wppaint.com` indexed URLs exported from GSC/server logs and added as 1-to-1 thematic 301s in `vercel.json`.
3. `real_project_photos_supplied` — Either cleared real North County job photos ingested or explicit owner sign-off to launch `/projects/*` strictly as honest finish guides (and swap flagged `hall` asset on `/` closing band; see [MEDIA_REGISTER.md](./MEDIA_REGISTER.md)).
4. `verified_reviews_and_gbp_ready` — GBP ownership verified, Google Place ID recorded, and any published testimonials permitted & attributed.
5. `pricing_and_coverage_signed_off` — `content/coverage.json` (18 cities / 31 unique ZIPs) approved and either `content/pricing.json` approved or dollar-free scope mode confirmed.
6. `legal_and_lead_ops_signed_off` — `/privacy-policy/` and `/terms/` reviewed with counsel, named lead operator assigned, and production delivery transport selected.

---

## 2. Vercel Production Cutover Checklist

### Step 1 — Snapshot Baseline & Preserve DNS / Email Records

1. Record the currently live Vercel Production deployment ID/URL, current DNS `A`/`CNAME` records, and TTL.
2. Export and verify existing **MX, SPF, DKIM, and DMARC** DNS records for `wppaint.com`. **Do not modify or delete email DNS records during web cutover.** (If using Resend with `leads@wppaint.com`, add Resend's domain verification DKIM/SPF records cleanly without overwriting existing `wppaint.com` MX/SPF entries.)

### Step 2 — Configure Production Environment Variables in Vercel

Configure secrets in **Vercel Project Settings → Environment Variables** (scope indexing vars to **Production ONLY** so Preview deployments remain `noindex`):

| Variable | Scope | Purpose / Notes |
|---|---|---|
| `WP_DATABASE_URL` | Production (optional) | PostgreSQL connection string for durable lead storage (`wp_leads`, `wp_photos`, `wp_outbox`). Run `db/schema.sql` once before enabling. Supports combining with Resend or Webhook so every lead is persisted atomically first and retried via `wp_outbox` on transient mail/webhook errors. |
| `WP_RESEND_API_KEY` | Production | Enables server-side email delivery via Resend (`https://api.resend.com/emails`) with per-request `Idempotency-Key`. Pair with `WP_LEAD_TO` (default `info@wppaint.com`) and `WP_LEAD_FROM` (default `West Pacific Website <leads@wppaint.com>`). |
| `WP_LEAD_WEBHOOK_URL` | Production (optional) | Alternative/CRM HTTPS webhook transport. Pair with `WP_LEAD_WEBHOOK_SECRET` to send `Authorization: Bearer <secret>` + `X-WP-Signature-256` HMAC-SHA256. |
| `WP_PUBLIC` | **Production ONLY** (`1`) | Enables `index,follow`, full `robots.txt`, `sitemap-index.xml`, 6 bucket sitemaps, `sitemap.xml`, `llms.txt`, and `llms-full.txt`. Leave unset on Preview/Development. |
| `WP_INDEXNOW_KEY` | **Production ONLY** | 8–128 char alphanumeric/hyphen key; build writes `/<WP_INDEXNOW_KEY>.txt` for IndexNow verification. |
| `WP_PRICE_BOOK` | Production (optional) | Leave **unset** for dollar-free scope mode unless owner signs off on `content/pricing.json`. |

> **Delivery Transport Note (`src/hosted.ts`):** At least one of `WP_DATABASE_URL`, `WP_RESEND_API_KEY`, or `WP_LEAD_WEBHOOK_URL` **must** be configured in Production. If none is set, `POST /api/estimates` honestly returns HTTP `503` and shows direct phone/email fallback links (never a fake confirmation or `mailto:` takeover). Configure **Vercel WAF rate limiting** on `/api/*` in production to complement the in-memory per-instance rate limiter (`40 req/min` writes, `180 req/min` reads).

### Step 3 — Update `vercel.json` Headers & Redirects

1. Add any remaining owner-approved legacy 1-to-1 `301` redirects (`permanent: true`) to `vercel.json` `redirects[]` (keeping the existing `www.wppaint.com`, `/about-us`, `/gallery`, and `/faq/how-to-paint-exterior-walls-in-95-degree-inland-heat/` rules).
2. **Remove** `{ "key": "X-Robots-Tag", "value": "noindex, nofollow" }` from the global `source: "/(.*)"` rule in `vercel.json`, while **keeping all security headers** (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, `Content-Security-Policy`).
3. **Add** a dedicated `/api/(.*)` header block so API responses remain non-indexable in Production (Vercel automatically adds `X-Robots-Tag: noindex` to `*.vercel.app` preview deployments, and Preview builds without `WP_PUBLIC=1` also emit `noindex,nofollow` meta + `Disallow: /`):

```json
{
  "source": "/api/(.*)",
  "headers": [
    { "key": "X-Robots-Tag", "value": "noindex, nofollow" }
  ]
}
```

### Step 4 — Run Strict Launch Gate Locally / CI

```bash
npm run gates:launch
```

This runs `scripts/phase-gates.mjs all --require-owner-signoff` across Phases 0–6 (confirming all 6 owner gates are `approved: true`, global `X-Robots-Tag: noindex` is removed from `vercel.json`, lint/format/unit/WCAG/SEO/Semrush/multi-browser E2E/public build/CWV checks all pass). Do not deploy if exit code is non-zero.

### Step 5 — Deploy & Execute Live Smoke Verification

Deploy to Vercel Production (`npm run build:vercel`) and verify every check against live `https://wppaint.com`:

- [ ] **Indexing headers & meta:** `curl -I https://wppaint.com/` returns HTTP `200` and **no** `X-Robots-Tag: noindex`; HTML contains `<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1">`.
- [ ] **Intentional `noindex` & error states:** `/privacy-policy/` and `/terms/` return `200` with `<meta name="robots" content="noindex,follow">`; `/missing/` returns true HTTP `404` with `noindex,nofollow`; `/api/coverage?zip=92083` returns `200` (`{"status":...,"city":"Vista",...}`) with `X-Robots-Tag: noindex, nofollow` and `Cache-Control: private, no-store`.
- [ ] **Discovery files:** Live `200 OK` for `/robots.txt` (includes `Allow: /`, `Disallow: /api/`, `Sitemap: https://wppaint.com/sitemap-index.xml`), `/sitemap-index.xml` (6 child sitemaps), all 6 bucket sitemaps, `/sitemap.xml` (203 URLs), `/llms.txt`, `/llms-full.txt`, and `/<WP_INDEXNOW_KEY>.txt`.
- [ ] **1-hop permanent redirects:** Confirm `https://www.wppaint.com/` → `https://wppaint.com/`, `/about-us/` → `/about/`, `/gallery/` → `/projects/`, `/faq/how-to-paint-exterior-walls-in-95-degree-inland-heat/` → `/faq/can-you-paint-exterior-walls-in-95-degree-inland-heat/`, plus all newly added legacy redirects resolve in 1 hop to `200 OK`.
- [ ] **Consented live lead test:** Submit **1 consented test estimate** on `/free-estimate/` and **1 consented test callback** on `/contact/`. Verify HTTP `201`, returned `leadId`, confirmed delivery to the operator inbox (`info@wppaint.com`) and/or PostgreSQL (`wp_leads` row + `wp_outbox.delivered IS NOT NULL`), and confirm `(760) 421-3216` call/SMS routing.

### Step 6 — Submit Google Search Console & IndexNow

1. In **Google Search Console** (`sc-domain:wppaint.com`), submit `https://wppaint.com/sitemap-index.xml` and `https://wppaint.com/sitemap.xml`. Use URL Inspection on priority hubs (`/`, `/services/`, `/service-areas/`, `/services/cabinet-refinishing/`, `/service-areas/vista/`).
2. Submit all **203 canonical URLs** to Bing/IndexNow:
   ```bash
   WP_INDEXNOW_KEY=<your-production-key> node scripts/indexnow-manifest.mjs --submit
   ```

---

## 3. Zero-Lead-Loss Rollback Procedure

### Trigger Conditions

Initiate rollback immediately if any of the following occur after cutover:
- `POST /api/estimates` returns sustained `5xx` or fails to route leads to the operator inbox/database.
- Accidental PII disclosure, CSP breakage blocking forms/tools, or broken navigation / `404` spike on canonical URLs.
- Unintended `X-Robots-Tag: noindex` or `Disallow: /` remains live on public pages past cutover verification.

### Step-by-Step Zero-Lead-Loss Recovery

1. **Preserve all data stores & mail DNS (first rule):**
   - **Never** drop, reset, or migrate down PostgreSQL tables (`wp_leads`, `wp_photos`, `wp_outbox`), and **never** touch MX/SPF/DKIM/DMARC records.
   - Note schema safety: `db/schema.sql` (`wp_leads`, `wp_photos`, `wp_outbox`) is backward compatible with the prior deployment (`6040039` / `d901620`), and new lead payloads are stored as `jsonb` in `wp_leads.payload`.
2. **Snapshot every post-cutover lead before changing deployments:**
   - **If PostgreSQL (`WP_DATABASE_URL`) is active:** Export all rows created since cutover (`SELECT id, created, status, payload FROM wp_leads WHERE created >= '<cutover-utc>' ORDER BY created;`) and check any queued/failed deliveries (`SELECT l.id, l.created, o.attempts, o.delivered, l.payload FROM wp_leads l JOIN wp_outbox o ON o.lead = l.id WHERE o.delivered IS NULL;`). Save export securely offline for the lead operator.
   - **If Resend or Webhook direct mode is active:** Check Vercel Runtime Logs for `{"event":"lead_delivered","leadId":...}` entries since cutover (logs carry `leadId`, `kind`, `transport`, `status` — zero PII) and reconcile every `leadId` against the Resend dashboard / `info@wppaint.com` inbox or webhook receiver logs.
3. **Execute Instant Rollback in Vercel (zero DNS delay):**
   - Open **Vercel Dashboard → Project → Deployments**, locate the pre-cutover verified deployment recorded in Step 1, and click **Instant Rollback**.
   - If rolling back only due to a broken upstream email/webhook credential while PostgreSQL is healthy, you may instead fix the environment variable and redeploy without losing queued `wp_outbox` records.
   - Do **not** revert DNS records unless there is a Vercel host-level outage.
4. **Verify Post-Rollback State & Lead Continuity:**
   - Confirm `https://wppaint.com/` returns `200 OK`, phone link `tel:+17604213216` and email `info@wppaint.com` render visibly, and check `robots.txt` / `X-Robots-Tag` headers match the intended emergency state.
   - Hand off any exported post-cutover leads or undelivered `wp_outbox` rows immediately to the named lead operator so **zero customer inquiries are dropped**.
   - Document incident timestamp, affected `leadId`s, root cause, and remediation before scheduling a re-cutover.
