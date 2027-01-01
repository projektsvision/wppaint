# West Pacific Painting Inc. — Media Rights & Asset Provenance Register

**Catalog source:** `content/media-catalog.json` (internal governance register — excluded from `dist/site`)  
**Derived manifest:** `content/media-manifest.json` (generated `2027-01-01T20:27:29Z` by `scripts/generate-media.mjs`)

---

## 1. Provenance & Rights Summary

| Metric | Verified Value | Governance Policy |
|---|---:|---|
| Source stock assets cataloged | **56** | **10** Unsplash (named creators) + **46** Pexels (verified source photo URLs) |
| Client-owned job photographs | **0** | Pending owner delivery (`real_project_photos_supplied` Phase 0 gate) |
| Permission status (all 56) | `licensed-stock-editorial` | Service, material & color illustration **only** — never `"Our work"`, testimonials, named job locations, or before/after project claims |
| Verified depicted locations | **0 / 56** (`null`) | No stock asset is attributed to Vista or any named North County job |
| Generated AVIF/WebP derivatives | **458 files** (`21.39 MiB` total) | 56 catalog assets (`219` width pairs × 2 = **438** files) + `home-mobile` 16:10 hero crop (`2` widths × 2 = **4** files) + 4 homepage daylight previews (`8` widths × 2 = **16** files) |
| Replacement priority tiers | `P1-hero`: **4** · `P1-project`: **13** · `P2-service`: **22** · `P3-editorial`: **17** | Replace `P1-hero` and `P1-project` first as real photography arrives |

### Protected Canvas Mask Sources (Do Not Resize)

Three source files power pixel-aligned canvas masks in `src/studio.ts` and `scripts/generate-media.mjs`. Keep their exact pixel dimensions intact when replacing editorial images:

- `prototype/assets/home-760.webp` — Exterior visualizer scene mask
- `assets/room.webp` (`600×900`) — Interior visualizer mask & homepage daylight color previews (`Original`, `Sea glass #87ADA6`, `Warm shell #EFE3CF`, `Clay #AC6552`)
- `assets/kitchen.webp` (`1200×900`) — Cabinets visualizer scene mask

---

## 2. Byte Budget Compliance Table

All 458 AVIF/WebP derivatives pass `scripts/generate-media.mjs` assertions with **0 overruns** and **0 upscaling** (every generated width is `<=` native source width).

| Asset Class | Target Budget | Peak AVIF (Verified) | Peak WebP (Verified) | Status |
|---|---:|---:|---:|---|
| Mobile homepage hero (`home-mobile`, 16:10 crop) | `<= 180.0 KiB` (`184,320 B`) | `home-mobile-768.avif`: **34.8 KiB** (`35,673 B`) | `home-mobile-768.webp`: **56.7 KiB** (`58,106 B`) | **PASS** (0 overruns) |
| Desktop homepage hero (`home`, 1440w served default) | `<= 320.0 KiB` (`327,680 B`) | `home-1440.avif`: **86.3 KiB** (`88,408 B`) | `home-1440.webp`: **141.9 KiB** (`145,340 B`) | **PASS** (0 overruns) |
| Desktop hero pool peak (`home/office/community/coast`, `>= 1440w`) | `<= 320.0 KiB` (`327,680 B`) | `coast-1920.avif`: **315.7 KiB** (`323,290 B`) | `coast-1920.webp`: **319.4 KiB** (`327,078 B`) | **PASS** (0 overruns) |
| Card & inline derivatives (`<= 768w`, all 56 assets) | `<= 80.0 KiB` (`81,920 B`) | `decking-768.avif`: **70.7 KiB** (`72,416 B`) | `coast-768.webp`: **79.4 KiB** (`81,280 B`) | **PASS** (0 overruns) |
| Homepage daylight previews (`640×400` / `1024×640`) | `<= 80 KiB` / `<= 180 KiB` | `10.2 KiB` (`640w`) / `17.2 KiB` (`1024w`) | `15.1 KiB` (`640w`) / `25.2 KiB` (`1024w`) | **PASS** (0 overruns) |
| Critical local font (`assets/manrope.woff2`) | `<= 90.0 KiB` | — | **23.0 KiB** (`23,588 B` WOFF2) | **PASS** |
| First-route marketing JS (`ui.js` + `events.js`, gzip) | `<= 110.0 KiB` | — | **4.7 KiB** (`4,841 B`; `style.css` gzip = **11.3 KiB**) | **PASS** |

---

## 3. Flagged Stock Items & `auditNotes` Register

Every asset carrying an audit flag or operational note in `content/media-catalog.json` (**18** total), cross-checked against live built routes in `dist/site/`:

### A. Do-Not-Assign / Quarantine Flags (4 Assets)

| Asset ID | Provider | Built Route Count | Audit Note (`content/media-catalog.json`) | Action Required |
|---|---|---:|---|---|
| **`hall`** | Pexels | **0** | Shows European `'TEMPELHOF'` chalkboard and non-US lock hardware — marked *"Do not assign to public pages"*. | **RESOLVED:** Swapped `src/layout.ts:417` to `door`. Verified unassigned (0 routes). Keep quarantined. |
| `garage` | Pexels | 0 | Prominent real-estate `'FOR SALE'` lawn sign in foreground. | Verified unassigned (0 routes). Keep quarantined. |
| `shop` | Pexels | 0 | Displays Parisian `'CAFÉ BLANC — 1er ARR.'` signage. | Verified unassigned (0 routes). Keep quarantined. |
| `rails` | Pexels | 0 | Shows steel construction stencil `'AJAX-mex.com'`. | Verified unassigned (0 routes). Keep quarantined. |

### B. Regional & Visual Replacement Flags (6 Assets)

| Asset ID | Priority | Built Route Count | Audit Note (`content/media-catalog.json`) | Current Mitigation |
|---|---|---:|---|---|
| `community` | `P1-hero` | 0 | Faint `'RIVOLI HOTEL'` signage on right facade and exposed brick base on left. | Unassigned on public pages; replace with genuine North County HOA exterior. |
| `decking` | `P3-editorial` | 0 | Dense evergreen forest background feels Pacific Northwest rather than Southern California. | Unassigned; pages use `veranda`, `patio`, `stain`, `fence`. |
| `palms` | `P2-service` | 8 | Portable toilet visible in lower-right corner (`x=74–78%, y=88–100%`). | Cropped tightly via `focalDesktop: 38% 32%` / `focalMobile: 36% 30%`; replace with clean North County streetscape/exterior. |
| `commons` | `P1-project` | 20 | Non-SoCal concrete complex aesthetic. | Replace with real North County HOA community photo (Request #4 below). |
| `lounge` | `P1-project` | 92 | Bare deciduous winter woods outside window. | Replace with sunlit North County interior living room photo. |
| `shade` | `P3-editorial` | 5 | European shutter style. | Replace with North County exterior raking-light stucco/trim detail. |

### C. Hero, Mask & Standard Priority Notes (8 Assets)

| Asset ID | Priority | Built Route Count | Operational Note |
|---|---|---:|---|
| `home` | `P1-hero` | 3 (`/`, `/about/`, `/contact/`) | Primary homepage opener & Exterior visualizer scene (`home-760.webp`); replace hero with verified North County residential exterior (Request #1). |
| `office` | `P1-hero` | 2 (`/`, `/services/`) | Commercial audience opener; replace with occupied North County commercial project (Request #4). |
| `coast` | `P1-hero` | 1 (`/`) | Portrait 2:3 orientation; pinned to `focalDesktop: 48% 56%`, `focalMobile: 48% 58%` to keep stucco roofline centered. |
| `kitchen` | `P1-project` | 0 (canvas mask) | Powers `src/studio.ts` Cabinets mask — never alter source `assets/kitchen.webp` dimensions. |
| `room` | `P1-project` | 0 (canvas + daylight) | Powers `src/studio.ts` Interior mask and 4 homepage daylight previews — never alter `assets/room.webp` dimensions. |
| `navy` | `P1-project` | 14 | Replace with verified West Pacific kitchen cabinet spray finish photo (Request #2). |
| `balcony` | `P2-service` | 29 | Replace with local Southern California HOA townhome or condominium photo (Request #4). |
| `block` | `P2-service` | 2 | Replace with local North County multi-family stucco exterior (Request #4). |

### Category Distribution Across All 56 Catalog Assets

`commercial` (10), `exterior` (8), `prep-process` (7), `wood-stain` (7), `cabinets` (5), `interior` (5), `hoa` (5), `trim-doors` (3), `defects-finishes` (2), `hero-residential` (1), `hero-commercial` (1), `hero-hoa` (1), `hero-coastal` (1). Full per-asset source URLs, creators, licenses, focal points, and alt texts are tracked in `content/media-catalog.json`.

---

## 4. Prioritized Real-Photo Request List for West Pacific

Supplying these **4 priority photo sets** with written client/property-manager permission replaces the highest-visibility stock imagery across the homepage, core services, and `/projects/*` — and unblocks converting `/projects/*` from finish guides into genuine documented West Pacific case studies.

| Priority | Subject to Shoot | Required Shots & Framing | Replaces / Unblocks |
|---:|---|---|---|
| **1** | **Matched Exterior Before & After** (Vista / North County stucco home) | (a) Wide hero elevation in natural morning or late-afternoon sun (`>= 1920px` landscape, quiet negative space on left third for headline panel); (b) **same-angle, same-distance** before/after pair showing prep & finish change; (c) tight detail of stucco-to-trim cut line or fascia corner. | `/` hero (`home`), `/services/exterior-painting/`, `/services/stucco-painting/`, `/projects/exterior-home-transformation/` |
| **2** | **Kitchen Cabinet Spray Sequence** | (a) Wide completed kitchen in natural light; (b) prep/masking or fine-finish spray step (numbered doors or masked boxes); (c) close-up in raking side light showing smooth shaker panel/door edge with zero brush marks. | `/` Band 3 finish story, `/services/cabinet-refinishing/`, `/projects/kitchen-cabinet-refinishing/` (`blue`, `whitework`, `navy`, `island`) |
| **3** | **Real Team / Crew Action Shot** | Natural working shots of West Pacific crew masking windows, cutting in trim, or walking a scope with a clipboard on an active Vista/North County site (real PPE, clean drop cloths, no staged handshakes; obtain employee/crew release). | `/` Band 4 (`"Before the first coat"`), `/about/`, `/our-process/` (`brush`, `plaster`, `sleeve`, `plans`) |
| **4** | **Occupied Commercial or HOA Community Project** | (a) Clean North County office/retail interior corridor or reception showing crisp drywall/trim paint lines (no third-party client logos or readable personal info); **and/or** (b) sunlit Southern California multi-building stucco HOA courtyard/townhomes with clean walkways and railings. | `/` Band 2 audience cards, `/services/commercial-painting/`, `/services/hoa-painting/`, `/projects/commercial-property-painting/`, `/projects/hoa-community-repaint/` (`office`, `commons`, `balcony`, `community`, `block`) |

### Capture & Ingestion Checklist for Client Photos

1. **Resolution & framing:** Minimum `1920px` wide (landscape 3:2 or 16:10) for hero placements; minimum `1280px` wide for service/project cards. Avoid heavy HDR filters and harsh noon glare.
2. **Permissions & privacy:** Store signed homeowner/board/commercial releases and job metadata (city, month/year, substrate, coating system) outside `dist/site`. Strip GPS/EXIF location metadata before committing source assets.
3. **Swap workflow:** Save cleared originals into `assets/`, update `content/media-catalog.json` (`permissionStatus: "client-authorized"`, `verifiedLocation`, `alt`, focal points), run `node scripts/generate-media.mjs` to regenerate `assets/derived/` + `content/media-manifest.json`, and rebuild (`npm run build`).
