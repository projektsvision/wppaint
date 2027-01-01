# West Pacific Painting Inc. — Concrete Public Release & Launch Acceleration Plan

> **Objective:** Take `wppaint.com` from a private 64-route `noindex` draft (~383 words/page, 29.0/100 SEO, 10.4/20 Impeccable) to a clean, legally signed-off, high-craft 205-page public release engineered for **5,000+ GSC impressions/day**, rapid Google/Bing indexing, Local Pack visibility, and verified lead capture — with zero broken links, zero lost leads, and zero unsubstantiated claims.

```mermaid
flowchart LR
    P0["Phase 0: Owner Evidence & Legal Gate (gate:p0)"] --> P1["Phase 1: Ponytail Code & Security Gate (gate:p1)"]
    P1 --> P2["Phase 2: Impeccable Design & WCAG Gate (gate:p2)"]
    P2 --> P3["Phase 3: 205-Page SEO, Ratio & Links Gate (gate:p3)"]
    P3 --> P4["Phase 4: Multi-Browser E2E & 18 Tools Gate (gate:p4)"]
    P4 --> P5["Phase 5: Public Build, Sitemaps & T-0 Cutover (gate:p5)"]
    P5 --> P6["Phase 6: Post-Launch IndexNow, CWV & 30/60/90 (gate:p6)"]
```

---

## Phase 0: Owner Signoff, Evidence & Legacy Export Gate (`npm run gate:p0` / `npm run gate:launch`)

Do **not** lift `noindex` until the owner signs off on [OWNER_CHECKLIST.md](../../OWNER_CHECKLIST.md) and records approval in [content/release-gates.json](../content/release-gates.json) across these 6 concrete blockers:

1. **Company, License & Compliance Facts**
   - Reconfirm legal name (`West Pacific Painting Inc.`), Vista HQ address/service-area setup, phone `(760) 421-3216` (calls + SMS), email `info@wppaint.com`, monitored hours (`Mon–Fri 8 am–6 pm, Sat 9 am–5 pm PT`), active **CSLB C-33 `#1134028`**, Workers' Compensation status (noting California **SB 216 / SB 1455** ends the C-33 zero-employee exemption on **January 1, 2028**), general liability/COI readiness (ISO CG 20 10 / CG 20 37 for commercial/HOA), and EPA Lead-Safe RRP status for pre-1978 homes.
2. **Legacy `wppaint.com` URL & Search Console Export**
   - Export every indexed URL from existing Google Search Console, server logs, or current `wppaint.com` crawl.
   - Build a **1-to-1 thematic 301 redirect map** in `vercel.json` (zero redirect chains, zero mass redirects to `/` that trigger Soft 404s; keep redirects active >= 1 year).
3. **Real Project Evidence (Unblocking `/projects/*` & Replacing Stock)**
   - Collect **6 authorized, real West Pacific jobs** (Exterior, Interior, Kitchen Cabinets, HOA Community, Commercial, Wood Staining) with: city, completion date, substrate, prep/products used, matched before/after photos (`>= 1280px` wide), and written client permission.
   - Until provided, keep `/projects/*` framed strictly as illustrative architectural planning studies without misrepresenting stock as completed West Pacific jobs.
4. **Verified Reviews & GBP Place ID**
   - Confirm live **Google Business Profile** ownership, obtain exact **Google Place ID** for `https://search.google.com/local/writereview?placeid=YOUR_PLACE_ID`, and collect permitted, dated reviews with source links.
5. **Pricing & Coverage Approval**
   - Approve or reject the draft rates in `content/pricing.json` (if unapproved, keep `WP_PRICE_BOOK` unset so pricing calculators cleanly output measurement-based scope summaries with zero `$` numbers).
   - Sign off on all 18 North County cities and 33 ZIP codes in `content/coverage.json` (including shared ZIP `92078` San Marcos / Lake San Marcos and rural travel minimums for Valley Center / Bonsall / Fallbrook).
6. **Legal & Lead Operations Approval**
   - Legal review of `/privacy-policy/` (CCPA/CPRA rights, retention, deletion, SMS/email consent) and `/terms/`.
   - Choose production intake mode: **Email mode** (zero DB, instant launch) or **Online PostgreSQL mode** (`WP_DATABASE_URL` + applied `db/schema.sql` + named lead operator + scheduled outbox/photo cleanup cron).

---

## Phase 1: Ponytail Code Quality, Security & Hardening Gate (`npm run gate:p1`)

Fix every P0/P1 code, security, and SSR defect before scaling content:

- [x] **Repo, Build & SSR Pipeline (`src/build.ts`, `src/pages.ts`, `src/layout.ts`, `src/editorial.ts`):**
  - Atomic zero-gap directory swap in `src/build.ts`, strict Zod validation on `editorial.json` (`photoIdSchema`) and `related`/`next` route links.
  - Unified HTML/attribute escaping (`esc()`) across all layout, page, editorial, and form helpers; external `source` URLs restricted to `https?://`.
  - Replaced repeated inline `<svg>` icons with a cached `/assets/icons.svg` symbol sprite and preserved descendant CSS selectors in `minifyCss()`.
  - Added `--publish` / `WP_PUBLIC=1` mode toggle generating production `robots.txt`, segmented sitemaps, `/llms.txt`, `/llms-full.txt`, and `index,follow` while keeping local preview safely `noindex`.
- [x] **Backend, Security & Performance (`src/api.ts`, `src/server.ts`, `src/postgres.ts`, `src/store.ts`, `src/hosted.ts`, `src/staff.ts`, `src/form.ts`, `src/studio.ts`, `src/pricing.ts`, `vercel.json`):**
  - Protocol-relative URL rejection (`400`) in both `server.ts` and `hosted.ts`, full CSP/HSTS/XFO/Permissions-Policy headers, `HEAD` support, LRU rate-limit refresh, 30s request read timeout, SQLite WAL + safe `ROLLBACK` handling, `postgres.ts` `ROLLBACK`/`client.release(err)` + NUL sanitization, lazy `sharp` loading, and production pricing gate (`NODE_ENV !== "production"`).
  - Precomputed 256-entry LUT + `canvas.toBlob()` export in `studio.ts`; `mailto:` cap, `sessionStorage` guard, and `keepalive` photo cleanup in `form.ts`.
  - Enforced via `npm run gate:p1`: strict TypeScript lint, Prettier, CSS selector preservation, all 17 math models, escaping/FAQ/spec-table checks, `HEAD` probe, and security headers.

---

## Phase 2: Impeccable Design, Token Purity & WCAG 2.2 AA Gate (`npm run gate:p2`)

Modernize the visual architecture while preserving exact West Pacific branding (`#232265`, `#E5BC59`, `#EEF0F1`, `#FFFFFF`, `#484D60`, Roller Monogram `brand.svg`/`symbol.svg`, self-hosted `Manrope`):

- [x] Consolidate all CSS colors into `:root` tokens (`0` raw hex and `0` raw `rgb()` outside `:root`).
- [x] Fix monotonic heading hierarchy (`H1 > H2 > H3 > body`), sticky-header `scroll-padding-top`, dark-surface `:focus-visible` rings, 1200px desktop nav breakpoint, 320px/390px/1280px 200%-zoom reflow, mobile `.dock` scroll reveal, and responsive print rules.
- [x] Build modern architectural long-form UI primitives: Answer-First `.tldr` capsules, concise `ON THIS PAGE` jump pills (`<nav class="toc">`), semantic horizontal-scroll comparison tables (`.table-wrap > table`), full-width FAQ accordions (`<section id="faq">`), and filterable `/resources/` & `/faq/` hubs.
- [x] Enforced via `npm run gate:p2`: `impeccable detect --json dist/site` (`0` findings across 206 HTML files), Playwright + axe-core WCAG 2.2 AA (`0` violations across 11 archetypes × 2 viewports), 320px & 200%-zoom zero overflow, mobile `.dock` visibility, and `0` console/page errors.

---

## Phase 3: 205-Page Long-Form SEO, Ratio, Uniqueness & Link Graph Gate (`npm run gate:p3`)

| Bucket / Wave | Scope | Implemented Word Depth | Text-to-HTML Ratio | Per-Page Q&As / FAQs | Output Deliverable |
|---|---|---:|---:|---:|---|
| **Core, Services, Cities, Projects & Legal (57 pages)** | 13 core/hub routes (`/`, `/resources/`, `/tools/`, `/sitemap/`, etc.) + 18 services + 18 North County cities + 6 architectural scope studies + 2 legal pages ([FAQ Blueprint](./PAGE_BY_PAGE_FAQ_BLUEPRINT.md)) | **1,300–3,200+ words/page** | **>= 45% avg full** | **5–8 unique Q&As per page** + `FAQPage` JSON-LD | Immediate Day-1 local, commercial & regional authority |
| **Bucket C & D: Guides + Calculators (68 pages)** | 50 long-form SoCal Cost, Color, Brand Comparison & HOA/VOC guides + 18 working ungated calculators, selectors & Color Visualizer | **1,100–3,500+ words/page** | **>= 48% full** | **5–8 unique Q&As per page** | Unlocks **~3,550 imp/day** (71% of 5,000/day goal) |
| **Bucket E: Diagnostic PAA Cluster (80 pages)** | 80 modular diagnostic Q&A guides across 8 clusters (stucco cracks, salt air, drywall texture, cabinets, decks, HOA/Davis-Stirling, commercial OSHA, quotes) | **900–2,600+ words/page** | **>= 50% full** | **5–6 unique Q&As per page** | Unlocks final **~1,000 imp/day** → **5,000+ imp/day capacity** |

- [x] Enforced via `npm run gate:p3`: `scripts/crawl.mjs` (`0` issues, `0` orphans, `0` pages with 4-gram Jaccard similarity `> 0.35`, 100% `FAQPage` schema-to-accordion parity), `scripts/search.mjs` (`Terms to inspect []`), 205/205 unique spec tables & `.tldr` capsules, `>= 45%` avg full Text-to-HTML ratio, `>= 1,400` avg main words, and BFS max click depth `<= 3`.

---

## Phase 4: Multi-Browser E2E, All 18 Tools, Hosted Mode & Recovery Gate (`npm run gate:p4`)

- [x] `scripts/leads.mjs` — Multi-browser lead intake, photo attachment, rate-limiting, validation, and idempotency E2E.
- [x] `scripts/tools.mjs` — Core 4 tools across Chromium, Firefox, and WebKit at `390px` & `1440px` + axe-core + scope transfer + anti-spoof server verification.
- [x] `scripts/recovery.mjs` — Offline/network fallback, SQLite backup/restore, and no-JS progressive enhancement verification.
- [x] All 14 additional single-intent tools verified across **Chromium (`390px` & `1440px`), Firefox, and WebKit**, zero-`$` production pricing enforcement, `#transfer` prefill, Color Visualizer `loadId` race guard, `/resources/` & `/faq/` hub filters, and `npm run test:hosted` email-only mode.

---

## Phase 5: Public Hosted Build, Segmented Sitemaps & T-0 Cutover (`npm run gate:p5`)

### Pre-Cutover Build Verification (`npm run gate:p5`)
- [x] Verified `WP_PUBLIC=1 npm run build:vercel` and `node dist/build.js --publish` CLI flag produce `203` canonical indexable URLs across `/sitemap.xml` and `/sitemap-index.xml` (6 bucket sitemaps: `sitemap-core.xml`, `sitemap-services.xml`, `sitemap-areas.xml`, `sitemap-resources.xml`, `sitemap-tools.xml`, `sitemap-faq.xml`), AI-ready `robots.txt` (`GPTBot`, `ClaudeBot`, `PerplexityBot`, `OAI-SearchBot`, `Google-Extended`), `/llms.txt`, `/llms-full.txt`, and IndexNow `/<key>.txt`, followed by verified draft restore (`WP_PUBLIC=0`).

### T-0 Cutover Checklist (Execute Only After Phase 0 Owner Sign-Off)
1. Snapshot previous `wppaint.com` deployment, DNS records, TTL, and MX/SPF/DKIM/DMARC mail records (do **not** touch email DNS).
2. Update `content/release-gates.json` (`ownerSignoffComplete: true` and all 6 gates `approved: true`) and **remove the `X-Robots-Tag: noindex, nofollow` header from `vercel.json`**.
3. Run **`npm run gates:launch`** (runs all Phases 0–6 with `--require-owner-signoff`) to confirm 100% green pre-publish verification with all 6 owner gates signed off and `X-Robots-Tag: noindex` removed.
4. Set `WP_PUBLIC=1` and `WP_INDEXNOW_KEY=<your-generated-key>` (plus `WP_DATABASE_URL` / `WP_PRICE_BOOK` if approved) in Vercel Production environment; deploy and verify `https://wppaint.com/robots.txt`, `/sitemap-index.xml`, `/sitemap.xml`, `/llms.txt`, `/llms-full.txt`, `/`, `/free-estimate/`, and `/api/coverage?zip=92083` (confirm **no `X-Robots-Tag: noindex`** header is returned).
5. Verify `https://www.wppaint.com/` → `301` → `https://wppaint.com/` and every legacy 1-to-1 301 redirect resolves in 1 hop to `200 OK`.
6. Submit one real consented test inquiry and confirm delivery to the named lead operator + phone/SMS call routing on `(760) 421-3216`.

---

## Phase 6: Post-Launch IndexNow, Day 1–30 Velocity, 30/60/90 Optimization & Rollback (`npm run gate:p6`)

### Automated Phase Gate Commands (`npm run gates`)
Every phase is enforced programmatically via [scripts/phase-gates.mjs](../scripts/phase-gates.mjs) and [.github/workflows/ci.yml](../.github/workflows/ci.yml):
- `npm run gate:p0` (and `npm run gates:launch` with `--require-owner-signoff` before flipping `WP_PUBLIC=1`)
- `npm run gate:p1` — Strict TypeScript, Prettier, CSS selector integrity, all 17 math models, `HEAD` probe, security headers, protocol-relative rejection
- `npm run gate:p2` — 0 raw hex/rgb outside `:root`, `impeccable detect = 0` across 206 HTML files, WCAG 2.2 AA = 0, 320px & 200% zoom zero overflow, mobile `.dock` reveal
- `npm run gate:p3` — 205-page crawl (`similar <= 0.35`, `FAQPage` parity), `search.mjs` 0 keyword gaps, `>=45%` avg Text-to-HTML, `>=1,400` avg words, 205/205 unique tables & `.tldr`, max depth `<= 3`, 0 orphans
- `npm run gate:p4` — Multi-browser E2E (`leads`, `tools`, `recovery`), all 14 new tools across Chromium (`390px` & `1440px`), Firefox & WebKit (zero-`$` prod + `#transfer` + axe), hub filters, `test:hosted`
- `npm run gate:p5` — `WP_PUBLIC=1 build:vercel` + `dist/build.js --publish`, 6 bucket sitemaps, `sitemap-index.xml`, `llms.txt`, `llms-full.txt`, IndexNow key file, verified draft restore
- `npm run gate:p6` — IndexNow manifest, Desktop (`1440px`) + Mobile (`390px`) lab CWV (`CLS <= 0.05`, `0 < LCP <= 2.5s`), API health probe, rollback doc check

### Day 1–30 Discovery, GBP & Authority Playbook
- **Google Search Console (`sc-domain:wppaint.com`):** Submit `/sitemap-index.xml` and `/sitemap.xml`. Manually Request Indexing only for the top 10 priority hubs (`/`, `/services/`, `/service-areas/`, `/resources/`, `/tools/`, `/service-areas/vista/`, `/services/interior-painting/`, `/services/exterior-painting/`, `/services/cabinet-refinishing/`, `/resources/house-painting-cost-san-diego/`).
- **Bing Webmaster Tools + IndexNow:** Import GSC property into Bing Webmaster Tools and run `WP_INDEXNOW_KEY=<your-generated-key> node scripts/indexnow-manifest.mjs --submit` to push all **203 canonical URLs** immediately.
- **Google Business Profile & Citations:** Set Primary Category **`Painter`** + secondary categories (**`Drywall contractor`**, **`Pressure washing service`** where offered), populate pre-defined GBP services, link `https://wppaint.com/?utm_source=gbp&utm_medium=organic&utm_campaign=profile`, upload 3–5 real geo-relevant job photos/week, sync NAP + CSLB `#1134028` across Apple Business Connect, Bing Places, Yelp, Houzz, Nextdoor, BBB, and Vista Chamber of Commerce, and launch a zero-friction SMS/QR review loop (no gating/incentives).

### 30 / 60 / 90-Day Measurement Milestones
| Window | KPI Focus | Concrete Optimization Actions |
|---|---|---|
| **Day 30** | Indexation ratio (`>= 95%` submitted URLs indexed), CrUX/Lab CWV green, 0 5xx/404s, initial impressions across Buckets A–E | Fix any crawl/canonical anomalies; push updates via IndexNow; audit top landing queries in GSC; inspect `"Discovered / Crawled - currently not indexed"` and add 2–3 contextual hub links where needed. |
| **Day 60** | Striking-distance queries (GSC positions **8–20**), low-CTR pages (`CTR < 2%` in top 10), cannibalization audit (`>= 2` pages sharing `>= 10%` impressions on `>= 50`-imp queries) | Rewrite titles/metas on high-impression low-CTR pages; add missing PAA H2/FAQ sections matching real GSC queries; merge or differentiate cannibalizing pages. |
| **Day 90** | **5,000+ daily GSC impressions target**, qualified leads vs. booked site visits by bucket/city/device | Double down on top-performing calculator/color/cost clusters; refresh `<lastmod>` only on genuinely updated pages; publish fresh verified North County case studies. |

### Rollback Procedure (If Launch Fails)
1. **Trigger Conditions:** Lost leads (5xx on `/api/estimates`), accidental PII exposure, broken navigation/404 spike, or unintended `noindex` left live.
2. **Immediate Action:** Freeze writes/forms (fall back to visible phone `(760) 421-3216` & `info@wppaint.com`), snapshot any post-cutover Postgres leads by UUID, revert Vercel production alias to the last verified deployment (instant rollback), never revert DNS blindly unless host-level failure occurred, re-test synthetic lead flow, and notify owner.
