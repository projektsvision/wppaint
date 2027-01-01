import {
  assetMeta,
  book,
  cityNameForSlug,
  closing,
  coverageData,
  faqBlock,
  pageFaqs,
  photoIdSchema,
  picture,
  processTimeline,
  renderExample,
  renderParagraphs,
  renderSpecTable,
  seoMeta,
  shot,
  tldrBox,
} from "./editorial.js";
import { readFileSync, statSync } from "node:fs";
import { z } from "zod";
import { esc, icon, phone, start, fullTitle, homeFaqs } from "./layout.js";
import { quick } from "./forms.js";
import { toolPage, gallery, zipCheckerWidget } from "./tool-page.js";

export const entry = z.object({
  path: z.string().regex(/^\/(?:[a-z0-9-]+\/)*$/),
  status: z.enum(["draft", "published"]),
  h1: z.string().min(4),
  group: z.enum([
    "core",
    "services",
    "service-areas",
    "projects",
    "resources",
    "tools",
    "legal",
    "faq",
  ]),
  primary: z.string().min(4),
  secondary: z.string().min(3),
  category: z.string().optional(),
});

export const routes = entry
  .array()
  .min(1)
  .parse(JSON.parse(readFileSync("content/routes.json", "utf8")));

const routeMap = new Map(routes.map((r) => [r.path, r]));

const pages = z
  .record(
    z.string(),
    z.object({
      photo: photoIdSchema,
      summary: z.string().min(40),
      heading: z.string(),
      body: z.string().min(60),
      related: z.array(z.string()).min(2),
      source: z.url({ protocol: /^https?$/ }).optional(),
    }),
  )
  .parse(JSON.parse(readFileSync("content/pages.json", "utf8")));

for (const r of routes) {
  if (!pages[r.path]) throw Error("Missing pages.json entry for " + r.path);
  if (!book[r.path]) throw Error("Missing editorial.json entry for " + r.path);
  if (!seoMeta[r.path]) throw Error("Missing faqs.json entry for " + r.path);
  if (r.group === "service-areas") {
    const city = cityNameForSlug(r.path.split("/")[2] || "");
    if (!coverageData.cities[city]?.length)
      throw Error(`Missing coverage.json ZIPs for ${city} (${r.path})`);
  }
  for (const dest of [...pages[r.path].related, ...book[r.path].next]) {
    if (!routeMap.has(dest))
      throw Error(`Invalid internal link ${dest} on ${r.path}`);
  }
}

const titleCase = (s: string) =>
  s
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bHoa\b/g, "HOA")
    .replace(/\bLrv\b/g, "LRV")
    .replace(/\bEpa\b/g, "EPA")
    .replace(/\bC33\b/g, "C-33")
    .replace(/\bCoi\b/g, "COI")
    .replace(/\bSb\b/g, "SB")
    .replace(/\bPva\b/g, "PVA")
    .replace(/\bVoc\b/g, "VOC");

export function label(path: string) {
  if (path === "/services/") return "Services";
  if (path === "/service-areas/") return "Service areas";
  if (path === "/contact/") return "Contact";
  if (path === "/free-estimate/") return "Free estimate";
  if (path === "/projects/") return "Painting ideas";
  if (path === "/resources/") return "Painting guides";
  if (path === "/tools/") return "Planning tools";
  if (path === "/sitemap/") return "Site directory";
  if (path === "/faq/") return "FAQs";
  const r = routeMap.get(path);
  if (!r) throw Error("Unknown destination " + path);
  if (r.group === "service-areas")
    return cityNameForSlug(path.split("/")[2] || "");
  if (r.group === "services") {
    const seg = path.split("/")[2] || "";
    return titleCase(seg)
      .replace("Deck Fence", "Deck and Fence")
      .replace("Trim Door", "Trim and Door")
      .replace("Commercial HOA", "Commercial and HOA");
  }
  return r.h1;
}

function links(paths: string[]) {
  return (
    '<div class="linklist">' +
    paths
      .map(
        (path) => `<a href="${path}">${esc(label(path))}${icon("arrow")}</a>`,
      )
      .join("") +
    "</div>"
  );
}

const categories: Record<string, string> = {
  services: "Painting services",
  "service-areas": "Service areas",
  projects: "Painting ideas",
  resources: "Painting guides",
  tools: "Planning tools",
  faq: "FAQs",
};

export const groups = (name: string) =>
  routes.filter((r) => r.group === name).map((r) => r.path);

export const tools = groups("tools");
export const guides = groups("resources");
const allCities = groups("service-areas");
const allFaqRoutes = routes.filter((r) => r.group === "faq");
const allServices = routes.filter((r) => r.group === "services");

const origin = "https://wppaint.com";
const homeOg = assetMeta("home", 1632);

const orgNodeCompact = {
  "@type": ["HousePainter", "LocalBusiness"],
  "@id": origin + "/#organization",
  name: "West Pacific Painting Inc.",
  url: origin + "/",
  telephone: "+1-760-421-3216",
  email: "info@wppaint.com",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Vista",
    addressRegion: "CA",
    postalCode: "92081",
    addressCountry: "US",
  },
  identifier: {
    "@type": "PropertyValue",
    propertyID: "CSLB",
    value: "1134028",
  },
};

const orgNodeFull = {
  ...orgNodeCompact,
  logo: {
    "@type": "ImageObject",
    "@id": origin + "/#logo",
    url: origin + "/assets/logo.png",
    width: 480,
    height: 107,
  },
  image: {
    "@type": "ImageObject",
    "@id": origin + "/#primaryimage",
    url: origin + homeOg.url,
    width: homeOg.width,
    height: homeOg.height,
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: 33.2,
    longitude: -117.2425,
  },
  contactPoint: {
    "@type": "ContactPoint",
    telephone: "+1-760-421-3216",
    email: "info@wppaint.com",
    contactType: "customer service",
    areaServed: "US-CA",
    availableLanguage: ["English"],
  },
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "08:00",
      closes: "18:00",
    },
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Saturday"],
      opens: "09:00",
      closes: "17:00",
    },
  ],
  identifier: {
    ...orgNodeCompact.identifier,
    url: "https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1134028",
  },
  hasCredential: {
    "@type": "EducationalOccupationalCredential",
    credentialCategory: "California Painting and Decorating Contractor (C-33)",
    recognizedBy: {
      "@type": "GovernmentOrganization",
      name: "California Contractors State License Board",
    },
    url: "https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1134028",
  },
  knowsAbout: [
    "Residential Interior and Exterior Painting",
    "Stucco Surface Preparation and Alkali-Resistant Priming",
    "Kitchen Cabinet Spray Refinishing",
    "Commercial and HOA Multi-Building Repainting",
    "SDAPCD Rule 67.0.1 Low-VOC Architectural Coatings",
    "North County San Diego Coastal and Inland Micro-Climate Coatings",
  ],
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Painting Services in Vista & North County San Diego",
    itemListElement: allServices.map((s) => ({
      "@type": "Offer",
      itemOffered: {
        "@type": "Service",
        name: label(s.path),
        url: origin + s.path,
      },
    })),
  },
  sameAs: [
    "https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1134028",
  ],
  areaServed: Object.keys(coverageData.cities).map((name) => `${name}, CA`),
};

function estimateWords(path: string) {
  const pg = pages[path];
  const ed = book[path];
  const parts = [
    routeMap.get(path)?.h1 || "",
    pg?.summary || "",
    pg?.heading || "",
    pg?.body || "",
    ed?.tldr || "",
    ed?.heading || "",
    ...(ed?.sections || []).map((s) => s.title + " " + s.text),
    ...(ed?.process || []).map((s) => s.step + " " + s.detail),
    ed?.specTable
      ? [
          ed.specTable.title,
          ed.specTable.intro,
          ...ed.specTable.headers,
          ...ed.specTable.rows.flat(),
        ].join(" ")
      : "",
    ed?.example || "",
    ...pageFaqs(path).map((f) => f.q + " " + f.a),
  ];
  return parts.join(" ").trim().split(/\s+/).filter(Boolean).length;
}

const collectionHubMap: Record<string, string> = {
  "/services/": "services",
  "/service-areas/": "service-areas",
  "/projects/": "projects",
  "/resources/": "resources",
  "/tools/": "tools",
  "/faq/": "faq",
};

const contentMtimeMs = Math.max(
  ...["routes", "pages", "editorial", "faqs"].map(
    (f) => statSync(`content/${f}.json`).mtimeMs,
  ),
);
export const contentDate = new Date(contentMtimeMs).toISOString().slice(0, 10);
const contentMonthLabel = new Date(
  contentDate + "T00:00:00Z",
).toLocaleDateString("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function meta(r: (typeof routes)[number]) {
  const { path, group, h1 } = r;
  const page = pages[path];
  const seo = seoMeta[path];
  const url = origin + path;
  const parent = categories[group];
  const imgInfo = path === "/" ? homeOg : assetMeta(book[path].photos[0], 1280);
  const image = origin + imgInfo.url;
  const rawTitle =
    seo?.title ||
    (path === "/"
      ? "North County San Diego Painters"
      : group === "services"
        ? label(path) + " in North County"
        : h1);
  const full = fullTitle(rawTitle);
  const description = seo?.description || page.summary;

  const crumbs = [
    ["Home", "/"],
    ...(parent ? [[parent, "/" + group + "/"]] : []),
    [path === "/" ? "Home" : label(path), path],
  ];

  const isCollection = path in collectionHubMap || path === "/sitemap/";
  const pageType =
    path === "/about/"
      ? ["WebPage", "AboutPage"]
      : path === "/contact/"
        ? ["WebPage", "ContactPage"]
        : isCollection
          ? ["WebPage", "CollectionPage"]
          : "WebPage";

  const isPrimaryOrgPage =
    path === "/" || path === "/about/" || path === "/contact/";

  const mainEntityId =
    group === "services" || group === "service-areas"
      ? url + "#service"
      : group === "resources" || group === "faq"
        ? url + "#article"
        : group === "tools"
          ? url + "#app"
          : group === "projects"
            ? url + "#study"
            : path === "/our-process/" && book[path]?.process?.length
              ? url + "#howto"
              : path in collectionHubMap
                ? url + "#itemlist"
                : "";

  const records: object[] = [
    isPrimaryOrgPage ? orgNodeFull : orgNodeCompact,
    {
      "@type": "WebSite",
      "@id": origin + "/#website",
      url: origin + "/",
      name: "West Pacific Painting Inc.",
      publisher: { "@id": origin + "/#organization" },
      inLanguage: "en-US",
    },
    {
      "@type": pageType,
      "@id": url + "#webpage",
      url,
      name: full,
      description,
      dateModified: contentDate,
      isPartOf: { "@id": origin + "/#website" },
      about: { "@id": origin + "/#organization" },
      ...(mainEntityId ? { mainEntity: { "@id": mainEntityId } } : {}),
      primaryImageOfPage: {
        "@type": "ImageObject",
        url: image,
        width: imgInfo.width,
        height: imgInfo.height,
      },
      inLanguage: "en-US",
      ...(path === "/" ? {} : { breadcrumb: { "@id": url + "#breadcrumb" } }),
    },
  ];

  if (path !== "/") {
    records.push({
      "@type": "BreadcrumbList",
      "@id": url + "#breadcrumb",
      itemListElement: crumbs.map(([name, p], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item: origin + p,
      })),
    });
  }

  if (path in collectionHubMap) {
    const childRoutes = routes.filter(
      (x) => x.group === collectionHubMap[path],
    );
    records.push({
      "@type": "ItemList",
      "@id": url + "#itemlist",
      name: h1,
      numberOfItems: childRoutes.length,
      mainEntityOfPage: { "@id": url + "#webpage" },
      itemListElement: childRoutes.map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: item.h1,
        url: origin + item.path,
      })),
    });
  }

  if (group === "services") {
    records.push({
      "@type": "Service",
      "@id": url + "#service",
      name: h1,
      serviceType: label(path),
      description,
      url,
      image,
      provider: { "@id": origin + "/#organization" },
      areaServed: {
        "@type": "AdministrativeArea",
        name: "North County San Diego, CA",
      },
      mainEntityOfPage: { "@id": url + "#webpage" },
    });
  }

  if (group === "service-areas") {
    const city = cityNameForSlug(path.split("/")[2] || "");
    records.push({
      "@type": "Service",
      "@id": url + "#service",
      name: h1,
      serviceType: `Residential, Commercial & HOA Painting in ${city}, CA`,
      description,
      url,
      image,
      provider: { "@id": origin + "/#organization" },
      areaServed: {
        "@type": "City",
        name: `${city}, CA`,
        containedInPlace: {
          "@type": "AdministrativeArea",
          name: "San Diego County, CA",
        },
        ...(page.source ? { sameAs: page.source } : {}),
      },
      mainEntityOfPage: { "@id": url + "#webpage" },
    });
  }

  if (group === "resources" || group === "faq") {
    records.push({
      "@type": "Article",
      "@id": url + "#article",
      headline: h1,
      description,
      image: [image],
      url,
      wordCount: estimateWords(path),
      articleSection:
        r.category || (group === "faq" ? "Painting Q&A" : "Painting Guide"),
      datePublished: "2026-12-31",
      dateModified: contentDate,
      author: {
        "@type": "Organization",
        "@id": origin + "/#organization",
        name: "West Pacific Painting Inc.",
      },
      publisher: { "@id": origin + "/#organization" },
      mainEntityOfPage: { "@id": url + "#webpage" },
      isAccessibleForFree: true,
    });
  }

  if (group === "projects") {
    records.push({
      "@type": "CreativeWork",
      "@id": url + "#study",
      name: h1,
      description,
      url,
      image,
      creator: { "@id": origin + "/#organization" },
      mainEntityOfPage: { "@id": url + "#webpage" },
    });
  }

  if (path === "/our-process/" && book[path]?.process?.length) {
    records.push({
      "@type": "HowTo",
      "@id": url + "#howto",
      name: h1,
      description,
      mainEntityOfPage: { "@id": url + "#webpage" },
      step: book[path].process.map((s, idx) => ({
        "@type": "HowToStep",
        position: idx + 1,
        name: s.step,
        text: s.detail,
      })),
    });
  }

  if (group === "tools") {
    records.push({
      "@type": "WebApplication",
      "@id": url + "#app",
      name: h1,
      description,
      url,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "All",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      provider: { "@id": origin + "/#organization" },
      mainEntityOfPage: { "@id": url + "#webpage" },
    });
  }

  const rendersFaqs =
    path === "/" ||
    group === "services" ||
    group === "service-areas" ||
    group === "resources" ||
    group === "tools" ||
    group === "projects" ||
    group === "faq";

  const faqItems = rendersFaqs
    ? path === "/"
      ? homeFaqs.map(({ q, a }) => ({ q, a }))
      : pageFaqs(path)
    : [];

  if (faqItems.length) {
    records.push({
      "@type": "FAQPage",
      "@id": url + "#faq",
      isPartOf: { "@id": url + "#webpage" },
      mainEntityOfPage: { "@id": url + "#webpage" },
      mainEntity: faqItems.map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    });
  }

  const heroPreload =
    path === "/"
      ? '<link rel="preload" as="image" type="image/avif" fetchpriority="high" media="(max-width:799px)" imagesrcset="/assets/derived/home-mobile-480.avif 480w, /assets/derived/home-mobile-768.avif 768w" imagesizes="100vw"><link rel="preload" as="image" type="image/avif" fetchpriority="high" media="(min-width:800px)" imagesrcset="/assets/derived/home-768.avif 768w, /assets/derived/home-1024.avif 1024w, /assets/derived/home-1440.avif 1440w, /assets/derived/home-1632.avif 1632w" imagesizes="100vw">'
      : "";

  const head = `${heroPreload}<link rel="canonical" href="${url}"><meta name="description" content="${esc(description)}">
 <meta property="og:site_name" content="West Pacific Painting Inc."><meta property="og:locale" content="en_US">
 <meta property="og:title" content="${esc(full)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${image}"><meta property="og:image:width" content="${imgInfo.width}"><meta property="og:image:height" content="${imgInfo.height}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="${group === "resources" || group === "faq" ? "article" : "website"}">
 <meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(full)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${image}">
 <script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": records }).replaceAll("<", "\\u003c")}</script>`;
  return { title: rawTitle, head };
}

function buildFilterHub(
  groupName: string,
  title: string,
  lead: string,
  singular = "guide",
  plural = "guides",
  extraControls = "",
) {
  const items = routes.filter((r) => r.group === groupName);
  const cats = [...new Set(items.map((r) => r.category || "General"))];
  const pills = `<div class="hub-filters" data-hub-filter data-unit-singular="${esc(singular)}" data-unit-plural="${esc(plural)}" role="group" aria-label="Filter ${esc(title)}"><button type="button" data-cat="all" aria-pressed="true">All (${items.length})</button>${cats
    .map((c) => {
      const n = items.filter((r) => (r.category || "General") === c).length;
      return `<button type="button" data-cat="${esc(c)}" aria-pressed="false">${esc(c)} (${n})</button>`;
    })
    .join(
      "",
    )}</div><p class="filter-status" role="status" data-filter-count>Showing ${items.length} ${esc(plural)}</p><p class="filter-empty" role="status" data-filter-empty hidden>No matching ${esc(plural)} found. Clear the filter or search term to browse all ${items.length} ${esc(plural)}.</p>`;
  const cards = `<div class="hub-grid">${items
    .map(
      (r) =>
        `<div class="hub-card" data-item-cat="${esc(r.category || "General")}"><span class="hub-tag">${esc(r.category || "General")}</span><h3><a href="${r.path}">${esc(r.h1)}</a></h3><p>${esc(pages[r.path].summary)}</p></div>`,
    )
    .join("")}</div>`;
  return `<section id="browse-${esc(groupName)}" tabindex="-1" class="indices"><h2>${esc(title)}</h2><p>${esc(lead)}</p>${extraControls}${pills}${cards}<p class="back-top"><a href="#browse-${esc(groupName)}">Back to category filters ${icon("arrow")}</a></p></section>`;
}

function buildToolsHub() {
  const allTools = routes.filter((r) => r.group === "tools");
  const cats = [
    ...new Set(allTools.map((r) => r.category || "Planning Tools")),
  ];
  return `<section id="all-tools" class="indices"><h2>All ${allTools.length} ungated painting calculators &amp; selectors</h2><p>Plan rooms, stucco exteriors, decks, cabinets, multi-building HOA scopes, sheen, primer, LRV heat load, and North County ZIP coverage without entering contact details first.</p>${cats
    .map((cat) => {
      const subset = allTools.filter(
        (r) => (r.category || "Planning Tools") === cat,
      );
      return `<div class="tool-group"><h3>${esc(cat)}</h3><div class="hub-grid">${subset
        .map(
          (r) =>
            `<div class="hub-card"><h4><a href="${r.path}">${esc(r.h1)}${icon("arrow")}</a></h4><p>${esc(pages[r.path].summary)}</p></div>`,
        )
        .join("")}</div></div>`;
    })
    .join("")}</section>`;
}

function buildHtmlSitemap() {
  const sections: [string, (typeof routes)[number][]][] = [
    [
      "Core & company pages",
      routes.filter((r) => r.group === "core" || r.group === "legal"),
    ],
    ["Painting services", routes.filter((r) => r.group === "services")],
    [
      "North County service areas",
      routes.filter((r) => r.group === "service-areas"),
    ],
    ["Interactive planning tools", routes.filter((r) => r.group === "tools")],
    [
      "Painting ideas & finish guides",
      routes.filter((r) => r.group === "projects"),
    ],
    [
      "Painting guides & comparisons",
      routes.filter((r) => r.group === "resources"),
    ],
    ["Painting Q&As", routes.filter((r) => r.group === "faq")],
  ];
  return `<section class="sitemap-hub">${sections
    .map(
      ([heading, list]) =>
        `<div class="sitemap-block"><h2>${esc(`${heading} (${list.length})`)}</h2><div class="linklist">${list
          .map((r) => `<a href="${r.path}">${esc(label(r.path))}</a>`)
          .join("")}</div></div>`,
    )
    .join("")}</section>`;
}

function hashIdx(s: string, mod: number) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % mod;
}

const allProjects = groups("projects");
const routeIndex = new Map(routes.map((r, i) => [r.path, i]));

const projectByService: Record<string, string> = {
  "residential-painting": "/projects/interior-home-repaint/",
  "exterior-painting": "/projects/exterior-home-transformation/",
  "stucco-painting": "/projects/exterior-home-transformation/",
  "interior-painting": "/projects/interior-home-repaint/",
  "drywall-repair": "/projects/interior-home-repaint/",
  "popcorn-ceiling-removal": "/projects/interior-home-repaint/",
  "trim-door-painting": "/projects/interior-home-repaint/",
  "cabinet-refinishing": "/projects/kitchen-cabinet-refinishing/",
  "hoa-painting": "/projects/hoa-community-repaint/",
  "condominium-painting": "/projects/hoa-community-repaint/",
  "multifamily-painting": "/projects/hoa-community-repaint/",
  "commercial-painting": "/projects/commercial-property-painting/",
  "commercial-hoa-painting": "/projects/commercial-property-painting/",
  "office-painting": "/projects/commercial-property-painting/",
  "retail-painting": "/projects/commercial-property-painting/",
  "warehouse-painting": "/projects/commercial-property-painting/",
  "wood-staining": "/projects/wood-restoration-staining/",
  "deck-fence-staining": "/projects/wood-restoration-staining/",
};

for (const dest of Object.values(projectByService)) {
  if (!routeMap.has(dest))
    throw Error("Invalid projectByService route " + dest);
}

const visualFaqCategories = new Set([
  "Stucco & Masonry",
  "Coastal Salt Air & Climate",
  "Drywall & Interior Finish",
  "Kitchen Cabinets & Trim",
  "Decks, Fences & Wood",
]);

function isVisualFaq(r: (typeof routes)[number]) {
  if (r.category && visualFaqCategories.has(r.category)) return true;
  return /crack|peel|blister|chalk|efflorescence|mildew|stain|rot|sag|lap|flash|texture|popcorn|grain|sheen|rust|salt|fade|bleed|stucco|drywall|cabinet|deck|fence|wood/.test(
    r.path,
  );
}

function serviceAudienceNote(service: string) {
  if (/^(office|retail|warehouse|commercial)/.test(service)) {
    return {
      cls: "tone-commercial",
      title: "Commercial access, hours & handoff",
      copy: "Scopes are organized around occupied suites, off-hours shifts, low-VOC compliance, COI documentation, and clean daily return-to-service.",
    };
  }
  if (/^(hoa|condominium|multifamily)/.test(service)) {
    return {
      cls: "tone-hoa",
      title: "Board review, phasing & resident communication",
      copy: "Multi-building programs include clear written specifications, color sample verification, staged building order, and shared-space protection.",
    };
  }
  return {
    cls: "tone-residential",
    title: "Room protection, prep & daily livability",
    copy: "Floors, furniture, hardware, and landscaping are masked cleanly, with California low-VOC coatings and a raking-light walkthrough before wrap-up.",
  };
}

export function matchingFaqSpokes(path: string, group: string) {
  if (group === "faq" || group === "legal" || path === "/faq/") return [];
  const idx = routeIndex.get(path) ?? hashIdx(path, allFaqRoutes.length);
  const lower = path.toLowerCase();
  const catPick =
    lower.includes("coast") ||
    lower.includes("oceanside") ||
    lower.includes("carlsbad") ||
    lower.includes("encinitas") ||
    lower.includes("cardiff") ||
    lower.includes("solana") ||
    lower.includes("del-mar")
      ? "Coastal Salt Air & Climate"
      : lower.includes("cabinet") ||
          lower.includes("trim") ||
          lower.includes("door")
        ? "Kitchen Cabinets & Trim"
        : lower.includes("deck") ||
            lower.includes("fence") ||
            lower.includes("wood") ||
            lower.includes("stain")
          ? "Decks, Fences & Wood"
          : lower.includes("hoa") ||
              lower.includes("condo") ||
              lower.includes("davis") ||
              lower.includes("sb-326")
            ? "California HOA & ARC Rules"
            : lower.includes("commercial") ||
                lower.includes("office") ||
                lower.includes("retail") ||
                lower.includes("warehouse") ||
                lower.includes("coi") ||
                lower.includes("multifamily")
              ? "Commercial & Warehouse Specs"
              : lower.includes("drywall") ||
                  lower.includes("ceiling") ||
                  lower.includes("interior") ||
                  lower.includes("popcorn")
                ? "Drywall & Interior Finish"
                : lower.includes("stucco") || lower.includes("exterior")
                  ? "Stucco & Masonry"
                  : "Prep, Quotes & C-33 Licensing";
  const pool = allFaqRoutes.filter((r) => r.category === catPick);
  const topical = pool.length ? pool[idx % pool.length].path : "";
  const sweep = allFaqRoutes[idx % allFaqRoutes.length].path;
  return [...new Set([topical, sweep].filter(Boolean))];
}

function indexGroups(
  title: string,
  lists: [string, string, string[]][],
  group: string,
) {
  return `<section class="indices"><h2>${esc(title)}</h2><div class="three">${lists.map(([heading, img, slugs]) => `<div class="group-col">${shot(img, false, true)}<h3>${esc(heading)}</h3>${links(slugs.map((s) => "/" + group + "/" + s + "/").filter((p) => routeMap.has(p)))}</div>`).join("")}</div></section>`;
}

function visualLinks(paths: string[]) {
  return `<div class="visual-links">${paths.map((x) => `<a class="visual-card" href="${x}">${shot(book[x].photos[0], false, true, true)}<span class="card-title">${esc(label(x))} ${icon("arrow")}</span></a>`).join("")}</div>`;
}

function renderRelatedBlock(
  path: string,
  group: string,
  service: string,
  heading: string,
  used: Set<string>,
  withThumbs = true,
) {
  const p = pages[path];
  const extra = book[path];
  const fallbackThumbPool = [
    "lounge",
    "adobe",
    "plans",
    "blue",
    "patio",
    "studio",
    "commons",
    "eaves",
    "bedroom",
    "garden",
  ];
  const thumb = (x: string) => {
    if (!withThumbs) return "";
    const id =
      book[x].photos.find((pid) => !used.has(pid)) ||
      fallbackThumbPool.find((pid) => !used.has(pid)) ||
      book[x].photos[0];
    used.add(id);
    return shot(id, false, true, true);
  };

  const nonFooterCities = allCities.filter(
    (c) =>
      ![
        "/service-areas/vista/",
        "/service-areas/carlsbad/",
        "/service-areas/oceanside/",
        "/service-areas/encinitas/",
      ].includes(c),
  );
  const rIdx = routeIndex.get(path) ?? 0;
  const rotatingCity = nonFooterCities[rIdx % nonFooterCities.length];
  const rotatingGuide = guides[rIdx % guides.length];
  const rotatingProject = allProjects[rIdx % allProjects.length];
  const rotatingService = allServices[rIdx % allServices.length].path;
  const rotatingTool = tools[rIdx % tools.length];
  const faqSpokes = matchingFaqSpokes(path, group);
  const projLink =
    service && projectByService[service] ? [projectByService[service]] : [];

  const clusterCross =
    group === "services"
      ? [
          ...projLink,
          ...faqSpokes,
          rotatingGuide,
          rotatingCity,
          "/tools/painting-cost-calculator/",
        ]
      : group === "service-areas"
        ? [
            rotatingProject,
            ...faqSpokes,
            rotatingGuide,
            "/tools/service-area-checker/",
          ]
        : group === "resources"
          ? [
              ...faqSpokes,
              rotatingProject,
              rotatingCity,
              "/tools/painting-cost-calculator/",
            ]
          : group === "tools"
            ? [...faqSpokes, rotatingGuide, rotatingProject, rotatingCity]
            : group === "projects"
              ? [...faqSpokes, rotatingGuide, rotatingCity, "/services/"]
              : group === "faq"
                ? [
                    rotatingService,
                    rotatingTool,
                    rotatingGuide,
                    allFaqRoutes[(rIdx + 1) % allFaqRoutes.length].path,
                    rotatingProject,
                    rotatingCity,
                  ]
                : path === "/resources/" || path === "/service-areas/"
                  ? ["/sitemap/", "/tools/", "/faq/"]
                  : [];

  const crossPaths = [
    ...new Set([
      ...projLink,
      ...p.related.filter((x) => !extra.next.includes(x) && routeMap.has(x)),
      ...clusterCross,
    ]),
  ]
    .filter((x) => x !== path && !extra.next.includes(x) && routeMap.has(x))
    .slice(0, 10);

  const crossLinksHtml = crossPaths.length
    ? `<div class="cross-links"><h3>More North County resources &amp; Q&amp;As</h3>${links(crossPaths)}</div>`
    : "";

  return `<section id="related" class="related"><h2>${esc(heading)}</h2><div class="next-page">${extra.next
    .filter((x) => routeMap.has(x))
    .map(
      (x) =>
        `<div class="related-card"><h3><a href="${x}">${thumb(x)}<span class="card-title">${esc(label(x))} ${icon("arrow")}</span></a></h3><p>${esc(pages[x].summary)}</p></div>`,
    )
    .join("")}</div>${crossLinksHtml}</section>`;
}

export function content(r: (typeof routes)[number]) {
  const { path, group, h1 } = r;
  const p = pages[path];
  const extra = book[path];
  const parent = categories[group];
  const slug = path.split("/")[2] || "";
  const service = group === "services" ? slug : "";
  const type = service.match(/^(office|retail|warehouse|commercial)/)
    ? "office"
    : service.match(/^(hoa|multifamily)/)
      ? "community"
      : service.startsWith("condominium")
        ? "condo"
        : "";
  const query = new URLSearchParams();
  if (service) query.set("service", service);
  if (type) query.set("type", type);
  if (group === "service-areas") query.set("area", slug);
  const qs = query.size ? "?" + esc(query.toString()) : "";
  const cta = start().replace("/free-estimate/", "/free-estimate/" + qs);
  const src = p.source
    ? `<p class="source"><a href="${esc(p.source)}" rel="noopener">${group === "service-areas" ? "Local reference" : "Further reading"} · ${esc(new URL(p.source).hostname.replace("www.", ""))}</a></p>`
    : "";
  const trail = `<nav class="crumb" aria-label="Breadcrumb"><a href="/">Home</a> <span aria-hidden="true">/</span> ${parent ? `<a href="/${group}/">${esc(parent)}</a> <span aria-hidden="true">/</span> ` : ""}<span>${esc(label(path))}</span></nav>`;

  const used = new Set(extra.photos);
  if (path === "/projects/") {
    for (const x of groups("projects")) used.add(book[x].photos[0]);
  }

  // 1. HTML Sitemap — clean full directory (no hero photo, no sales close, no tech table)
  if (path === "/sitemap/") {
    return `<div class="wrap page-utility page-sitemap">${trail}<div class="utility-head"><h1>${esc(h1)}</h1><p class="page-lead">${esc(p.summary)}</p></div>${buildHtmlSitemap()}</div>`;
  }

  // 2. Legal pages — clean reading layout (no hero photo, no TOC, no sales close, no tech table)
  if (group === "legal") {
    const policySections = extra.sections
      .map(
        (s, idx) =>
          `<section id="sec-${idx + 1}" class="policy-sec"><h2>${esc(s.title)}</h2>${renderParagraphs(s.text)}</section>`,
      )
      .join("");
    return `<article class="wrap page-utility page-legal">${trail}<div class="utility-head"><h1>${esc(h1)}</h1><p class="page-lead">${esc(p.summary)}</p></div><div class="policy-body"><h2>${esc(p.heading)}</h2>${renderParagraphs(p.body)}${policySections}<p class="policy-contact">Questions about this page? Call ${phone}, email <a href="mailto:info@wppaint.com">info@wppaint.com</a>, or visit our <a href="/contact/">contact page</a>.</p></div></article>`;
  }

  // 3. Contact — start immediately with direct channels and short callback form
  if (path === "/contact/") {
    return `<div class="wrap page-utility page-contact">${trail}<div class="utility-head"><h1>${esc(h1)}</h1><p class="page-lead">${esc(p.summary)}</p></div><div class="contact-layout"><div class="contact-direct"><h2>Direct contact</h2><ul class="contact-channels"><li><span>Call</span>${phone}</li><li><span>Text</span><a href="sms:+17604213216">Text (760) 421-3216</a></li><li><span>Email</span><a href="mailto:info@wppaint.com">info@wppaint.com</a></li></ul><p class="contact-hours"><strong>Hours:</strong> Monday–Friday, 8 am–6 pm · Saturday, 9 am–5 pm Pacific</p><p class="contact-meta">Vista, CA · California CSLB #1134028 (C-33) · Residential, commercial &amp; HOA painting across North County San Diego.</p><p class="contact-alt"><a class="overview" href="/free-estimate/">Need a written scope? Use the short estimate form ${icon("arrow")}</a></p></div><div class="contact-form-col">${quick}</div></div></div>`;
  }

  // 4. Reviews — honest reference-request page (no review matrix, no placeholder stars/counts)
  if (path === "/reviews/") {
    const related = renderRelatedBlock(
      path,
      group,
      "",
      "Explore West Pacific",
      used,
      true,
    );
    return `<article class="wrap page-company page-reviews">${trail}<div class="company-head"><h1>${esc(h1)}</h1><p class="page-lead">${esc(p.summary)}</p><div class="actions"><a class="cta" href="/contact/">Request project references ${icon("arrow")}</a>${phone}</div></div><div class="company-reading"><h2>${esc(p.heading)}</h2>${renderParagraphs(p.body)}<div class="section-foot"><a class="overview" href="https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1134028" rel="noopener">Verify California CSLB License #1134028 ${icon("arrow")}</a><a class="overview" href="/projects/">Browse painting ideas &amp; finish guides ${icon("arrow")}</a><a class="overview" href="/free-estimate/">Request a free estimate ${icon("arrow")}</a></div><div class="longform-grid">${extra.sections
      .slice(0, 4)
      .map(
        (s, idx) =>
          `<div id="sec-${idx + 1}" class="sec-block"><h3>${esc(s.title)}</h3>${renderParagraphs(s.text)}</div>`,
      )
      .join("")}</div></div>${related}</article>${closing(cta)}`;
  }

  // 5. About & Our Process — company editorial templates
  if (path === "/about/" || path === "/our-process/") {
    const related = renderRelatedBlock(
      path,
      group,
      "",
      "Explore West Pacific",
      used,
      true,
    );
    if (path === "/our-process/") {
      const roles = [
        "Walk the spaces with us and point out priority wear, timing needs, or HOA rules.",
        "Review the written surface list, primer choices, and sheen notes before work begins.",
        "Clear small fragile items from immediate work zones and confirm access or pet areas.",
        "Approve physical color samples in natural room light before finish coats proceed.",
        "Walk finished walls and trim under daylight with our lead and keep labeled touch-up paint.",
      ];
      const stepPhotos = ["brush", "plaster", "sleeve"];
      const stepsHtml = (extra.process || [])
        .map(
          (s, i) =>
            `<li class="process-stage"><span class="step-num" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span><div><h3>${esc(s.step)}</h3><p>${esc(s.detail)}</p><p class="customer-role"><strong>Your role:</strong> ${esc(roles[i] || "Confirm access and questions with your lead painter.")}</p></div></li>`,
        )
        .join("");
      return `<article class="wrap page-company page-process">${trail}<div class="lead"><div><h1>${esc(h1)}</h1><p>${esc(p.summary)}</p><div class="actions">${cta}${phone}</div></div><figure>${shot(extra.photos[0], true)}</figure></div><section id="overview" class="company-reading"><h2>${esc(p.heading)}</h2>${renderParagraphs(p.body)}</section><section id="process-steps" class="field"><h2>Walkthrough to final handoff</h2><div class="process-photos">${stepPhotos.map((id) => shot(id, false, true)).join("")}</div><ol class="process-steps">${stepsHtml}</ol></section><section class="field"><h2 id="details">${esc(extra.heading)}</h2><div class="longform-grid">${extra.sections
        .map(
          (s, idx) =>
            `<div id="sec-${idx + 1}" class="sec-block"><h3>${esc(s.title)}</h3>${renderParagraphs(s.text)}</div>`,
        )
        .join("")}</div></section>${related}</article>${closing(cta)}`;
    }
    return `<article class="wrap page-company page-about">${trail}<div class="lead"><div><h1>${esc(h1)}</h1><p>${esc(p.summary)}</p><div class="actions">${cta}${phone}</div></div><figure>${shot(extra.photos[0], true)}</figure></div><div id="overview" class="reading"><div><h2>${esc(p.heading)}</h2>${renderParagraphs(p.body)}<p><a class="overview" href="https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1134028" rel="noopener">Verify California CSLB License #1134028 (C-33) ${icon("arrow")}</a></p></div><aside><h2>Vista headquarters</h2><p>West Pacific Painting Inc. operates out of Vista, CA serving 18 North County communities with residential, commercial, and HOA painting.</p><a href="/our-process/">See our painting process ${icon("arrow")}</a>${phone}</aside></div><section class="field"><h2 id="details">${esc(extra.heading)}</h2><div class="duet reverse"><div class="steps-copy">${extra.sections
      .slice(0, 3)
      .map(
        (s, idx) =>
          `<div id="sec-${idx + 1}" class="sec-block"><h3>${esc(s.title)}</h3>${renderParagraphs(s.text)}</div>`,
      )
      .join(
        "",
      )}</div><div class="paired">${shot(extra.photos[1])}${shot(extra.photos[2])}</div></div></section>${related}</article>${closing(cta)}`;
  }

  // 6. Tools Detail — interactive tool IMMEDIATELY first!
  if (group === "tools") {
    const related = renderRelatedBlock(
      path,
      group,
      "",
      "More planning tools & guides",
      used,
      true,
    );
    const sectionBlocks = extra.sections
      .map(
        (s, idx) =>
          `<div id="sec-${idx + 1}" class="sec-block"><h3>${esc(s.title)}</h3>${renderParagraphs(s.text)}</div>`,
      )
      .join("");
    return `<div class="wrap toolbox page-tool">${trail}<div class="tool-head"><h1>${esc(h1)}</h1><p class="toolbox-lead">${esc(p.summary)}</p></div><div id="tool-app">${toolPage(slug)}</div><section id="overview" class="tool-guide"><h2>${esc(p.heading)}</h2>${renderParagraphs(p.body)}${src}</section><section class="field tool-details"><h2 id="details">${esc(extra.heading)}</h2><div class="longform-grid">${sectionBlocks}</div><div class="example-band">${renderExample(path, "Worked planning example")}</div></section>${renderSpecTable(path, group)}${faqBlock(path, "Frequently asked questions")}${related}</div>${closing(cta)}`;
  }

  // 7. Tools Hub
  if (path === "/tools/") {
    const related = renderRelatedBlock(
      path,
      group,
      "",
      "Related painting guides",
      used,
      true,
    );
    return `<div class="wrap page-hub page-tools-hub">${trail}<div class="hub-head"><h1>${esc(h1)}</h1><p class="page-lead">${esc(p.summary)}</p></div>${buildToolsHub()}<section id="overview" class="hub-overview"><h2>${esc(p.heading)}</h2>${renderParagraphs(p.body)}</section>${related}</div>${closing(cta)}`;
  }

  // 8. Services Hub — 3 photo-led audience paths + all 18 services grouped cleanly
  if (path === "/services/") {
    const related = renderRelatedBlock(
      path,
      group,
      "",
      "Planning tools & local guides",
      used,
      true,
    );
    const audienceCards = `<div class="audience-grid">
      <a class="audience-card audience-primary" href="/services/residential-painting/">${picture("lounge", { eager: true, decorative: true, maxWidth: 1024, sizes: "(max-width: 799px) 92vw, 52vw" })}<span class="audience-copy"><span class="card-title">Residential painting ${icon("arrow")}</span><span class="audience-desc">Interiors, cabinets, trim, drywall, and stucco exteriors for North County homes.</span></span></a>
      <a class="audience-card" href="/services/commercial-painting/">${picture("office", { decorative: true, maxWidth: 768, sizes: "(max-width: 799px) 92vw, 36vw" })}<span class="audience-copy"><span class="card-title">Commercial painting ${icon("arrow")}</span><span class="audience-desc">Offices, retail suites, and warehouses phased around your operating schedule.</span></span></a>
      <a class="audience-card" href="/services/hoa-painting/">${picture("commons", { decorative: true, maxWidth: 768, sizes: "(max-width: 799px) 92vw, 36vw" })}<span class="audience-copy"><span class="card-title">HOA &amp; multifamily painting ${icon("arrow")}</span><span class="audience-desc">Multi-building exteriors, condos, and corridors with written specs and clear notices.</span></span></a>
    </div>`;
    const grouped = indexGroups(
      "All 18 painting services by need",
      [
        [
          "Homes & interiors",
          "blue",
          [
            "residential-painting",
            "interior-painting",
            "cabinet-refinishing",
            "drywall-repair",
            "popcorn-ceiling-removal",
            "trim-door-painting",
          ],
        ],
        [
          "Exteriors & wood",
          "patio",
          [
            "exterior-painting",
            "stucco-painting",
            "wood-staining",
            "deck-fence-staining",
          ],
        ],
        [
          "Businesses & communities",
          "suite",
          [
            "commercial-hoa-painting",
            "commercial-painting",
            "office-painting",
            "retail-painting",
            "warehouse-painting",
            "hoa-painting",
            "condominium-painting",
            "multifamily-painting",
          ],
        ],
      ],
      "services",
    );
    return `<div class="wrap page-hub page-services-hub">${trail}<div class="hub-head"><h1>${esc(h1)}</h1><p class="page-lead">${esc(p.summary)}</p><div class="actions">${cta}${phone}</div></div>${audienceCards}${grouped}<section id="overview" class="hub-overview"><h2>${esc(p.heading)}</h2>${renderParagraphs(p.body)}</section>${related}</div>${closing(cta)}`;
  }

  // 9. Service Areas Hub — ZIP checker FIRST before grouped 3-region directory
  if (path === "/service-areas/") {
    const related = renderRelatedBlock(
      path,
      group,
      "",
      "Explore services & tools",
      used,
      true,
    );
    const areaGroups = indexGroups(
      "18 North County communities by region",
      [
        [
          "Coastal North County",
          "adobe",
          [
            "oceanside",
            "carlsbad",
            "encinitas",
            "cardiff-by-the-sea",
            "solana-beach",
            "del-mar",
          ],
        ],
        [
          "Inland North County",
          "veranda",
          [
            "vista",
            "san-marcos",
            "lake-san-marcos",
            "escondido",
            "bonsall",
            "fallbrook",
            "valley-center",
          ],
        ],
        [
          "Nearby communities",
          "entry",
          [
            "rancho-santa-fe",
            "carmel-valley",
            "rancho-bernardo",
            "rancho-penasquitos",
            "poway",
          ],
        ],
      ],
      "service-areas",
    );
    return `<div class="wrap page-hub page-areas-hub">${trail}<div class="hub-head"><h1>${esc(h1)}</h1><p class="page-lead">${esc(p.summary)}</p></div><section class="hub-zip-first">${zipCheckerWidget("Check your North County ZIP", "h2")}</section>${areaGroups}<section id="overview" class="hub-overview"><h2>${esc(p.heading)}</h2>${renderParagraphs(p.body)}</section>${related}</div>${closing(cta)}`;
  }

  // 10. Painting Ideas Hub (/projects/)
  if (path === "/projects/") {
    const related = renderRelatedBlock(
      path,
      group,
      "",
      "Related painting services & tools",
      used,
      true,
    );
    return `<div class="wrap page-ideas page-projects-hub">${trail}<div class="hub-head"><h1>${esc(h1)}</h1><p class="page-lead">${esc(p.summary)}</p><div class="actions">${cta}<a class="overview" href="/contact/">Request real project references ${icon("arrow")}</a></div></div>${gallery(visualLinks(groups("projects")))}<section id="overview" class="hub-overview"><h2>${esc(p.heading)}</h2>${renderParagraphs(p.body)}</section>${related}</div>${closing(cta)}`;
  }

  // 11. Resources Hub (/resources/) — featured current guide + decision filter pills
  if (path === "/resources/") {
    const featuredPath = "/resources/house-painting-cost-san-diego/";
    const featRoute = routeMap.get(featuredPath);
    const featPage = pages[featuredPath];
    const featuredCard =
      featRoute && featPage
        ? `<section class="featured-guide"><div class="duet"><div class="featured-copy"><span class="hub-tag">Featured guide</span><h2><a href="${featuredPath}">${esc(featRoute.h1)}</a></h2><p>${esc(featPage.summary)}</p><div class="section-foot"><a class="cta" href="${featuredPath}">Read the cost guide ${icon("arrow")}</a><a class="overview" href="/tools/painting-cost-calculator/">Try the scope calculator ${icon("arrow")}</a></div></div>${picture("plans", { eager: true, maxWidth: 1024, sizes: "(max-width: 799px) 92vw, 44vw" })}</div></section>`
        : "";
    return `<div class="wrap page-hub page-resources-hub">${trail}<div class="hub-head"><h1>${esc(h1)}</h1><p class="page-lead">${esc(p.summary)}</p></div>${featuredCard}${buildFilterHub("resources", `Browse all ${guides.length} painting guides & comparisons`, "Filter by cost & bids, Southern California paint colors, coating chemistry, or HOA & prep planning.", "guide", "guides")}</div>${closing(cta)}`;
  }

  // 12. FAQ Hub (/faq/) — local keyword search + category pills + crawlable links
  if (path === "/faq/") {
    const searchControl = `<div class="faq-search-bar"><label class="faq-search">Search questions<input id="faq-search" type="search" placeholder="Search stucco, cabinets, HOA, salt air…"></label><button type="button" id="faq-search-clear" class="secondary-btn" hidden>Clear</button></div>`;
    return `<div class="wrap page-hub page-faq-hub">${trail}<div class="hub-head"><h1>${esc(h1)}</h1><p class="page-lead">${esc(p.summary)}</p></div>${buildFilterHub("faq", `Browse ${allFaqRoutes.length} painting questions`, "Search by keyword or pick a surface category to jump straight to a detailed answer.", "topic", "topics", searchControl)}</div>${closing(cta)}`;
  }

  // 13. Service Detail (/services/*) — bespoke worked cabinet structure + Residential/Commercial/HOA tone
  if (group === "services") {
    const related = renderRelatedBlock(
      path,
      group,
      service,
      "Related painting services & guides",
      used,
      true,
    );
    const tone = serviceAudienceNote(service);
    const isCabinet = path === "/services/cabinet-refinishing/";

    if (isCabinet) {
      used.add("island");
      const cabinetStory = `<section class="field cabinet-story">
        <h2>Keep the layout. Change the finish.</h2>
        <p>Refinishing keeps structurally sound cabinet boxes, countertops, and plumbing intact while upgrading the visible surfaces. Doors and drawer fronts are numbered, degreased, sanded, primed, and fine-finish sprayed while frames are masked and coated cleanly on site.</p>
        <div class="cabinet-trio">
          <div class="story-crop">${picture("navy", { maxWidth: 768, sizes: "(max-width: 799px) 92vw, 30vw" })}<p>Crisp cut lines around shaker edges, drawers, and contrasting uppers.</p></div>
          <div class="story-crop">${picture("whitework", { maxWidth: 768, sizes: "(max-width: 799px) 92vw, 30vw" })}<p>Degreased, pore-sealed panels leveled smoothly without brush marks.</p></div>
          <div class="story-crop">${picture("island", { maxWidth: 768, sizes: "(max-width: 799px) 92vw, 30vw" })}<p>Durable satin and semi-gloss 2K coatings built for kitchen steam and daily touch.</p></div>
        </div>
        <div class="section-foot"><a class="cta" href="/tools/cabinet-painting-cost-calculator/">Estimate by door &amp; drawer count ${icon("arrow")}</a><a class="overview" href="/free-estimate/?service=cabinet-refinishing">Carry Cabinets into the estimate form ${icon("arrow")}</a></div>
      </section>`;
      const sectionBlocks = extra.sections
        .map(
          (s, idx) =>
            `<div id="sec-${idx + 1}" class="sec-block"><h3>${esc(s.title)}</h3>${renderParagraphs(s.text)}</div>`,
        )
        .join("");
      return `<article class="wrap article page-service page-cabinets">${trail}
        <div class="lead"><div><h1>${esc(h1)}</h1><p>${esc(p.summary)}</p><div class="actions">${cta}${phone}</div></div><figure>${shot(extra.photos[0], true)}</figure></div>
        ${cabinetStory}
        <div id="overview" class="reading"><div><h2>${esc(p.heading)}</h2>${renderParagraphs(p.body)}${src}</div><aside class="${tone.cls}"><h2>${esc(tone.title)}</h2><p>${esc(tone.copy)}</p><a href="/tools/cabinet-painting-cost-calculator/">Count doors &amp; drawers ${icon("arrow")}</a></aside></div>
        <section class="field"><h2 id="details">${esc(extra.heading)}</h2><div class="longform-grid">${sectionBlocks}</div><div class="example-band">${renderExample(path, "A practical North County example")}</div></section>
        ${processTimeline(path)}
        ${renderSpecTable(path, group, { collapsible: true, summary: "Primer, sheen & substrate specifications" })}
        ${faqBlock(path, "Frequently asked questions")}
        ${related}
      </article>${closing(cta)}`;
    }

    const toolHref = extra.cost?.direct
      ? "/free-estimate/" + qs
      : "/tools/painting-cost-calculator/" +
        (service ? "?service=" + esc(service) : "");
    const toolLabel = extra.cost?.direct
      ? "Request a written estimate"
      : "Explore painting scope";
    const headSections = extra.sections
      .slice(0, 3)
      .map(
        (s, idx) =>
          `<div id="sec-${idx + 1}" class="sec-block"><h3>${esc(s.title)}</h3>${renderParagraphs(s.text)}</div>`,
      )
      .join("");
    const deepSections = extra.sections
      .slice(3)
      .map(
        (s, idx) =>
          `<div id="sec-${idx + 4}" class="sec-block"><h3>${esc(s.title)}</h3>${renderParagraphs(s.text)}</div>`,
      )
      .join("");

    return `<article class="wrap article page-service ${tone.cls}">${trail}
      <div class="lead"><div><h1>${esc(h1)}</h1><p>${esc(p.summary)}</p><div class="actions">${cta}${phone}</div></div><figure>${shot(extra.photos[0], true)}</figure></div>
      <div id="overview" class="reading"><div><h2>${esc(p.heading)}</h2>${renderParagraphs(p.body)}${src}</div><aside class="${tone.cls}"><h2>${esc(extra.cost?.heading || tone.title)}</h2><p>${esc(extra.cost?.text || tone.copy)}</p><a href="${toolHref}">${esc(toolLabel)} ${icon("arrow")}</a></aside></div>
      <section class="field"><h2 id="details">${esc(extra.heading)}</h2><div class="duet reverse"><div class="steps-copy">${headSections}</div><div class="paired">${shot(extra.photos[1])}${shot(extra.photos[2])}</div></div>${deepSections ? `<div class="longform-grid">${deepSections}</div>` : ""}<div class="example-band">${renderExample(path, "A practical North County example")}</div></section>
      ${processTimeline(path)}
      ${renderSpecTable(path, group)}
      ${faqBlock(path, "Frequently asked questions")}
      ${related}
    </article>${closing(cta)}`;
  }

  // 14. Service Area Detail (/service-areas/*)
  if (group === "service-areas") {
    const cityLabel = cityNameForSlug(slug);
    const related = renderRelatedBlock(
      path,
      group,
      "",
      `Services and nearby communities around ${cityLabel}`,
      used,
      true,
    );
    const headSections = extra.sections
      .slice(0, 3)
      .map(
        (s, idx) =>
          `<div id="sec-${idx + 1}" class="sec-block"><h3>${esc(s.title)}</h3>${renderParagraphs(s.text)}</div>`,
      )
      .join("");
    const deepSections = extra.sections
      .slice(3)
      .map(
        (s, idx) =>
          `<div id="sec-${idx + 4}" class="sec-block"><h3>${esc(s.title)}</h3>${renderParagraphs(s.text)}</div>`,
      )
      .join("");
    return `<article class="wrap article page-area">${trail}
      <div class="lead"><div><h1>${esc(h1)}</h1><p>${esc(p.summary)}</p><div class="actions">${cta}${phone}</div></div><figure>${shot(extra.photos[0], true)}</figure></div>
      ${renderSpecTable(path, group)}
      <div id="overview" class="reading"><div><h2>${esc(p.heading)}</h2>${renderParagraphs(p.body)}${src}</div><aside><h2>Confirm your ${esc(cityLabel)} ZIP</h2><p>Share your street ZIP or neighborhood name so we can confirm coverage and discuss your surfaces.</p><a href="/tools/service-area-checker/">Check a ZIP code ${icon("arrow")}</a></aside></div>
      <section class="field town"><h2 id="details">${esc(extra.heading)}</h2><div class="duet"><div class="steps-copy">${headSections}</div><div class="paired">${shot(extra.photos[1])}${shot(extra.photos[2])}</div></div>${deepSections ? `<div class="longform-grid">${deepSections}</div>` : ""}<div class="example-band">${renderExample(path, "An example in " + cityLabel)}</div></section>
      ${faqBlock(path, `Frequently asked questions about painting in ${cityLabel}, CA`)}
      ${related}
    </article>${closing(cta)}`;
  }

  // 15. Painting Ideas Detail (/projects/*) — honest visual finish guides
  if (group === "projects") {
    const related = renderRelatedBlock(
      path,
      group,
      "",
      "Related finish guides & services",
      used,
      true,
    );
    const text = extra.sections.map(
      (s, idx) =>
        `<div id="sec-${idx + 1}" class="sec-block"><h3>${esc(s.title)}</h3>${renderParagraphs(s.text)}</div>`,
    );
    const first = text[0] || "";
    const second = text[1] || "";
    const last = text.length >= 3 ? text[text.length - 1] : "";
    const middle = text.length > 3 ? text.slice(2, -1).join("") : "";
    return `<article class="wrap article page-ideas">${trail}
      <div class="lead"><div><h1>${esc(h1)}</h1><p>${esc(p.summary)}</p><div class="actions">${cta}<a class="overview" href="/contact/">Request real project references ${icon("arrow")}</a></div></div><figure>${shot(extra.photos[0], true)}</figure></div>
      <div id="overview" class="reading"><div><h2>${esc(p.heading)}</h2>${renderParagraphs(p.body)}${src}</div><aside><h2>Looking for documented job references?</h2><p>Tell us your property type and surface scope on our contact page and we’ll share relevant local references.</p><a href="/contact/">Ask for references ${icon("arrow")}</a></aside></div>
      <section class="field chapter study"><h2 id="details">${esc(extra.heading)}</h2><div class="duet">${first}${shot(extra.photos[1])}</div>${second ? `<div class="duet reverse">${second}${shot(extra.photos[2])}</div>` : ""}${middle ? `<div class="longform-grid">${middle}</div>` : ""}<div class="duet final-pair">${last}${renderExample(path, "What to inspect up close")}</div></section>
      ${renderSpecTable(path, group)}
      ${faqBlock(path, "Frequently asked questions")}
      ${related}
    </article>${closing(cta)}`;
  }

  // 16. Painting Guides (/resources/*) — author/date stamp + plain .answer-lead + 1 hero + scannable chapters
  if (group === "resources") {
    const related = renderRelatedBlock(
      path,
      group,
      "",
      "Related guides & calculators",
      used,
      true,
    );
    const firstValidNext =
      extra.next.find((x) => routeMap.has(x)) || "/free-estimate/";
    const metaStamp = `<p class="meta-stamp">Planning guide · Reviewed by West Pacific Painting Inc. (CSLB #1134028) · <time datetime="${contentDate}">Updated ${esc(contentMonthLabel)}</time></p>`;
    const text = extra.sections.map(
      (s, idx) =>
        `<div id="sec-${idx + 1}" class="sec-block"><h3>${esc(s.title)}</h3>${renderParagraphs(s.text)}</div>`,
    );
    const first = text[0] || "";
    const second = text[1] || "";
    const last = text.length >= 3 ? text[text.length - 1] : "";
    const middle = text.length > 3 ? text.slice(2, -1).join("") : "";
    return `<article class="wrap article page-guide">${trail}
      <div class="guide-head">
        <div class="guide-head-copy">${metaStamp}<h1>${esc(h1)}</h1>${tldrBox(path)}<div class="actions">${cta}<a class="overview" href="${firstValidNext}">${esc(label(firstValidNext))} ${icon("arrow")}</a></div></div>
        <figure>${shot(extra.photos[0], true)}</figure>
      </div>
      <div id="overview" class="reading"><div><h2>${esc(p.heading)}</h2>${renderParagraphs(p.body)}${src}</div><aside><h2>Put this guide to work</h2><p>Use the matching calculator or share your project surfaces for a written scope.</p><a href="${firstValidNext}">${esc(label(firstValidNext))} ${icon("arrow")}</a></aside></div>
      <section class="field chapter"><h2 id="details">${esc(extra.heading)}</h2><div class="duet">${first}${shot(extra.photos[1])}</div>${second ? `<div class="duet reverse">${second}${shot(extra.photos[2])}</div>` : ""}${middle ? `<div class="longform-grid">${middle}</div>` : ""}<div class="duet final-pair">${last}${renderExample(path, "Worked planning example")}</div></section>
      ${processTimeline(path)}
      ${renderSpecTable(path, group)}
      ${faqBlock(path, "Frequently asked questions")}
      ${related}
    </article>${closing(cta)}`;
  }

  // 17. FAQ Detail (/faq/*) — direct answer-first, photo ONLY for physical defect/surface topics
  const showPhoto = isVisualFaq(r);
  const related = renderRelatedBlock(
    path,
    group,
    "",
    "Related questions & tools",
    used,
    showPhoto,
  );
  const firstValidNext =
    extra.next.find((x) => routeMap.has(x)) || "/free-estimate/";
  const metaStamp = `<p class="meta-stamp">${esc(r.category || "Painting Q&A")} · West Pacific Painting Inc. (CSLB #1134028) · <time datetime="${contentDate}">Updated ${esc(contentMonthLabel)}</time></p>`;
  const sectionBlocks = extra.sections
    .map(
      (s, idx) =>
        `<div id="sec-${idx + 1}" class="sec-block"><h3>${esc(s.title)}</h3>${renderParagraphs(s.text)}</div>`,
    )
    .join("");

  return `<article class="wrap article page-faq${showPhoto ? "" : " page-faq-text"}">${trail}
    <div class="faq-detail-head${showPhoto ? " has-photo" : ""}">
      <div class="faq-detail-copy">${metaStamp}<h1>${esc(h1)}</h1>${tldrBox(path)}<div class="actions">${cta}<a class="overview" href="${firstValidNext}">${esc(label(firstValidNext))} ${icon("arrow")}</a></div></div>
      ${showPhoto ? `<figure>${shot(extra.photos[0], true)}</figure>` : ""}
    </div>
    <div id="overview" class="reading"><div><h2>${esc(p.heading)}</h2>${renderParagraphs(p.body)}${src}</div><aside>${renderExample(path, "Practical example")}<a href="${firstValidNext}">${esc(label(firstValidNext))} ${icon("arrow")}</a></aside></div>
    <section class="field"><h2 id="details">${esc(extra.heading)}</h2>${
      showPhoto
        ? `<div class="duet"><div class="steps-copy">${extra.sections
            .slice(0, 2)
            .map(
              (s, idx) =>
                `<div id="sec-${idx + 1}" class="sec-block"><h3>${esc(s.title)}</h3>${renderParagraphs(s.text)}</div>`,
            )
            .join("")}</div>${shot(extra.photos[1])}</div>${
            extra.sections.length > 2
              ? `<div class="longform-grid">${extra.sections
                  .slice(2)
                  .map(
                    (s, idx) =>
                      `<div id="sec-${idx + 3}" class="sec-block"><h3>${esc(s.title)}</h3>${renderParagraphs(s.text)}</div>`,
                  )
                  .join("")}</div>`
              : ""
          }`
        : `<div class="longform-grid">${sectionBlocks}</div>`
    }</section>
    ${renderSpecTable(path, group)}
    ${faqBlock(path, "More questions on this topic")}
    ${related}
  </article>${closing(cta)}`;
}

export function planningLinks() {
  return "";
}
