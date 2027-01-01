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
};
export const icon = (name: keyof typeof paths) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
export const phone = `<a class="phone" href="tel:+17604213216">${icon("phone")}(760) 421-3216</a>`;
export const start = (label = "Get a free estimate", type = "") =>
  `<a class="cta" href="/free-estimate/${type ? "?type=" + type : ""}">${label}${icon("arrow")}</a>`;
const properties = [
  [
    "home",
    "Homes",
    "White stucco home with a tiled roof and turquoise trim",
    "Residential painting",
    "Which rooms, doors or exterior surfaces need work? Include any cracks or peeling paint you’ve noticed.",
  ],
  [
    "office",
    "Businesses",
    "Office reception with teal walls and glass partitions",
    "Commercial painting",
    "Which spaces need to stay open? Share your business hours, access rules and any deadlines for reopening.",
  ],
  [
    "community",
    "HOAs",
    "Palms alongside white apartment balconies",
    "HOA painting",
    "Which buildings and common areas are in scope? Note board deadlines, approved colors and resident access needs.",
  ],
];
const photo = ([id, , alt]: string[], wide = false) =>
  `<picture><source media="(max-width:799px)" srcset="/assets/${id}-760.webp"><img width="760" height="507" src="/assets/${id}-760.webp" srcset="/assets/${id}-760.webp 760w, /assets/${id}-1920.webp 1920w" sizes="${wide ? "52" : "34"}vw" fetchpriority="${id === "home" ? "high" : "auto"}" alt="${alt}"></picture>`;

const footerLinks = `<section class="wrap directory" aria-label="More information">
<div><h2>Painting services</h2><a href="/services/">Explore services</a><a href="/projects/">Project inquiries</a></div>
<div><h2>North County</h2><a href="/service-areas/">Check service areas</a><a href="/about/">About West Pacific</a></div>
<div><h2>Reach us</h2><a href="/contact/">Contact us</a><a href="/free-estimate/">Request an estimate</a><p class="hours">Mon–Fri 8 am–6 pm<br>Sat 9 am–5 pm · Pacific</p></div>
<div><h2>Information</h2><a href="/faq/">FAQs</a><a href="/our-process/">Our process</a><a href="/reviews/">Reviews</a><a href="/privacy-policy/">Privacy</a><a href="/terms/">Terms</a></div></section>`;
export function layout(heading: string, body: string, form = false, head = "") {
  const mode = form ? "estimate" : "a";
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><title>${heading} | West Pacific Painting Inc.</title>
<link rel="icon" href="/assets/symbol.svg"><link rel="preload" as="font" type="font/woff2" href="/assets/manrope.woff2" crossorigin>
<link rel="stylesheet" href="/style.css"><script type="module" src="/ui.js"></script>${head}</head>
<body class="${mode}"><a href="#main" class="skip">Skip to content</a>
<header><div class="wrap top">
<a class="logo" href="/"><img src="/assets/brand.svg" width="197" height="44" alt="West Pacific Painting Inc."></a>
<a class="call" href="tel:+17604213216" aria-label="Call West Pacific Painting">${icon("phone")}<span>Call</span></a>
${
  form
    ? `${phone}<a class="exit" href="/">Exit ${icon("close")}</a>`
    : `
<button id="menu" aria-expanded="false" aria-controls="navigation">Menu ${icon("menu")}</button>
<nav id="navigation" aria-label="Main"><a href="/services/">Services</a><a href="/projects/">Projects</a><a href="/service-areas/">Areas</a><a href="/about/">About</a>
<details id="tools"><summary>Tools ${icon("down")}</summary><div><a href="/tools/painting-cost-calculator/">Painting cost calculator</a><a href="/tools/color-visualizer/">Color visualizer</a><a href="/tools/paint-quantity-calculator/">Paint quantity calculator</a><a href="/tools/service-area-checker/">Check coverage</a></div></details>
${phone}${start()}</nav>`
}
</div></header>
<main id="main">${body}</main>
<footer>${form ? "" : footerLinks}<div class="wrap"><strong>West Pacific Painting Inc.</strong>${phone}<a href="mailto:info@wppaint.com">info@wppaint.com</a><span>CSLB #1134028</span></div></footer>
${form ? "" : `<div class="dock" hidden>${phone}${start("Free estimate")}</div>`}
</body></html>`;
}
export function homepage(title: string) {
  const media = `<div class="showcase">
 ${properties.map((p, i) => `<div class="scene" ${i ? "hidden" : ""}>${photo(p, true)}</div>`).join("")}
 <div class="switch" role="group" aria-label="View example photos">${properties.map(([, name], i) => `<button aria-pressed="${!i}" data-scene="${i}">${name}</button>`).join("")}</div></div>`;
  return `
 <section class="hero">
 <div class="wrap opening"><div class="intro"><h1>${title}</h1>
 <div><p>Interior and exterior painting for homes, businesses and HOA communities.</p>
 <div class="actions">${start()}<a class="cost" href="#budget">${icon("calc")} What affects cost?</a></div></div></div>
 ${media}</div><p class="caption">Illustrative photos of property types</p></section>
 <div class="proof"><div class="wrap"><span>${icon("license")} CSLB #1134028</span><span>${icon("pin")} Based in Vista, CA</span><a href="sms:+17604213216">${icon("chat")} Text (760) 421-3216</a></div></div>
 <section id="services" class="wrap services"><h2>What are you painting?</h2>
 <div class="service-list">${properties.map(([id, , , label, copy]) => `<div><h3><a href="/free-estimate/${id === "home" ? "" : "?type=" + id}">${label} ${icon("arrow")}</a></h3><p>${copy}</p></div>`).join("")}</div></section>
 <section class="planning"><div class="wrap">
 <img loading="lazy" src="/assets/coast-760.webp" width="760" height="1140" alt="Palm trees above a coastal building">
 <div><h2>Planning your project</h2>
 <details id="budget"><summary>What affects painting cost?${icon("down")}</summary><p>Start with the number of rooms or buildings and the surfaces to paint. High walls, repairs and difficult access can add preparation time.</p><a class="cta" href="/tools/painting-cost-calculator/">Estimate project cost ${icon("arrow")}</a></details>
 <details id="projects"><summary>Can I see similar projects?${icon("down")}</summary><p>The photos here illustrate property types. To ask about completed work, tell us what you’re planning.</p><a href="mailto:info@wppaint.com?subject=Project%20examples">Ask for project examples</a></details>
 <details id="areas"><summary>Is my property in the service area?${icon("down")}</summary><p>Planning work in North County San Diego? Call with your city and ZIP code to check coverage.</p>${phone}</details>
 <details id="checklist"><summary>What should I have ready?${icon("down")}</summary><p>List the rooms or buildings, the surfaces to include and any areas with peeling or damage. Note access restrictions, preferred dates and who approves colors. Photos are optional.</p></details>
 <details id="samples"><summary>How should I compare paint samples?${icon("down")}</summary><p>View physical samples beside the trim and flooring that will stay. Compare in morning and afternoon daylight, then under the lights you use at night.</p></details>
 <details id="about"><summary>About West Pacific Painting${icon("down")}</summary><p>West Pacific Painting Inc. is based in Vista, California. We paint residential, commercial and HOA properties. Our California contractor number is 1134028.</p></details>
 </div></div></section>`;
}
