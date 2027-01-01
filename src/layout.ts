import { heroPicture, mediaManifest, picture } from "./editorial.js";

export const isPublic =
  process.argv.includes("--publish") ||
  process.env.WP_PUBLIC === "1" ||
  (process.env.VERCEL_ENV === "production" && process.env.WP_PUBLIC !== "0");

export const esc = (v: string) =>
  v
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

const paths = {
  arrow: "M4 12h16m-7-7 7 7-7 7",
  phone:
    "M5 3h4l2 5-3 2a16 16 0 0 0 6 6l2-3 5 2v4c0 1-1 2-2 2C11 21 3 13 3 5q0-2 2-2Z",
  menu: "M2 8h20M2 16h20",
  pin: "M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  license: "M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM8 12l3 3 5-6",
  chat: "M4 4h16v13H9l-5 4ZM8 9h8m-8 4h5",
  down: "M6 9l6 6 6-6",
  close: "M5 5l14 14M19 5 5 19",
  calc: "M5 2h14v20H5ZM9 7h6m-6 5h.5m5 0h.5M9 17h.5m5 0h.5",
  check: "M5 13l4 4L19 7",
};

export const iconSprite =
  '<svg xmlns="http://www.w3.org/2000/svg">' +
  Object.entries(paths)
    .map(
      ([id, d]) =>
        `<symbol id="${id}" viewBox="0 0 24 24"><path d="${d}"/></symbol>`,
    )
    .join("") +
  "</svg>";

export const icon = (name: keyof typeof paths) =>
  `<svg aria-hidden="true"><use href="/assets/icons.svg#${name}"/></svg>`;

export const phone = `<a class="phone" href="tel:+17604213216">${icon("phone")}(760) 421-3216</a>`;

export const start = (label = "Get a free estimate", type = "") =>
  `<a class="cta" href="/free-estimate/${type ? "?type=" + esc(type) : ""}">${esc(label)}${icon("arrow")}</a>`;

export const homeFaqs: { q: string; a: string; id: string; extra?: string }[] =
  [
    {
      id: "budget",
      q: "What affects painting cost in Vista and North County San Diego?",
      a: "Wall height, surface condition, and prep work drive project cost more than floor area alone. Stucco crack repairs, coastal salt washing, cabinet degreasing, two-story access, and major color changes all affect labor time and primer coats.",
      extra: `<a class="overview" href="/tools/painting-cost-calculator/">Estimate project scope ${icon("arrow")}</a>`,
    },
    {
      id: "areas",
      q: "Which North County cities does West Pacific Painting serve?",
      a: "We are based in Vista, CA and paint across 18 coastal and inland North County communities, including Oceanside, Carlsbad, San Marcos, Escondido, Encinitas, Poway, Rancho Bernardo, Solana Beach, and Del Mar.",
      extra: `<a class="overview" href="/tools/service-area-checker/">Check your ZIP code ${icon("arrow")}</a>`,
    },
    {
      id: "checklist",
      q: "What should I have ready before requesting an estimate?",
      a: "List the rooms, exterior walls, cabinets, or buildings you want painted and note any peeling paint, hairline stucco cracks, or HOA deadlines. You do not need final paint colors chosen before a walkthrough.",
    },
    {
      id: "voc",
      q: "Do you use California low-VOC coatings for occupied homes and workplaces?",
      a: "Yes. Every interior and exterior coating follows San Diego County SDAPCD Rule 67.0.1 VOC limits, keeping odor low for occupied homes, offices, retail spaces, and condominium hallways.",
    },
    {
      id: "references",
      q: "How can I verify licensing and ask for comparable references?",
      a: "West Pacific Painting Inc. holds active California CSLB C-33 License #1134028. Call (760) 421-3216 or reach us through our contact page with your property type so we can share relevant references.",
      extra: `<a class="overview" href="/contact/">Request project references ${icon("arrow")}</a>`,
    },
  ];

const footerLinks = `<section class="wrap directory" aria-label="Site directory">
<div><p class="dir-title">Painting services</p><a href="/services/">All 18 painting services</a><a href="/services/interior-painting/">Interior painting</a><a href="/services/exterior-painting/">Exterior painting</a><a href="/services/cabinet-refinishing/">Cabinet refinishing</a><a href="/services/stucco-painting/">Stucco painting</a><a href="/services/commercial-hoa-painting/">Commercial &amp; HOA painting</a></div>
<div><p class="dir-title">North County areas</p><a href="/service-areas/">All 18 service areas</a><a href="/service-areas/vista/">Vista, CA (HQ)</a><a href="/service-areas/carlsbad/">Carlsbad, CA</a><a href="/service-areas/oceanside/">Oceanside, CA</a><a href="/service-areas/encinitas/">Encinitas, CA</a><a href="/service-areas/san-marcos/">San Marcos, CA</a></div>
<div><p class="dir-title">Planning tools &amp; guides</p><a href="/tools/">All 18 painting tools</a><a href="/tools/painting-cost-calculator/">Painting cost calculator</a><a href="/tools/paint-quantity-calculator/">Paint quantity calculator</a><a href="/tools/color-visualizer/">Color visualizer</a><a href="/resources/">All 50 painting guides</a><a href="/faq/">Painting Q&amp;As</a></div>
<div><p class="dir-title">Company &amp; support</p><a href="/about/">About West Pacific</a><a href="/our-process/">Our process</a><a href="/projects/">Painting ideas</a><a href="/reviews/">Reviews &amp; references</a><a href="/contact/">Contact us</a><a href="/sitemap/">Site directory</a></div></section>`;

export function fullTitle(heading: string) {
  return heading.includes("West Pacific")
    ? heading
    : `${heading} | West Pacific Painting`;
}

export function layout(
  heading: string,
  body: string,
  form = false,
  head = "",
  currentPath = "",
  robotsOverride?: string,
) {
  const mode = form ? "estimate" : "a";
  const robots =
    robotsOverride ||
    (isPublic
      ? "index,follow,max-image-preview:large,max-snippet:-1"
      : "noindex,nofollow");
  const navLink = (href: string, text: string) => {
    const active =
      currentPath === href || (href !== "/" && currentPath.startsWith(href));
    return `<a href="${esc(href)}"${active ? ' aria-current="page"' : ""}>${esc(text)}</a>`;
  };
  const toolsActive = currentPath.startsWith("/tools/");
  const hideDock = form || currentPath === "/contact/";
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="${esc(robots)}"><title>${esc(fullTitle(heading))}</title>
<link rel="icon" href="/assets/symbol.svg"><link rel="preload" as="font" type="font/woff2" href="/assets/manrope.woff2" crossorigin><link rel="modulepreload" href="/events.js">
<link rel="stylesheet" href="/style.css"><script type="module" src="/ui.js"></script>${head}</head>
<body class="${mode}"><a href="#main" class="skip">Skip to content</a>
<header><div class="wrap top">
<a class="logo" href="/"><img src="/assets/brand.svg" width="197" height="44" alt="West Pacific Painting Inc."></a>
<a class="call" href="tel:+17604213216" aria-label="Call West Pacific Painting">${icon("phone")}<span>Call</span></a>
${
  form
    ? `${phone}<a class="exit" href="/">Exit ${icon("close")}</a>`
    : `<button id="menu" type="button" aria-expanded="false" aria-controls="navigation">Menu ${icon("menu")}</button>
<nav id="navigation" aria-label="Main">${navLink("/services/", "Services")}${navLink("/service-areas/", "Areas")}${navLink("/projects/", "Painting ideas")}${navLink("/resources/", "Guides")}<div class="nav-drop" id="tools"><button id="tools-btn" type="button" aria-expanded="false" aria-controls="tools-panel"${toolsActive ? ' class="active"' : ""}>Tools ${icon("down")}</button><div id="tools-panel" class="drop-panel" hidden><a href="/tools/painting-cost-calculator/">Painting cost calculator</a><a href="/tools/paint-quantity-calculator/">Paint quantity calculator</a><a href="/tools/color-visualizer/">Color visualizer</a><a href="/tools/paint-sheen-selector/">Paint sheen selector</a><a href="/tools/service-area-checker/">ZIP coverage checker</a><a class="drop-all" href="/tools/">All painting tools</a></div></div>${navLink("/about/", "About")}${phone}${start()}</nav>`
}
</div></header>
<main id="main" tabindex="-1">${body}</main>
<footer>${form ? "" : footerLinks}<div class="wrap foot-bar"><strong>West Pacific Painting Inc.</strong>${phone}<a href="mailto:info@wppaint.com">info@wppaint.com</a><span>CSLB #1134028 · Vista, CA · <a href="/privacy-policy/">Privacy</a> · <a href="/terms/">Terms</a></span><a href="https://projektsvision.com" rel="noopener">Powered by Projekts</a></div></footer>
${hideDock ? "" : `<aside class="dock" aria-label="Quick contact" hidden>${phone}${start("Free estimate")}</aside>`}
</body></html>`;
}

const daylightOrder = ["original", "sea-glass", "warm-shell", "clay"] as const;

export function homepage(title: string, zipWidget = "") {
  const orig = mediaManifest.daylightPreviews.original;
  const orig640 = orig.variants.find((v) => v.w === 640) || orig.variants[0];
  const orig1024 =
    orig.variants.find((v) => v.w === 1024) ||
    orig.variants[orig.variants.length - 1];

  const swatchButtons = daylightOrder
    .map((key) => {
      const p = mediaManifest.daylightPreviews[key];
      const v640 = p.variants.find((v) => v.w === 640) || p.variants[0];
      const v1024 =
        p.variants.find((v) => v.w === 1024) ||
        p.variants[p.variants.length - 1];
      return `<button type="button" class="swatch-btn" data-daylight-swatch="${esc(key)}" data-color="${esc(p.colorName)}" data-avif640="${v640.avif}" data-avif1024="${v1024.avif}" data-webp640="${v640.webp}" data-webp1024="${v1024.webp}" data-alt="${esc(p.alt)}" aria-pressed="${key === "original" ? "true" : "false"}"><span class="sw-chip sw-${esc(key)}" aria-hidden="true"></span><span class="swatch-name">${esc(p.label)}</span></button>`;
    })
    .join("");

  const faqMarkup = homeFaqs
    .map(
      (f) =>
        `<details id="${esc(f.id)}"><summary>${esc(f.q)}${icon("down")}</summary><div class="faq-body"><p>${esc(f.a)}</p>${f.extra || ""}</div></details>`,
    )
    .join("");

  const cities = [
    "Vista",
    "Oceanside",
    "Carlsbad",
    "San Marcos",
    "Escondido",
    "Encinitas",
    "Poway",
    "Rancho Bernardo",
    "Solana Beach",
    "Del Mar",
  ];

  return `
<section class="hero-bleed">
  <div class="hero-media">${heroPicture()}</div>
  <div class="hero-panel">
    <div class="hero-panel-inner">
      <h1>${esc(title)}</h1>
      <p class="hero-lead">From kitchen cabinets to entire HOA communities, we’ll walk through what needs painting and put the scope in writing.</p>
      <div class="actions">${start()}${phone}</div>
      <p class="hero-proof">CSLB #1134028 (C-33) · Vista, CA · <a href="#budget">What affects cost?</a></p>
    </div>
  </div>
</section>

<section class="audience-band" id="services">
  <div class="wrap">
    <div class="section-head">
      <h2>What are you painting?</h2>
      <p>Choose your property type to see included surfaces, preparation standards, and written scope options.</p>
    </div>
    <div class="audience-grid">
      <a class="audience-card audience-primary" href="/services/residential-painting/">
        ${picture("lounge", { decorative: true, maxWidth: 1024, sizes: "(max-width: 799px) 92vw, (max-width: 1280px) 52vw, 680px" })}
        <span class="audience-copy">
          <span class="card-title">Residential painting ${icon("arrow")}</span>
          <span class="audience-desc">Interior rooms, kitchen cabinets, trim, and stucco exteriors planned around your home.</span>
        </span>
      </a>
      <a class="audience-card" href="/services/commercial-painting/">
        ${picture("office", { decorative: true, maxWidth: 768, sizes: "(max-width: 799px) 92vw, 36vw" })}
        <span class="audience-copy">
          <span class="card-title">Commercial painting ${icon("arrow")}</span>
          <span class="audience-desc">Offices, retail, and warehouses phased around operating hours with low-VOC coatings.</span>
        </span>
      </a>
      <a class="audience-card" href="/services/hoa-painting/">
        ${picture("commons", { decorative: true, maxWidth: 768, sizes: "(max-width: 799px) 92vw, 36vw" })}
        <span class="audience-copy">
          <span class="card-title">HOA painting ${icon("arrow")}</span>
          <span class="audience-desc">Multi-building exteriors and shared spaces backed by clear scopes and resident notices.</span>
        </span>
      </a>
    </div>
    <div class="section-foot">
      <a class="overview" href="/services/">Explore all 18 painting services ${icon("arrow")}</a>
      <a class="overview" href="/about/">About West Pacific ${icon("arrow")}</a>
      <a class="overview" href="/reviews/">Reviews &amp; references ${icon("arrow")}</a>
      <a class="overview" href="/faq/">Browse painting Q&amp;As ${icon("arrow")}</a>
    </div>
  </div>
</section>

<section class="finish-story" id="finish-story">
  <div class="wrap">
    <div class="section-head">
      <h2>Look closely at the finish</h2>
      <p>Side light across a kitchen shows every shortcut in cabinet prep. Check door edges, shaker corners, and flat panels where daily wiping tests bonding primers and cured enamel.</p>
    </div>
    <div class="story-grid">
      <div class="story-main">
        ${picture("blue", { maxWidth: 1024, sizes: "(max-width: 799px) 92vw, 56vw" })}
        <p class="story-note">Fine-finish sprayed 2K waterborne polyurethane levels evenly across panel profiles and cures far harder than brushed wall latex.</p>
      </div>
      <div class="story-details">
        <div class="story-crop">
          ${picture("whitework", { maxWidth: 768, sizes: "(max-width: 799px) 92vw, 34vw" })}
          <p>Degreased wood, sealed grain, and uniform satin sheen reflect kitchen daylight cleanly without brush ridges.</p>
        </div>
        <div class="story-crop">
          ${picture("navy", { maxWidth: 768, sizes: "(max-width: 799px) 92vw, 34vw" })}
          <p>Sharp cut lines where deep base colors meet light countertops, tile backsplashes, and white uppers.</p>
        </div>
      </div>
    </div>
    <div class="section-foot">
      <a class="overview" href="/services/cabinet-refinishing/">Explore kitchen cabinet refinishing ${icon("arrow")}</a>
      <a class="overview" href="/projects/">Browse painting ideas &amp; finish guides ${icon("arrow")}</a>
    </div>
  </div>
</section>

<section id="process-band" class="folio">
  <div class="wrap">
    <div class="section-head">
      <h2>Before the first coat</h2>
      <p>Clean adhesion depends on what happens before any finish can opens. Every walkthrough, prep stage, and final check is put in writing.</p>
    </div>
    <ol class="prep-strip">
      <li>
        ${picture("brush", { maxWidth: 768, sizes: "(max-width: 799px) 92vw, 30vw" })}
        <h3>Mask &amp; protect</h3>
        <p>Cover floors, counters, hardware, and landscaping cleanly before washing or sanding begins.</p>
      </li>
      <li>
        ${picture("plaster", { maxWidth: 768, sizes: "(max-width: 799px) 92vw, 30vw" })}
        <h3>Repair &amp; prime</h3>
        <p>Patch stucco cracks and drywall seams, check moisture, and match primers to each bare or chalked surface.</p>
      </li>
      <li>
        ${picture("sleeve", { maxWidth: 768, sizes: "(max-width: 799px) 92vw, 30vw" })}
        <h3>Sample &amp; finish</h3>
        <p>Confirm physical samples in room light, apply uniform low-VOC coats, and inspect under side light.</p>
      </li>
    </ol>
    <a class="cta" href="/our-process/">See our painting process ${icon("arrow")}</a>
  </div>
</section>

<section class="daylight-band" id="daylight-preview" data-daylight>
  <div class="wrap">
    <div class="section-head">
      <h2>Try a color in daylight</h2>
      <p>See how soft coastal and warm earth shades hold shadows and trim lines on a sunlit wall, then test more scenes in the full visualizer.</p>
    </div>
    <div class="daylight-frame">
      <picture data-daylight-picture>
        <source type="image/avif" srcset="${orig640.avif} 640w, ${orig1024.avif} 1024w" sizes="(max-width: 799px) 92vw, (max-width: 1280px) 78vw, 1024px">
        <source type="image/webp" srcset="${orig640.webp} 640w, ${orig1024.webp} 1024w" sizes="(max-width: 799px) 92vw, (max-width: 1280px) 78vw, 1024px">
        <img src="${orig1024.webp}" width="${orig.width}" height="${orig.height}" class="focal-center" loading="lazy" decoding="async" alt="${esc(orig.alt)}">
      </picture>
    </div>
    <div class="daylight-bar">
      <div class="swatch-row" role="group" aria-label="Preview wall paint colors">${swatchButtons}</div>
      <div class="daylight-meta">
        <p class="daylight-status" role="status" data-daylight-status>Showing Original warm white wall. Always check a physical brushed sample in room light.</p>
        <a class="overview" data-daylight-link href="/tools/color-visualizer/?scene=Interior">Open full color visualizer ${icon("arrow")}</a>
      </div>
    </div>
  </div>
</section>

<section id="coastal-standards" class="climate-band">
  <div class="wrap">
    <div class="section-head">
      <h2>What changes near the coast?</h2>
      <p>Distance from the Pacific shifts morning dew points, salt deposits, and afternoon wall heat across North County.</p>
    </div>
    <div class="climate-grid">
      <article class="climate-panel climate-coastal">
        ${picture("coast", { maxWidth: 768, sizes: "(max-width: 799px) 92vw, 44vw" })}
        <div class="climate-body">
          <h3>Coastal corridor (Oceanside to Del Mar)</h3>
          <p><strong>Concern:</strong> Marine salt mist and morning fog trap moisture beneath chalked paint and corrode exposed fasteners.</p>
          <p><strong>How to assess it:</strong> Test for chalk rub-off, verify wall moisture, neutralize salt before priming, and coat in midday dry windows.</p>
          <a class="overview" href="/resources/exterior-paint-for-southern-california/">Southern California exterior paint guide ${icon("arrow")}</a>
        </div>
      </article>
      <article class="climate-panel climate-inland">
        ${picture("adobe", { maxWidth: 768, sizes: "(max-width: 799px) 92vw, 44vw" })}
        <div class="climate-body">
          <h3>Inland valleys (Vista, San Marcos, Escondido, Poway)</h3>
          <p><strong>Concern:</strong> Direct afternoon UV and thermal expansion fade dark colors and open hairline cracks on south and west stucco.</p>
          <p><strong>How to assess it:</strong> Inspect cracking under raking light, check patch pH, and pair alkali-resistant primers with balanced LRV pigments.</p>
          <a class="overview" href="/services/stucco-painting/">Stucco exterior painting details ${icon("arrow")}</a>
        </div>
      </article>
    </div>
  </div>
</section>

<section id="technical-standards" class="surfaces-band">
  <div class="wrap">
    <div class="section-head">
      <h2>Finishes built for daily light</h2>
      <p>Where trim meets plaster, repairs blend into texture, and timber faces full sun, surface prep decides how long the finish holds.</p>
    </div>
    <div class="surface-trio">
      <a class="surface-item" href="/services/trim-door-painting/">
        ${picture("shutter", { decorative: true, maxWidth: 768, sizes: "(max-width: 799px) 92vw, 30vw" })}
        <span class="card-title">Trim &amp; doors ${icon("arrow")}</span>
        <span class="tile-desc">Sanded profiles, tight cut lines, and low-VOC enamels built for frequent touch.</span>
      </a>
      <a class="surface-item" href="/services/stucco-painting/">
        ${picture("cracks", { decorative: true, maxWidth: 768, sizes: "(max-width: 799px) 92vw, 30vw" })}
        <span class="card-title">Stucco &amp; masonry ${icon("arrow")}</span>
        <span class="tile-desc">Hairline crack routing, texture-blended patching, and breathable 100% acrylic systems.</span>
      </a>
      <a class="surface-item" href="/services/deck-fence-staining/">
        ${picture("stain", { decorative: true, maxWidth: 768, sizes: "(max-width: 799px) 92vw, 30vw" })}
        <span class="card-title">Decks, fences &amp; wood ${icon("arrow")}</span>
        <span class="tile-desc">Moisture checks below 15% and California-compliant stains for redwood and cedar.</span>
      </a>
    </div>
    <div class="section-foot">
      <a class="overview" href="/resources/how-to-compare-three-painting-quotes/">How to compare three painting quotes ${icon("arrow")}</a>
      <a class="overview" href="/services/commercial-painting/">Commercial painting &amp; COI guide ${icon("arrow")}</a>
      <a class="overview" href="/resources/california-davis-stirling-hoa-painting-rules/">HOA Davis-Stirling &amp; SB-326 guide ${icon("arrow")}</a>
    </div>
  </div>
</section>

<section id="north-county" class="local-band">
  <div class="wrap local-grid">
    <div class="local-copy">
      <h2>From Vista across North County</h2>
      <p>Based in Vista (CSLB #1134028), we serve residential, commercial, and HOA properties across coastal and inland North County San Diego.</p>
      ${zipWidget}
      <div class="linklist">${cities.map((city) => `<a href="/service-areas/${esc(city.toLowerCase().replaceAll(" ", "-"))}/">Painters in ${esc(city)}, CA ${icon("arrow")}</a>`).join("")}</div>
      <a class="overview" href="/service-areas/">See all 18 service areas ${icon("arrow")}</a>
    </div>
    <div class="local-media">${picture("palms", { maxWidth: 1024, sizes: "(max-width: 799px) 92vw, 44vw" })}</div>
  </div>
</section>

<section id="planning-faq" class="planning-band">
  <div class="wrap planning-grid">
    <div class="planning-faqs">
      <h2>Planning your painting project</h2>
      <div class="faq-list">${faqMarkup}</div>
    </div>
    <div id="home-tools" class="planning-guides">
      <h3>Featured guides &amp; tools</h3>
      <div class="guide-pair">
        <a class="guide-card" href="/resources/house-painting-cost-san-diego/">
          ${picture("plans", { decorative: true, maxWidth: 768, sizes: "(max-width: 799px) 92vw, 22vw" })}
          <span class="card-title">What affects house painting cost? ${icon("arrow")}</span>
        </a>
        <a class="guide-card" href="/resources/hoa-painting-planning-guide/">
          ${picture("entry", { decorative: true, maxWidth: 768, sizes: "(max-width: 799px) 92vw, 22vw" })}
          <span class="card-title">HOA painting planning guide ${icon("arrow")}</span>
        </a>
      </div>
      <div class="linklist compact-links">
        <a href="/tools/painting-cost-calculator/">Painting cost calculator ${icon("arrow")}</a>
        <a href="/tools/paint-quantity-calculator/">Paint quantity calculator ${icon("arrow")}</a>
        <a href="/tools/paint-sheen-selector/">Paint sheen selector ${icon("arrow")}</a>
      </div>
      <div class="section-foot">
        <a class="overview" href="/resources/">All 50 painting guides ${icon("arrow")}</a>
        <a class="overview" href="/tools/">All 18 planning tools ${icon("arrow")}</a>
        <a class="overview" href="/faq/">All painting Q&amp;As ${icon("arrow")}</a>
        <a class="overview" href="/sitemap/">Site directory ${icon("arrow")}</a>
      </div>
    </div>
  </div>
</section>

<section class="closing closing-photo">
  <div class="wrap closing-grid">
    <div class="closing-copy">
      <h2>Ready to walk through your project?</h2>
      <p>Tell us what needs painting and how to reach you. We’ll follow up to discuss surfaces, prep work, and timing.</p>
      <div class="actions">${start()}${phone}</div>
    </div>
    <div class="closing-media">${picture("door", { maxWidth: 1024, sizes: "(max-width: 799px) 92vw, 44vw" })}</div>
  </div>
</section>`;
}
