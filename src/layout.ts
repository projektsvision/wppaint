import { book, renderParagraphs, shot, tldrBox } from "./editorial.js";

export const isPublic =
  process.argv.includes("--publish") || process.env.WP_PUBLIC === "1";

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
      a: "Start with the number of rooms or buildings, wall height, surface condition, and the prep required before primer. Stucco patching, coastal salt-air washing, high two-story access, and multi-coat color changes affect labor time more than floor area alone.",
      extra: `<a class="cta" href="/tools/painting-cost-calculator/">Estimate project scope ${icon("arrow")}</a>`,
    },
    {
      id: "projects",
      q: "Can I see examples of similar North County painting projects?",
      a: "The photographs on this site illustrate property types and surface details. Tell us your city, property type, and substrate so we can share relevant references and comparable project examples.",
      extra: `<a href="mailto:info@wppaint.com?subject=Project%20examples">Ask for project examples ${icon("arrow")}</a>`,
    },
    {
      id: "areas",
      q: "Is my property in West Pacific Painting's service area?",
      a: "We are based in Vista, CA and work across coastal and inland North County San Diego — including Oceanside, Carlsbad, San Marcos, Escondido, Encinitas, Poway, Rancho Bernardo, and nearby communities. Check your ZIP code or call to confirm.",
      extra: `<a href="/tools/service-area-checker/">Check your ZIP code ${icon("arrow")}</a>`,
    },
    {
      id: "checklist",
      q: "What should I have ready before requesting a painting estimate?",
      a: "List the rooms, exterior elevations, or buildings in scope, plus any peeling paint, hairline stucco cracks, or drywall patches you want addressed. Note HOA approval deadlines, business operating hours, or target dates. Photos are optional.",
    },
    {
      id: "samples",
      q: "How should I compare paint colors in Southern California light?",
      a: "Coastal marine-layer light in the morning shifts dramatically under bright afternoon sun. View physical brushed samples beside your existing trim, counters, or roof tile in morning, midday, and evening indoor light before finalizing colors.",
    },
    {
      id: "about",
      q: "Who is West Pacific Painting Inc. and what license do you hold?",
      a: "West Pacific Painting Inc. is a Vista-based residential, commercial, and HOA painting contractor licensed in California under CSLB #1134028. Call or text (760) 421-3216 Monday–Friday 8 am–6 pm or Saturday 9 am–5 pm Pacific.",
    },
    {
      id: "voc",
      q: "Do you use California low-VOC coatings compliant with San Diego air rules?",
      a: "Yes. Architectural coatings applied across San Diego County follow SDAPCD Rule 67.0.1 VOC limits. Low- and zero-VOC acrylics and waterborne enamels keep indoor odor low for occupied homes, offices, retail spaces, and condominium hallways.",
    },
    {
      id: "coastal-inland",
      q: "How does coastal painting in Carlsbad or Encinitas differ from inland Vista or Escondido?",
      a: "Properties west of Interstate 5 deal with salt-mist residue, marine-layer morning moisture, and osmotic blistering risks, requiring salt-neutralizing washes and midday recoat windows. Inland Vista, San Marcos, Escondido, and Poway face intense UV radiation and daily thermal stucco expansion, prioritizing alkali-resistant priming and UV-stable pigments.",
    },
  ];

const properties = [
  [
    "home",
    "Homes",
    "White stucco home with a tiled roof and turquoise trim",
    "Residential painting",
    "Interior walls, ceilings, cabinets, trim, and sun- or salt-exposed stucco exteriors planned room by room.",
  ],
  [
    "office",
    "Businesses",
    "Office reception with teal walls and glass partitions",
    "Commercial painting",
    "Offices, retail storefronts, and warehouses phased around operating hours with low-VOC coatings and clean handoffs.",
  ],
  [
    "community",
    "HOAs",
    "Palms alongside white apartment balconies",
    "HOA painting",
    "Multi-building exteriors, shared corridors, and unit turnovers backed by clear scopes, color mock-ups, and resident notice schedules.",
  ],
];

const photo = ([id, , alt]: string[], wide = false, idx = 0) =>
  `<picture><source media="(max-width:799px)" srcset="/assets/${id}-760.webp"><img width="760" height="507" src="/assets/${id}-760.webp" srcset="/assets/${id}-760.webp 760w, /assets/${id}-1920.webp 1920w" sizes="${wide ? "(max-width:799px) 92vw, 50vw" : "34vw"}" ${idx === 0 ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'} alt="${esc(alt)}"></picture>`;

const footerLinks = `<section class="wrap directory" aria-label="Site directory">
<div><p class="dir-title">Painting services</p><a href="/services/">All 18 painting services</a><a href="/services/interior-painting/">Interior painting</a><a href="/services/exterior-painting/">Exterior painting</a><a href="/services/cabinet-refinishing/">Cabinet refinishing</a><a href="/services/stucco-painting/">Stucco painting</a><a href="/services/commercial-hoa-painting/">HOA &amp; commercial painting</a></div>
<div><p class="dir-title">North County areas</p><a href="/service-areas/">All 18 service areas</a><a href="/service-areas/vista/">Vista, CA (HQ)</a><a href="/service-areas/carlsbad/">Carlsbad, CA</a><a href="/service-areas/oceanside/">Oceanside, CA</a><a href="/service-areas/encinitas/">Encinitas, CA</a><a href="/service-areas/san-marcos/">San Marcos, CA</a></div>
<div><p class="dir-title">Planning tools &amp; guides</p><a href="/tools/">All 18 planning tools</a><a href="/resources/">All 50 painting guides</a><a href="/faq/">80+ diagnostic Q&amp;As</a><a href="/tools/painting-cost-calculator/">Painting cost calculator</a><a href="/tools/paint-quantity-calculator/">Paint quantity calculator</a><a href="/tools/color-visualizer/">Color visualizer</a></div>
<div><p class="dir-title">Company &amp; support</p><a href="/about/">About West Pacific</a><a href="/our-process/">Our process</a><a href="/projects/">Project scope studies</a><a href="/reviews/">Reviews &amp; references</a><a href="/contact/">Contact us</a><a href="/sitemap/">HTML sitemap</a></div></section>`;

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
    : `
<button id="menu" type="button" aria-expanded="false" aria-controls="navigation">Menu ${icon("menu")}</button>
<nav id="navigation" aria-label="Main">${navLink("/services/", "Services")}${navLink("/service-areas/", "Areas")}${navLink("/resources/", "Guides")}${navLink("/projects/", "Projects")}${navLink("/about/", "About")}
<details id="tools"><summary${toolsActive ? ' class="active"' : ""}>Tools ${icon("down")}</summary><div><a href="/tools/">All 18 painting tools</a><a href="/tools/painting-cost-calculator/">Painting cost calculator</a><a href="/tools/color-visualizer/">Color visualizer</a><a href="/tools/paint-quantity-calculator/">Paint quantity calculator</a><a href="/tools/paint-sheen-selector/">Paint sheen selector</a><a href="/tools/service-area-checker/">ZIP coverage checker</a></div></details>
${phone}${start()}</nav>`
}
</div></header>
<main id="main" tabindex="-1">${body}</main>
<footer>${form ? "" : footerLinks}<div class="wrap foot-bar"><strong>West Pacific Painting Inc.</strong>${phone}<a href="mailto:info@wppaint.com">info@wppaint.com</a><span>CSLB #1134028 · Vista, CA · <a href="/privacy-policy/">Privacy</a> · <a href="/terms/">Terms</a></span></div></footer>
${form ? "" : `<aside class="dock" aria-label="Quick contact" hidden>${phone}${start("Free estimate")}</aside>`}
</body></html>`;
}

export function homepage(title: string) {
  const media = `<div class="showcase">
 ${properties.map((p, i) => `<div class="scene" ${i ? "hidden" : ""}>${photo(p, true, i)}</div>`).join("")}
 <div class="switch" role="group" aria-label="View example photos">${properties.map(([, name], i) => `<button type="button" aria-pressed="${!i}" data-scene="${i}">${esc(name)}</button>`).join("")}</div></div>`;
  const faqMarkup = homeFaqs
    .map(
      (f) =>
        `<details id="${esc(f.id)}"><summary>${esc(f.q)}${icon("down")}</summary><div class="faq-body"><p>${esc(f.a)}</p>${f.extra || ""}</div></details>`,
    )
    .join("");
  const homeToc = `<div class="wrap"><nav class="toc" aria-label="On this page"><span>On this page:</span><a href="#services">Services</a><a href="#process-band">Process</a><a href="#coastal-standards">Coastal vs. inland</a><a href="#technical-standards">Standards</a><a href="#north-county">Service areas</a><a href="#planning-faq">FAQs</a><a href="#home-tools">Tools &amp; guides</a></nav>${tldrBox("/")}</div>`;
  const stdLinks: [string, string][] = [
    [
      "/resources/exterior-paint-for-southern-california/",
      "Southern California exterior paint guide",
    ],
    ["/services/interior-painting/", "Interior & cabinet standards"],
    ["/services/commercial-painting/", "Commercial painting & COI guide"],
    [
      "/resources/california-davis-stirling-hoa-painting-rules/",
      "HOA Davis-Stirling & SB-326 guide",
    ],
  ];
  return `
 <section class="hero">
 <div class="wrap opening"><div class="intro"><h1>${esc(title)}</h1>
 <div><p>Interior and exterior painting for homes, businesses, and HOA communities — built on thorough prep, written scopes, and California-compliant finishes.</p>
 <div class="actions">${start()}<a class="cost" href="#budget">${icon("calc")} What affects cost?</a></div></div></div>
 ${media}</div><p class="caption">Illustrative photos of property types</p></section>
 <div class="proof"><div class="wrap"><span>${icon("license")} CSLB #1134028 (C-33)</span><span>${icon("pin")} Based in Vista, CA</span><span>${icon("check")} Homes · Commercial · HOA</span><a href="sms:+17604213216">${icon("chat")} Text (760) 421-3216</a></div></div>
 ${homeToc}
 <section class="wrap services" id="services"><div class="section-head"><h2>What are you painting?</h2><p>Choose your property type to compare surface prep, scheduling constraints, California SDAPCD low-VOC coating systems, and written scope options.</p></div>
<div class="service-list">${properties.map(([, , , label, copy], i) => `<div class="surface-card"><h3><a href="/services/${["residential", "commercial", "hoa"][i]}-painting/">${shot(["lounge", "studio", "commons"][i], false, true)}<span class="card-title">${esc(label)} ${icon("arrow")}</span></a></h3><p>${esc(copy)}</p></div>`).join("")}</div><div class="section-foot"><a class="overview" href="/services/">Explore all 18 painting services ${icon("arrow")}</a><a class="overview" href="/about/">About West Pacific Painting ${icon("arrow")}</a><a class="overview" href="/reviews/">Reviews &amp; references ${icon("arrow")}</a><a class="overview" href="/faq/">Browse 80+ painting Q&amp;As ${icon("arrow")}</a></div></section>
<section id="process-band" class="folio"><div class="wrap duet">${shot("plaster")}<div><h2>Before the first coat</h2><p>In bright coastal or inland North County light, unprimed drywall patches and uneven stucco texture show through fresh paint immediately. Every residential, commercial, and HOA project starts with a surface-by-surface walkthrough before pricing or priming.</p>
<ol><li>Document stucco cracks, drywall patches, wood rot, trim wear, and surfaces that stay untouched in a clear room-by-room or elevation scope.</li><li>Verify primers and topcoats for your micro-climate — coastal salt air and marine layer west of I-5 or high-UV inland heat across Vista, Escondido, and Poway.</li><li>Compare brushed color samples beside permanent trim, cabinetry, or roof tile in morning, midday, and evening Southern California light.</li><li>Confirm room order, operating-hour or HOA notice windows, and final raking-light walkthrough sign-off before opening a can.</li></ol>
<a class="cta" href="/our-process/">See the full painting process ${icon("arrow")}</a></div></div></section>
<section class="wrap indices"><div class="section-head"><h2>Where finish craft makes a difference</h2><p>Compare the high-visibility surfaces where preparation, primer chemistry, and application method determine how long a coating endures in San Diego County.</p></div>
<div class="service-list">${[
    [
      "blue",
      "Kitchen cabinets",
      "cabinet-refinishing",
      "Degreasing, bonding primer, numbered door cataloging, and fine-finish sprayed 2K polyurethane or waterborne enamels built for daily kitchen wear.",
    ],
    [
      "adobe",
      "Stucco exteriors",
      "stucco-painting",
      "Salt-neutralizing wash, hairline crack patching, alkali-resistant masonry priming, and breathable 100% acrylic systems matched to sand or lace texture.",
    ],
    [
      "patio",
      "Decks and fences",
      "deck-fence-staining",
      "Moisture verification below 15%, mill-glaze prep, and California low-VOC penetrating stains tailored for UV-exposed redwood and cedar.",
    ],
  ]
    .map(
      ([id, heading, slug, copy]) =>
        `<div class="surface-card"><h3><a href="/services/${esc(slug)}/">${shot(id, false, true)}<span class="card-title">${esc(heading)} ${icon("arrow")}</span></a></h3><p>${esc(copy)}</p></div>`,
    )
    .join(
      "",
    )}</div><a class="overview" href="/projects/">Browse project types &amp; finish studies ${icon("arrow")}</a></section>
<section id="coastal-standards" class="wrap spec-panel field"><h2>Coastal vs. inland North County painting standards</h2><p>Distance from the Pacific Ocean shifts morning dew points, salt deposits, and afternoon surface temperatures across our 18-city service corridor. Compare how we adapt prep and coatings between coastal and inland jobs.</p><p class="table-hint" aria-hidden="true">Swipe table horizontally on narrow screens to compare every column.</p>
<div class="table-wrap" tabindex="0" role="region" aria-label="Coastal versus inland North County painting standards"><table><thead><tr><th scope="col">Technical factor</th><th scope="col">Coastal corridor (Oceanside to Del Mar)</th><th scope="col">Inland valleys (Vista, San Marcos, Escondido, Poway)</th></tr></thead><tbody>
<tr><th scope="row">Primary weathering threat</th><td>Marine salt mist, morning fog humidity, and corroded fasteners</td><td>Intense UV radiation, warm west-facing stucco walls, and diurnal cracking</td></tr>
<tr><th scope="row">Pre-paint wash &amp; prep</th><td>Salt-neutralizing wash, stainless fastener spot-priming, moisture check</td><td>Chalk-binding conditioner, elastomeric hairline crack filling, texture blending</td></tr>
<tr><th scope="row">Application timing</th><td>Midday dry windows (typically 10 am–3 pm) after marine layer burns off</td><td>Follow the shade around south/west elevations to avoid flash-drying above 95°F</td></tr>
<tr><th scope="row">Coating &amp; LRV guidance</th><td>Breathable 100% acrylic topcoats; avoid vapor-trapping films on damp walls</td><td>UV-stable pigments and balanced LRV (45–80 on stucco) to limit thermal expansion</td></tr>
<tr><th scope="row">Compliance &amp; approvals</th><td>Coastal Commission, Del Mar DRB, and local HOA architectural committees</td><td>HOA ARC packets, Old Escondido Article 65 historic review, and WUI wood maintenance</td></tr>
</tbody></table></div></section>
<section id="technical-standards" class="wrap field"><h2>${esc(book["/"]?.heading || "How we specify and protect every project")}</h2><div class="longform-grid">${(
    book["/"]?.sections || []
  )
    .slice(0, 4)
    .map(
      (s, idx) =>
        `<div class="sec-block"><h3>${esc(s.title)}</h3>${renderParagraphs(s.text)}<a class="overview" href="${esc(stdLinks[idx]?.[0] || "/services/")}">${esc(stdLinks[idx]?.[1] || "Read full specification")} ${icon("arrow")}</a></div>`,
    )
    .join("")}</div></section>
<section id="north-county" class="wrap local-nav"><div><h2>From Vista across North County San Diego</h2><p>From marine-layer coastal neighborhoods along Highway 101 to sun-exposed inland valleys and HOA communities, explore hyper-local planning guides and confirm coverage by ZIP code. Every estimate starts with an on-site substrate inspection, moisture reading, and itemized written specification naming exact primer and topcoat systems.</p><p>Whether you are coordinating a single-family interior repaint in Carlsbad, an elastomeric stucco restoration in Escondido, or a phased multi-building HOA reserve repaint in Rancho Bernardo, our Vista crew aligns daily staging, dust containment, and HOA architectural packets before brush one touches the wall. Every scope follows California SDAPCD Rule 67.0.1 VOC limits, GA-214 drywall finish standards, and CSLB C-33 licensing requirements so homeowners, facility managers, and community boards get predictable schedules, written warranty documentation, and clean final raking-light walkthroughs across all 18 North County cities.</p>
<div class="linklist">${["Vista", "Oceanside", "Carlsbad", "San Marcos", "Escondido", "Encinitas", "Poway", "Rancho Bernardo", "Solana Beach", "Del Mar"].map((city) => `<a href="/service-areas/${esc(city.toLowerCase().replaceAll(" ", "-"))}/">Painters in ${esc(city)}, CA ${icon("arrow")}</a>`).join("")}</div>
<a class="cta" href="/service-areas/">See all 18 service areas ${icon("arrow")}</a></div>${shot("eaves")}</section>

 <section id="planning-faq" class="planning"><div class="wrap">
 <img loading="lazy" decoding="async" src="/assets/coast-760.webp" width="760" height="1140" alt="Palm trees above a coastal Southern California building">
 <div><h2>Planning your painting project</h2>
 ${faqMarkup}
 </div></div></section>`;
}
