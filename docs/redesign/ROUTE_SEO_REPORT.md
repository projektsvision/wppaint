# West Pacific Painting Inc. — Route & SEO Reconciliation Report

**Site:** `https://wppaint.com/` · **Base commit:** `d901620` · **Node:** `v22.18.0` · **Content timestamp (`contentDate`):** `2027-01-01`  
**Build state:** Private `noindex` draft (Phase 0 owner sign-off pending; `content/release-gates.json` = `0/6` approved)

---

## 1. Route Reconciliation Summary

Every path discovered from the live rendered directory (`WEST_PACIFIC_ROUTES.json` / `docs/redesign/route-ledger.json`, **205** paths) was reconciled 1-to-1 against `content/routes.json` (**205** canonical routes). Zero routes were deleted or fabricated.

| Group | Canonical Routes | Indexable When Public (`WP_PUBLIC=1`) | Robots Directive (Public) | Template Role |
|---|---:|---:|---|---|
| Top-level core & hubs (`core`) | 13 | 13 | `index,follow,max-image-preview:large,max-snippet:-1` | Home, 6 hubs, company, conversion, HTML directory |
| Legal policies (`legal`) | 2 | 0 | `noindex,follow` | `/privacy-policy/`, `/terms/` |
| Services (`/services/*`) | 18 | 18 | `index,follow,max-image-preview:large,max-snippet:-1` | Residential, commercial, HOA & specialty services |
| Service areas (`/service-areas/*`) | 18 | 18 | `index,follow,max-image-preview:large,max-snippet:-1` | 18 North County San Diego communities (31 unique ZIPs / 32 city-ZIP mappings) |
| Painting ideas (`/projects/*`) | 6 | 6 | `index,follow,max-image-preview:large,max-snippet:-1` | Honest finish guides (pending client job evidence) |
| Painting guides (`/resources/*`) | 50 | 50 | `index,follow,max-image-preview:large,max-snippet:-1` | Cost, color, prep, coating & HOA guides |
| Interactive tools (`/tools/*`) | 18 | 18 | `index,follow,max-image-preview:large,max-snippet:-1` | Ungated calculators, selectors, visualizer & ZIP checker |
| Standalone FAQs (`/faq/*`) | 80 | 80 | `index,follow,max-image-preview:large,max-snippet:-1` | 51 visual surface/defect answers + 29 text-first answers |
| **Total canonical HTML routes** | **205** | **203** | **203 indexable + 2 legal `noindex,follow`** | Plus `404.html` (`noindex,nofollow`, true HTTP `404`) |

### Reconciled Path Mismatch & Permanent Redirects

- **Spec vs. live/repo mismatch resolved:** The companion inventory listed `/faq/how-to-paint-exterior-walls-in-95-degree-inland-heat/`, whereas live `wppaint.com` and `content/routes.json` both serve `/faq/can-you-paint-exterior-walls-in-95-degree-inland-heat/`. The live/repo path remains canonical, and a 1-hop permanent `301` redirect (with and without trailing slash) was added in both `vercel.json` and `src/server.ts`.

| Source (`vercel.json` / `src/server.ts`) | Type | Destination | Status |
|---|---|---|---|
| `https://www.wppaint.com/:path*` | Host redirect (`permanent: true`) | `https://wppaint.com/:path*` | Configured |
| `/about-us/` and `/about-us` | Legacy 1-hop (`permanent: true`) | `/about/` | Configured & tested |
| `/gallery/` and `/gallery` | Legacy 1-hop (`permanent: true`) | `/projects/` | Configured & tested |
| `/faq/how-to-paint-exterior-walls-in-95-degree-inland-heat/` and no-slash | Reconciled spec slug (`permanent: true`) | `/faq/can-you-paint-exterior-walls-in-95-degree-inland-heat/` | Configured & tested |
| Any non-trailing-slash directory route | Vercel `trailingSlash: true` / `src/server.ts` | `/<path>/` (preserves query string) | Configured & tested |
| Legacy `wppaint.com` indexed URLs (GSC export) | 1-to-1 thematic 301s | Equivalent canonical route | **Pending Phase 0 owner export** |

### Observations vs. Implemented Metadata & Anchor Changes

- **Observed baseline (`d901620`):** All 205 routes returned `200` with unique titles/descriptions, but `/projects/*` used unverified `"before and after"` / `"case study"` titles/H1s against stock photos, utility/legal routes emitted `FAQPage` JSON-LD without matching visible accordions, sitemaps stamped build-day `today` as `<lastmod>`, and 100 Semrush priority keywords were not systematically mapped to target service/city/resource pages.
- **Implemented changes (0 URLs moved or removed):**
  - **8 H1 updates:** `/` (`Painters in Vista & North County San Diego`), `/projects/` (`Painting ideas & finish guides`), and all 6 `/projects/*` routes reframed to honest finish-guide headlines while preserving every URL slug.
  - **Metadata updates:** **38** `<title>` tags and **40** `<meta name="description">` tags updated across `content/faqs.json` (32 Semrush-mapped routes + honest `/projects/*` framing). All 205 titles remain unique (`<= 60` chars) and all 205 descriptions remain unique.
  - **Preserved inbound anchors & handoffs:** `#budget`, `#services`, `#process-band`, `#coastal-standards`, `#technical-standards`, `#north-county`, `#planning-faq`, `#home-tools`, plus `/free-estimate/?from=planner`, `?service=`, `?type=`, and `?area=` handoffs.
  - **Zero production boilerplate:** Automated crawl verifies zero occurrences of `Illustrative photograph`, `Design reference only`, `Illustrative photos of property types`, `Illustrative Planning Scenario`, `Key takeaway`, or leaked `undefined`/`NaN`.

---

## 2. Complete 100/100 Semrush Keyword-to-Route Mapping

Source: `docs/redesign/semrush-map.json` (from `WEST_PACIFIC_100_KEYWORDS.csv`) verified against rendered HTML by `scripts/semrush-check.mjs` (`docs/qa/phase-6/semrush-check.json`).

- **Coverage:** **100 / 100** keywords mapped across **32** canonical routes (`0` unmapped, `0` missing in built HTML).
- **Cluster split:** `cluster-1` (Coastal Cities): **26** · `cluster-2` (Inland & Hub Areas): **20** · `cluster-3` (Commercial / HOA / Multi-Unit): **16** · `cluster-4` (Core Residential Services & Guides): **38**.
- **Rendered HTML placement counts:** `<main>` body/FAQ/sections: **100/100** · `<h1>/<h2>/<h3>`: **49** (`<h1>`: **3**) · `<meta description>`: **48** · `<title>`: **31**.

| Target Route | Cluster | Qty | HTML Hits (`T/H/D/M`) | Mapped Semrush Keywords |
|---|---|---:|---|---|
| `/service-areas/` | cluster-2 | 1 | `1 / 0 / 1 / 1` | north san diego painters |
| `/service-areas/carlsbad/` | cluster-1 | 8 | `1 / 2 / 1 / 8` | painters carlsbad; carlsbad painters; carlsbad house painters; painters in carlsbad ca; painting contractor carlsbad; painter carlsbad; commercial painting carlsbad ca; commercial painting la costa carlsbad ca |
| `/service-areas/del-mar/` | cluster-1 | 3 | `1 / 2 / 1 / 3` | commercial painting del mar ca; painters del mar; painting contractor del mar |
| `/service-areas/encinitas/` | cluster-1 | 5 | `1 / 2 / 1 / 5` | painters encinitas; painting contractor encinitas; kitchen cabinet painting encinitas ca; commercial painting leucadia ca; commercial painting olivenhain ca |
| `/service-areas/escondido/` | cluster-2 | 2 | `1 / 2 / 2 / 2` | painters in escondido; cabinet refinishing escondido |
| `/service-areas/fallbrook/` | cluster-2 | 1 | `1 / 1 / 1 / 1` | house painting services in fallbrook |
| `/service-areas/lake-san-marcos/` | cluster-2 | 1 | `1 / 1 / 1 / 1` | painter lake san marcos |
| `/service-areas/oceanside/` | cluster-1 | 10 | `1 / 4 / 1 / 10` | interior painting services oceanside; painters oceanside ca; painting contractor oceanside; exterior painting oceanside; oceanside painting; painters in oceanside; painting company oceanside; commercial painting oceanside ca; cabinet refinishing oceanside; stucco paint oceanside |
| `/service-areas/poway/` | cluster-2 | 7 | `1 / 3 / 2 / 7` | cabinet refinishing poway; commercial painting poway ca; exterior house painters poway ca; residential painters poway ca; painting contractor poway; cabinet painters poway ca; interior house painters poway ca |
| `/service-areas/rancho-penasquitos/` | cluster-2 | 1 | `1 / 1 / 1 / 1` | commercial painting rancho penasquitos ca |
| `/service-areas/rancho-santa-fe/` | cluster-2 | 3 | `1 / 2 / 1 / 3` | cabinet refinishing rancho santa fe; painting contractor rancho santa fe; commercial painting rancho santa fe ca |
| `/service-areas/san-marcos/` | cluster-2 | 3 | `2 / 3 / 3 / 3` | exterior house painter san marcos; painter san marcos; commercial painting san marcos ca |
| `/service-areas/vista/` | cluster-2 | 1 | `1 / 1 / 1 / 1` | painter vista |
| `/services/cabinet-refinishing/` | cluster-4 | 10 | `1 / 3 / 2 / 10` | cabinet refinishing near me; cabinet painting service; cabinet painting contractor; cabinet refinishers near me; cabinet refinishing contractors; kitchen cabinet refinishing contractors; professional kitchen cabinet painting near me; refinish kitchen cabinets near me; who paints kitchen cabinets near me; kitchen cabinet painting san diego county ca |
| `/services/commercial-hoa-painting/` | cluster-3 | 2 | `1 / 1 / 2 / 2` | hoa / multi-unit residential painting san diego; property management painters |
| `/services/commercial-painting/` | cluster-3 | 7 | `1 / 2 / 2 / 7` | commercial exterior painting; commercial exterior painters; commercial painting san diego county ca; commercial repaints; professional commercial painters; professional commercial painting; commercial paint services |
| `/services/condominium-painting/` | cluster-3 | 3 | `1 / 1 / 2 / 3` | condo painters; apartment & condo painting san diego; condo painting services |
| `/services/deck-fence-staining/` | cluster-4 | 1 | `1 / 1 / 1 / 1` | deck staining san diego |
| `/services/drywall-repair/` | cluster-4 | 5 | `1 / 3 / 3 / 5` | drywall repair and painting; painting and drywall repair near me; drywall repair services; drywall repair and paint; do painters fix drywall |
| `/services/exterior-painting/` | cluster-4 | 2 | `1 / 1 / 2 / 2` | exterior painting services near me; exterior repainting |
| `/services/hoa-painting/` | cluster-3 | 2 | `1 / 1 / 2 / 2` | hoa painting contractor; hoa painters |
| `/services/interior-painting/` | cluster-4 | 5 | `1 / 1 / 3 / 5` | interior painters; interior house painters near me; interior painting service; interior house painting services; residential interior painting services |
| `/services/multifamily-painting/` | cluster-3 | 1 | `1 / 1 / 1 / 1` | multifamily painting contractors |
| `/services/office-painting/` | cluster-3 | 1 | `1 / 1 / 1 / 1` | commercial interior paint contractor |
| `/services/popcorn-ceiling-removal/` | cluster-4 | 1 | `0 / 1 / 1 / 1` | popcorn ceiling removal near me |
| `/services/residential-painting/` | cluster-4 | 6 | `1 / 2 / 3 / 6` | residential painting; local house painters; interior and exterior painting; residential house painting; house painting near me; house painting quotes near me |
| `/services/stucco-painting/` | cluster-4 | 3 | `1 / 1 / 1 / 3` | stucco repair and painting; stucco painter near me; exterior stucco painters near me |
| `/resources/best-kitchen-cabinet-paint-colors-san-diego/` | cluster-4 | 1 | `0 / 1 / 1 / 1` | what is the most popular kitchen cabinet color |
| `/resources/drywall-repair-and-texture-matching-cost/` | cluster-4 | 1 | `1 / 1 / 1 / 1` | drywall texture cost |
| `/resources/exterior-paint-for-southern-california/` | cluster-4 | 1 | `1 / 1 / 1 / 1` | how to paint a stucco exterior |
| `/resources/how-north-south-coastal-light-changes-paint-color/` | cluster-4 | 1 | `1 / 1 / 1 / 1` | choosing interior paint colors for your house |
| `/resources/kitchen-cabinet-painting-cost-per-door/` | cluster-4 | 1 | `1 / 1 / 1 / 1` | professional kitchen cabinet painting cost |

*`T` = `<title>`, `H` = `<h1>/<h2>/<h3>`, `D` = `<meta name="description">`, `M` = `<main>` rendered text.*

---

## 3. Sitemap, Robots & AI Discovery Alignment

In draft mode (`WP_PUBLIC` unset), `src/build.ts` emits a locked-down `robots.txt` (`Disallow: /`) and an empty `sitemap.xml` (`0` URLs). When built with `WP_PUBLIC=1` (after Phase 0 sign-off), `src/build.ts` emits the full aligned discovery suite using real `contentDate` (`2027-01-01`, computed from the newest mtime of `content/{routes,pages,editorial,faqs}.json`) for every `<lastmod>` tag:

| Discovery File | URL / Entry Count | Notes |
|---|---:|---|
| `/sitemap-index.xml` | 6 child sitemaps | Referenced by `robots.txt`; union strictly equals 203 canonical indexable URLs (0 duplicates) |
| `/sitemap-core.xml` | 19 URLs | 13 core pages/hubs + 6 `/projects/*` guides |
| `/sitemap-services.xml` | 18 URLs | All `/services/*` pages |
| `/sitemap-areas.xml` | 18 URLs | All `/service-areas/*` pages |
| `/sitemap-resources.xml` | 50 URLs | All `/resources/*` guides |
| `/sitemap-tools.xml` | 18 URLs | All `/tools/*` interactive pages |
| `/sitemap-faq.xml` | 80 URLs | All `/faq/*` standalone answers |
| `/sitemap.xml` | 203 URLs | Flat canonical fallback matching the exact 203-URL union; excludes `/privacy-policy/` & `/terms/` |
| `/sitemap/` (HTML directory) | 205 links | Verified 100% aligned to all 203 indexable URLs plus the 2 legal links |
| `/robots.txt` | — | `Allow: /`, `Disallow: /api/`, explicit `Allow: /` + `Disallow: /api/` for `GPTBot`, `ClaudeBot`, `PerplexityBot`, `OAI-SearchBot`, `Google-Extended`, `CCBot`, plus `Sitemap: https://wppaint.com/sitemap-index.xml` |
| `/llms.txt` & `/llms-full.txt` | 203 summaries | Structured markdown directory + full knowledge index (service areas, ZIPs, topics, summaries, spec titles) |
| `/<WP_INDEXNOW_KEY>.txt` | 1 key file | Generated at build time when `WP_INDEXNOW_KEY` matches `/^[a-zA-Z0-9-]{8,128}$/` |

---

## 4. Structured Data (`application/ld+json`) Cleanup Summary

Verified across all 205 built HTML files in `dist/site/`:

| Schema Type (`@graph`) | Pages | Cleanup & Integrity Rules Enforced |
|---|---:|---|
| `HousePainter` + `LocalBusiness` | 205 | **3 full entity nodes** (`/`, `/about/`, `/contact/` with raster `logo.png` 480×107, `hasCredential` CSLB `#1134028`, hours, `hasOfferCatalog`, `areaServed` 18 cities); **202 compact `@id` nodes** on subpages. Zero fake `AggregateRating`, reviews, or branch offices. |
| `WebSite` | 205 | Linked via `@id: https://wppaint.com/#website` and `publisher: #organization`. |
| `WebPage` (`AboutPage`: 1, `ContactPage`: 1, `CollectionPage`: 7, base: 196) | 205 | Added explicit `mainEntity: { "@id": ... }` pointer to primary entity; removed stale `SpeakableSpecification` (`.tldr`); aligned `dateModified` to real `contentDate`; synced `primaryImageOfPage` & `og:image` dimensions from `content/media-manifest.json`. |
| `BreadcrumbList` | 204 | Emitted on every non-home route. |
| `ItemList` | 6 | All 6 category hubs (`/services/`, `/service-areas/`, `/projects/`, `/resources/`, `/tools/`, `/faq/`). |
| `Service` | 36 | 18 `/services/*` + 18 `/service-areas/*`. Removed misused `DefinedRegion` arrays on `service-areas` `areaServed`, leaving a clean `City` + `containedInPlace` (`San Diego County, CA`) entity. |
| `Article` | 130 | 50 `/resources/*` + 80 `/faq/*` with `datePublished: "2026-12-31"`, `dateModified: contentDate`, `wordCount`, and `Organization` author/publisher. |
| `WebApplication` | 18 | All 18 `/tools/*` (`isAccessibleForFree: true`, `price: 0 USD`). |
| `CreativeWork` | 6 | All 6 `/projects/*` finish guides. |
| `HowTo` | 1 | `/our-process/` step-by-step walkthrough. |
| `FAQPage` | 191 | **Cleaned up from 205 → 191:** removed from all **14** non-FAQ routes (6 hubs + `/about/`, `/our-process/`, `/reviews/`, `/contact/`, `/free-estimate/`, `/sitemap/`, `/privacy-policy/`, `/terms/`). Enforced 100% exact Q&A text parity with rendered `<details>` markup across all 191 pages. |

Also removed legacy `<link rel="preload" as="image">` head tags that pointed to obsolete WebP paths and mismatched responsive `<picture>` AVIF/WebP candidates.

---

## 5. Remaining Phase 0 Owner SEO Blockers

Do **not** lift indexing blocks until the owner closes these items in `content/release-gates.json` and `vercel.json`:

1. **Global `X-Robots-Tag: noindex, nofollow` in `vercel.json`:** Intentionally active on `/(.*)` until cutover. Must be removed from `/(.*)` and narrowed to `/api/(.*)` only at launch (see [RELEASE_ROLLBACK.md](./RELEASE_ROLLBACK.md)).
2. **Legacy `wppaint.com` GSC / server URL export (`legacy_301_map_approved`):** Owner must export all currently indexed legacy URLs and approve 1-to-1 thematic 301 entries in `vercel.json` before DNS cutover.
3. **Owner business, license & GBP verification (`company_license_verified`, `verified_reviews_and_gbp_ready`):** Confirm Vista HQ / service-area GBP profile, Google Place ID, hours, phone/SMS, and CSLB `#1134028` / insurance disclosures.
4. **Pricing & coverage sign-off (`pricing_and_coverage_signed_off`):** Confirm the 18 cities / 31 unique ZIPs (`32` mappings, shared `92078`) in `content/coverage.json` and confirm dollar-free scope mode vs. approved `content/pricing.json`.
5. **Real project photography (`real_project_photos_supplied`):** Until supplied, `/projects/*` remains honestly framed as finish guides (see [MEDIA_REGISTER.md](./MEDIA_REGISTER.md)).
6. **Final verification pass (`PENDING_FINAL_RUN`):** Final `npm run gates` (P0–P6) and LHCI mobile/desktop 100/100 runs will be recorded in [WALKTHROUGH.md](./WALKTHROUGH.md).
