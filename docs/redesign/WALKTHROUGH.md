# West Pacific Painting Inc. — Sitewide Redesign Walkthrough

**Site:** `https://wppaint.com/` · **Base commit:** `d901620` · **Status:** Reviewable local/preview build (private `noindex` draft; zero production data changed, zero live leads sent)

Companion handoff docs:
- [ROUTE_SEO_REPORT.md](./ROUTE_SEO_REPORT.md) — 205-route reconciliation, 100/100 Semrush keyword map, sitemaps & schema cleanup
- [MEDIA_REGISTER.md](./MEDIA_REGISTER.md) — 56 stock sources → 458 AVIF/WebP derivatives, byte budgets, flagged assets & client shot list
- [RELEASE_ROLLBACK.md](./RELEASE_ROLLBACK.md) — Vercel production cutover runbook & zero-lead-loss rollback procedure

---

## 1. Design Direction — "North County in natural light"

- **Visual system (`src/style.css`):** Preserves West Pacific's approved indigo (`#232265`), gold CTA (`#E5BC59` / hover `#E0AC4D` with `#232265` text, ~7.8:1 contrast), locally hosted `Manrope` (`23.0 KiB`), and roller monogram (`brand.svg` / `symbol.svg`). Introduces warmer daylight editorial surfaces (`paper #FAF7F0`, `white #FFFFFF`, `mist #EEF0F1`, coastal `sage #D6E4DC`, inland `sand #F1E4D0`, `clay #CD896B`) with `0` raw hex or `rgb()` color literals outside `:root`.
- **Homepage opening & 10-band rhythm (`src/layout.ts`):** Replaced the framed opening box, property switcher, chip rail, and dense middle essays with a full-bleed sunlit stucco hero + opaque paper left text panel (dedicated 16:10 `home-mobile` crop on phones so CTA stays above the fold), followed by 3 direct audience paths (Residential / Commercial / HOA), `"Look closely at the finish"` cabinet showcase, dark-indigo `"Before the first coat"` 3-step prep strip, `"Try a color in daylight"` preview, Coastal vs. Inland comparison, Finishes trio, North County ZIP checker + cities, Planning FAQs + featured guides, and a calm closing CTA.
- **Signature interaction:** Homepage Band 5 (`data-daylight`) lets visitors switch a sunlit living-room wall across 4 pre-rendered masked previews (`Original`, `Sea glass #87ADA6`, `Warm shell #EFE3CF`, `Clay #AC6552`, `10–25 KiB` each fetched on demand — keeping `studio.js` off the homepage bundle) and carry that exact swatch straight into `/tools/color-visualizer/?scene=Interior&color=<name>`.
- **Footer attribution:** Verified on all 205 pages — `"Powered by Projekts"` linking to `https://projektsvision.com` (`rel="noopener"`).

---

## 2. Verified Before / After Metrics

Baseline measurements from `docs/redesign/route-ledger.json` (commit `d901620`). Redesigned metrics from the final `docs/redesign/after-metrics.json` capture and `docs/redesign/after/` renders.

| Route & Metric | Baseline (`d901620`) | Redesigned | Delta / Impact |
|---|---:|---:|---|
| **Homepage `/` — Desktop height (`1440px`)** | `9,941 px` | **`9,223 px`** | `-718 px` (`-7.2%`), 20 unique non-repeating photos, CTA bottom `532 px` (above fold) |
| **Homepage `/` — Mobile height (`390px`)** | `20,671 px` | **`14,989 px`** | `-5,682 px` (`-27.5%`), CTA bottom `608 px` (visible on first screen) |
| **Color Visualizer — Tool top (`1440px` / `390px`)** | `652 px` / `995 px` | **`214 px` / `326 px`** | **`-67%` desktop / `-67%` mobile** — interactive tool opens immediately |
| **Cost Calculator — Tool top (`1440px` / `390px`)** | `681 px` / `1,003 px` | **`238 px` / `326 px`** | **`-65%` desktop / `-67%` mobile** — calculator controls lead the page |
| **Free Estimate `/free-estimate/` — Height (`1440px` / `390px`)** | `7,569 px` / `13,720 px` | **`1,474 px` / `2,361 px`** | **`-80.5%` / `-82.8%`** — 5-step `mailto:` wizard replaced with 1-screen short form; first input at `311 px` / `242 px`; real `POST /api/estimates` delivery |
| **Contact `/contact/` — Height (`1440px` / `390px`)** | `10,068 px` / `18,736 px` | **`1,815 px` / `3,215 px`** | **`-82%` / `-83%`** — direct Call / Text / Email + hours first alongside short callback form |
| **Painting Ideas `/projects/` — Height (`1440px` / `390px`)** | `10,707 px` / `20,173 px` | **`4,053 px` / `8,096 px`** | **`-62%` / `-60%`** — reframed honestly as `"Painting ideas & finish guides"` |
| **Service Areas `/service-areas/` — Height (`1440px` / `390px`)** | `10,294 px` / `20,526 px` | **`3,630 px` / `8,201 px`** | **`-65%` / `-60%`** — live ZIP checker leads directly above 3-region directory |
| **Privacy Policy `/privacy-policy/` — Height (`1440px` / `390px`)** | `7,458 px` / `13,921 px` | **`2,728 px` / `7,469 px`** | **`-63%` / `-46%`** — clean reading layout, 0 decorative hero photos |
| **Site Directory `/sitemap/` — Height (`1440px` / `390px`)** | `13,105 px` / `31,224 px` | **`6,163 px` / `17,196 px`** | **`-53%` / `-45%`** — scannable 205-link directory, 0 decorative hero photos |
| **Horizontal overflow (`320px`, `390px`, `1440px`, `200%` text zoom)** | `0` | **`0`** | Zero horizontal scroll across all measured routes and breakpoints |

---

## 3. Before / After Screenshot Evidence

All **52** baseline captures live in `docs/redesign/before/` and all **30** redesigned captures live in `docs/redesign/after/`:

| Route | Desktop (`1440×900`) Before → After | Mobile (`390×844`) Before → After |
|---|---|---|
| `/` (Home) | [before fold](./before/home--1440x900--fold.png) · [before full](./before/home--1440x900--full.png) → [after fold](./after/home--1440x900--fold.png) · [after full](./after/home--1440x900--full.png) | [before fold](./before/home--390x844--fold.png) · [before full](./before/home--390x844--full.png) → [after fold](./after/home--390x844--fold.png) · [after full](./after/home--390x844--full.png) |
| `/services/cabinet-refinishing/` | [before fold](./before/services-cabinet-refinishing--1440x900--fold.png) · [before full](./before/services-cabinet-refinishing--1440x900--full.png) → [after fold](./after/services-cabinet-refinishing--1440x900--fold.png) · [after full](./after/services-cabinet-refinishing--1440x900--full.png) | [before fold](./before/services-cabinet-refinishing--390x844--fold.png) · [before full](./before/services-cabinet-refinishing--390x844--full.png) → [after fold](./after/services-cabinet-refinishing--390x844--fold.png) · [after full](./after/services-cabinet-refinishing--390x844--full.png) |
| `/tools/color-visualizer/` | [before fold](./before/tools-color-visualizer--1440x900--fold.png) · [before full](./before/tools-color-visualizer--1440x900--full.png) → [after fold](./after/tools-color-visualizer--1440x900--fold.png) · [after full](./after/tools-color-visualizer--1440x900--full.png) | [before fold](./before/tools-color-visualizer--390x844--fold.png) · [before full](./before/tools-color-visualizer--390x844--full.png) → [after fold](./after/tools-color-visualizer--390x844--fold.png) · [after full](./after/tools-color-visualizer--390x844--full.png) |
| `/free-estimate/` | [before fold](./before/free-estimate--1440x900--fold.png) · [before full](./before/free-estimate--1440x900--full.png) → [after fold](./after/free-estimate--1440x900--fold.png) · [after full](./after/free-estimate--1440x900--full.png) | [before fold](./before/free-estimate--390x844--fold.png) · [before full](./before/free-estimate--390x844--full.png) → [after fold](./after/free-estimate--390x844--fold.png) · [after full](./after/free-estimate--390x844--full.png) |
| `/contact/` | [before fold](./before/contact--1440x900--fold.png) · [before full](./before/contact--1440x900--full.png) → [after fold](./after/contact--1440x900--fold.png) · [after full](./after/contact--1440x900--full.png) | [before fold](./before/contact--390x844--fold.png) · [before full](./before/contact--390x844--full.png) → [after fold](./after/contact--390x844--fold.png) · [after full](./after/contact--390x844--full.png) |
| `/projects/` | [before fold](./before/projects--1440x900--fold.png) · [before full](./before/projects--1440x900--full.png) → [after fold](./after/projects--1440x900--fold.png) | [before fold](./before/projects--390x844--fold.png) · [before full](./before/projects--390x844--full.png) → [after fold](./after/projects--390x844--fold.png) |
| `/service-areas/` | [before fold](./before/service-areas--1440x900--fold.png) → [after fold](./after/service-areas--1440x900--fold.png) | [before fold](./before/service-areas--390x844--fold.png) → [after fold](./after/service-areas--390x844--fold.png) |
| `/tools/painting-cost-calculator/` | [before fold](./before/tools-painting-cost-calculator--1440x900--fold.png) → [after fold](./after/tools-painting-cost-calculator--1440x900--fold.png) | [before fold](./before/tools-painting-cost-calculator--390x844--fold.png) → [after fold](./after/tools-painting-cost-calculator--390x844--fold.png) |
| `/privacy-policy/` | [before fold](./before/privacy-policy--1440x900--fold.png) → [after fold](./after/privacy-policy--1440x900--fold.png) | [before fold](./before/privacy-policy--390x844--fold.png) → [after fold](./after/privacy-policy--390x844--fold.png) |
| `/sitemap/` | [before fold](./before/sitemap--1440x900--fold.png) → [after fold](./after/sitemap--1440x900--fold.png) | [before fold](./before/sitemap--390x844--fold.png) → [after fold](./after/sitemap--390x844--fold.png) |

Additional baseline reference captures preserved in `./before/` for `/about/`, `/our-process/`, `/reviews/`, `/services/`, `/service-areas/vista/`, `/projects/exterior-home-transformation/`, `/resources/`, `/resources/house-painting-cost-san-diego/`, `/faq/`, and `/tools/`.

---

## 4. Changed Template Families & Interactions

Replaced the previous uniform `"hero → summary → technical guide → steps → matrix → FAQs"` layout with task-specific templates across all 205 routes (`src/layout.ts`, `src/pages.ts`, `src/forms.ts`, `src/tool-page.ts`, `src/form.ts`, `src/ui.ts`):

| Template Family | Routes | Key Structural & Behavioral Changes |
|---|---:|---|
| **Global chrome & nav** | 205 | Light sticky header (`Services`, `Areas`, `Painting ideas`, `Guides`, disclosure `Tools` menu with 5 shortcuts + `"All painting tools"`, `About`, visible phone, gold CTA); keyboard/Escape focus management; scroll-triggered mobile bottom `.dock` hidden on forms/typing/contact. |
| **Homepage (`/`)** | 1 | 10-band photo-led sequence, full-bleed hero, Band 5 pre-rendered daylight swatch selector, inline Band 8 ZIP checker, preserved inbound anchors (`#budget`–`#home-tools`). |
| **Forms (`/free-estimate/`, `/contact/`)** | 2 | Single-screen short estimate (`What needs painting?` checkboxes, `Your name`, Phone/Email radio toggle that clears hidden validation & restores unsent text, optional `City or ZIP` with live `/api/coverage` check, optional `Project notes`, explicit consent, `Request my free estimate`) + shared short callback form on `/contact/`. Server-side delivery via `POST /api/estimates` (`api/[endpoint].js` → `src/hosted.ts`: PostgreSQL, Resend, or HMAC-signed Webhook) with UUID idempotency, removable `#context-bar` handoff from tools/services/cities, and honest `503` fallback (zero `mailto:` takeover). |
| **Services hub & details** | 19 | Photo-led 3-audience hub + grouped 18-service directory; bespoke `/services/cabinet-refinishing/` (`"Keep the layout. Change the finish."` 3-photo detail strip, door/drawer calculator CTA, collapsible primer/sheen spec table); distinct Residential, Commercial, and HOA audience callouts on all remaining 17 services. |
| **Service areas hub & cities** | 19 | Live ZIP checker placed first on `/service-areas/` above 3 regional columns; all 18 city pages pass `?area=<slug>` into the estimate form and preserve verified ZIP coverage checks. |
| **Painting ideas (`/projects/*`)** | 7 | Reframed honestly as `"Painting ideas & finish guides"` with reference-request links until owner supplies cleared client jobs; zero unverified `"before & after"` claims. |
| **Tools hub & all 18 tools** | 19 | Interactive tool controls moved directly under H1 + one-line intro; ungated live results, Reset, and `#transfer` handoff to `/free-estimate/?from=planner`. Visualizer adds non-drag `Before / Split / After` buttons (`0 / 50 / 100`), URL pre-selection, and `loadId` race guard. |
| **Resources & FAQ hubs + details** | 132 | `/resources/` opens with featured cost guide + category filter pills; `/faq/` adds live `#faq-search` + category filters; 50 guides open with author/date stamp + direct answer; 80 FAQ details split into **51 visual** defect/surface answers (with photo) and **29 text-first** abstract answers (no filler photo). |
| **Company, Legal, Sitemap & 404** | 7 | `/about/` (Vista HQ + CSLB lookup), `/our-process/` (photographed 3-stage strip + customer role per step), `/reviews/` (honest reference request + CSLB link, no fake stars/matrix), clean text-only `/privacy-policy/`, `/terms/`, `/sitemap/`, and true HTTP `404` `404.html`. |

---

## 5. Verification & Final Gate Results

Executed on frozen branch `redesign/north-county-2027` (`Node v22.18.0`, `HeadlessChrome/161.0.0.0`, `Lighthouse 12.8.2`, Windows 11 x64 / Ryzen 5 5600H). Full machine-readable evidence lives in `docs/qa/gates-report.json` and `docs/qa/lhci/summary.json`.

| Verification Gate / Suite | Command | Result | Key Metrics / Notes |
|---|---|---|---|
| **Phase 0** — Owner Evidence & Draft Safety Interlock | `npm run gate:p0` | **PASS** (2/2, `141 ms`) | Draft interlock verified; `--require-owner-signoff` stays armed until owner approves `content/release-gates.json` |
| **Phase 1** — Ponytail Lint, Format, Math (17 models) & Security Headers | `npm run gate:p1` | **PASS** (4/4, `16.3 s`) | Strict `tsc`, Prettier, CSS minifier, escaping, `HEAD` 429 + `Retry-After: 60` |
| **Phase 2** — Impeccable, Token Purity, WCAG 2.2 AA, 320px & 200% Zoom | `npm run gate:p2` | **PASS** (3/3, `88.7 s`) | `0` raw hex/rgb outside `:root`, `impeccable detect` = `0/206`, `0` axe-core WCAG 2.2 AA violations, `0` overflow at `320px` and `200%` text scale |
| **Phase 3** — 205-Page Crawl, Role-Tiered SEO, Semrush 100/100 & Link Graph | `npm run gate:p3` | **PASS** (4/4, `12.2 s`) | `crawl.mjs` (`0` errors, `0` orphans, max depth `2`), `search.mjs` (`205` mappings, `0` terms to inspect), `semrush-check.mjs` (**`100/100` matched**: `<title>`: 31, headings: 49, meta desc: 48, `<main>`: 100), `"Powered by Projekts"` on 205/205 pages |
| **Phase 4** — Multi-Browser E2E (Chromium / Firefox / WebKit), 18 Tools & Hosted Sinks | `npm run gate:p4` | **PASS** (5/5, `179.7 s`) | `leads.mjs`, `tools.mjs` (6 browser runs), `recovery.mjs`, 14 tools × 3 browsers, `test:hosted` (unconfigured `503` + mock Resend + mock HMAC Webhook) |
| **Phase 5** — Public Build (`WP_PUBLIC=1`), 6 Sitemaps, `llms*.txt` & Draft Restore | `npm run gate:p5` | **PASS** (4/4, `45.1 s`) | `203` canonical URLs 100% aligned across `sitemap.xml`, `sitemap-index.xml`, 6 bucket sitemaps, `/sitemap/`, `robots.txt`, `llms.txt`, `llms-full.txt`; automatic draft restore verified |
| **Phase 6** — IndexNow Manifest, Local Lab CWV (`CLS <= 0.05`, `LCP <= 2.5s`) & Rollback | `npm run gate:p6` | **PASS** (1/1, `26.4 s`) | Desktop 1440px, Mobile 390px, and Mobile 390px 4× CPU-throttled interaction (`< 200 ms`) |
| **Visual Verification** — 9 widths (`320–1920px`) × Chromium + Firefox + WebKit | `node scripts/visual.mjs 2` & `6` | **PASS** | Full 205-route crawl (`475` runs, `860` captures) reported `0` axe-core/overflow/JS/image errors; 320px header clear space fixed and verified (`13 17 []` + 4-template 320px check) |
| **Lighthouse CI — Desktop** (`.lighthouserc.desktop.json`, 24 rep. routes × 3 cold runs = 72 runs) | `node scripts/lhci-runner.mjs --mode=representative --runs=3 --workers=2` | **PASS (24/24)** | **100 / 100 / 100 / 100** pessimistic across all 24 representative routes (72/72 runs) |
| **Lighthouse CI — Mobile** (`.lighthouserc.mobile.json`, 24 rep. routes × 3 cold runs = 72 runs) | `node scripts/lhci-runner.mjs --mode=representative --runs=3 --workers=2` | **19/24 pessimistic 100; 24/24 A11y/BP/SEO = 100** | A11y: **100**, BP: **100**, SEO: **100** on all 24 routes. Perf pessimistic = **100** on 19/24 routes; 5 routes saw single-run 98–99 TBT jitter under `--workers=2` CPU contention (`/`: `[100,99,100]`, `/projects/`: `[99,100,100]`, `/faq/`: `[99,100,100]`, `/tools/color-visualizer/`: `[98,100,100]`, `/tools/painting-cost-calculator/`: `[99,99,100]`). Uncontended `--mode=pilot --runs=3 --workers=1` passed **4/4 at 100/100/100/100** on mobile & desktop. |
| **Non-Indexable / 404 LHCI Check** (`/privacy-policy/`, `/terms/`, `/missing/`) | `node scripts/lhci-runner.mjs` | **PASS (3/3)** | HTTP `200`/`200`/`404`, `noindex=true`, Perf/A11y/BP verified independently (18 runs) |
| **Section 10 Transfer Budgets** (`/` at `390px` & `1440px`) | `node scripts/lhci-runner.mjs` | **PASS (6/6)** | Mobile hero `35.44/180 KiB`, Desktop hero `86.94/320 KiB`, Card max `40.67/80 KiB`, Fonts `23.64/90 KiB`, First-route JS `6.09/110 KiB`, Initial mobile total `232.88/650 KiB` |

**Not yet executed (deferred to CI / pre-cutover):** full 203-route × 6-run (`1,218` reports) release-candidate Lighthouse sweep (`WP_PUBLIC=1 WP_ALLOW_UNAPPROVED_PREVIEW=1 npm run build:vercel && node scripts/lhci-runner.mjs --mode=full --runs=3 --workers=1`), manual screen-reader pass (VoiceOver / NVDA), physical iOS Safari & Android Chrome touch/keyboard testing, and post-launch CrUX p75 field data (LCP / INP / CLS).

---

## 6. Launch Blockers & Open Items

1. **All 6 Phase 0 owner gates unapproved (`content/release-gates.json` = `0/6`):** Business/CSLB confirmation, legacy `wppaint.com` 301 export, real client project photos (or sign-off on finish-guide framing), GBP/Place ID + permitted reviews, pricing/coverage sign-off, and legal/lead-ops review.
2. **Production lead delivery credentials not yet provisioned:** Must configure at least one of `WP_DATABASE_URL` (+ `db/schema.sql`), `WP_RESEND_API_KEY`, or `WP_LEAD_WEBHOOK_URL` in Vercel Production and verify 1 consented test lead reaches the live operator inbox (mock staging sinks passed locally; live inbox routing cannot be tested without owner credentials).
3. **Indexing blocks intentionally active:** `vercel.json` serves global `X-Robots-Tag: noindex, nofollow` and `WP_PUBLIC` is unset until cutover (see [RELEASE_ROLLBACK.md](./RELEASE_ROLLBACK.md)).
4. **CI release-candidate LHCI (`--workers=1`):** Re-run `node scripts/lhci-runner.mjs --mode=representative --runs=3 --workers=1` (and `--mode=full` on dedicated CI hardware) before production cutover to confirm `100/100/100/100` without dual-worker laptop CPU contention.
