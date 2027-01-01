import {
  book,
  feature,
  closing,
  file,
  shot,
  seoMeta,
  coverageData,
  pageFaqs,
  cityNameForSlug,
  tldrBox,
  photoIdSchema,
  renderParagraphs,
} from "./editorial.js";
import { readFileSync, statSync } from "node:fs";
import { z } from "zod";
import { esc, icon, phone, start, fullTitle, homeFaqs } from "./layout.js";
import { quick } from "./forms.js";
import { toolPage, gallery } from "./tool-page.js";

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
  if (path === "/projects/") return "Projects";
  if (path === "/resources/") return "Painting guides";
  if (path === "/tools/") return "Planning tools";
  if (path === "/sitemap/") return "HTML sitemap";
  if (path === "/faq/") return "FAQs";
  const r = routeMap.get(path);
  if (!r) throw Error("Unknown destination " + path);
  if (r.group === "service-areas")
    return cityNameForSlug(path.split("/")[2] || "");
  if (["services", "projects"].includes(r.group)) {
    const seg = path.split("/")[2] || "";
    return titleCase(seg)
      .replace("Deck Fence", "Deck and Fence")
      .replace("Trim Door", "Trim and Door")
      .replace("Commercial HOA", "Commercial and HOA")
      .replace("Wood Restoration Staining", "Wood Restoration and Staining");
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
  projects: "Projects",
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
    url: origin + "/assets/home-1920.webp",
    width: 1920,
    height: 1280,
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
const contentDate = new Date(contentMtimeMs).toISOString().slice(0, 10);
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
  const heroFile =
    path === "/" ? "/assets/home-1920.webp" : file(book[path].photos[0]);
  const image = origin + heroFile;
  const imgW = path === "/" ? "1920" : "1280";
  const imgH = path === "/" ? "1280" : "960";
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
      primaryImageOfPage: {
        "@type": "ImageObject",
        url: image,
        width: Number(imgW),
        height: Number(imgH),
      },
      speakable: {
        "@type": "SpeakableSpecification",
        cssSelector: [".tldr", "h1"],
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
    const zips = coverageData.cities[city] || [];
    records.push({
      "@type": "Service",
      "@id": url + "#service",
      name: h1,
      serviceType: `Residential, Commercial & HOA Painting in ${city}, CA`,
      description,
      url,
      image,
      provider: { "@id": origin + "/#organization" },
      areaServed: [
        {
          "@type": "City",
          name: `${city}, CA`,
          containedInPlace: {
            "@type": "AdministrativeArea",
            name: "San Diego County, CA",
          },
          ...(page.source ? { sameAs: page.source } : {}),
        },
        ...zips.map((postalCode) => ({
          "@type": "DefinedRegion",
          addressRegion: "CA",
          addressCountry: "US",
          postalCode,
        })),
      ],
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

  const faqItems =
    path === "/" ? homeFaqs.map(({ q, a }) => ({ q, a })) : pageFaqs(path);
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

  const preloadHero =
    path === "/"
      ? '<link rel="preload" as="image" fetchpriority="high" href="/assets/home-760.webp" media="(max-width: 799px)"><link rel="preload" as="image" fetchpriority="high" imagesrcset="/assets/home-760.webp 760w, /assets/home-1920.webp 1920w" imagesizes="50vw" media="(min-width: 800px)">'
      : group !== "tools" && path !== "/free-estimate/"
        ? `<link rel="preload" as="image" fetchpriority="high" imagesrcset="${file(book[path].photos[0], 560)} 560w, ${file(book[path].photos[0])} 1280w" imagesizes="(max-width: 849px) 92vw, (max-width: 1390px) 45vw, 620px">`
        : "";

  const head = `<link rel="canonical" href="${url}"><meta name="description" content="${esc(description)}">
 <meta property="og:site_name" content="West Pacific Painting Inc."><meta property="og:locale" content="en_US">
 <meta property="og:title" content="${esc(full)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${image}"><meta property="og:image:width" content="${imgW}"><meta property="og:image:height" content="${imgH}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="${group === "resources" || group === "faq" ? "article" : "website"}">
 <meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(full)}"><meta name="twitter:description" content="${esc(description)}"><meta name="twitter:image" content="${image}">${preloadHero}
 <script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": records }).replaceAll("<", "\\u003c")}</script>`;
  return { title: rawTitle, head };
}

function buildFilterHub(
  groupName: string,
  title: string,
  lead: string,
  singular = "guide",
  plural = "guides",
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
    )}</div><p class="filter-status" role="status" data-filter-count>Showing ${items.length} ${esc(plural)}</p>`;
  const cards = `<div class="hub-grid">${items
    .map(
      (r) =>
        `<div class="hub-card" data-item-cat="${esc(r.category || "General")}"><span class="hub-tag">${esc(r.category || "General")}</span><h3><a href="${r.path}">${esc(r.h1)}</a></h3><p>${esc(pages[r.path].summary)}</p></div>`,
    )
    .join("")}</div>`;
  return `<section id="browse-${esc(groupName)}" tabindex="-1" class="indices"><h2>${esc(title)}</h2><p>${esc(lead)}</p>${pills}${cards}<p class="back-top"><a href="#browse-${esc(groupName)}">Back to category filters ${icon("arrow")}</a></p></section>`;
}

function buildToolsHub() {
  const allTools = routes.filter((r) => r.group === "tools");
  const cats = [
    ...new Set(allTools.map((r) => r.category || "Planning Tools")),
  ];
  return `<section id="all-tools" class="indices"><h2>All ${allTools.length} ungated painting calculators &amp; selectors</h2><p>Measure residential rooms, stucco exteriors, decks, cabinets, commercial/HOA multi-building scopes, paint sheen, primer chemistry, LRV heat load, and North County ZIP coverage without entering contact details first.</p>${cats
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
    ["Project scope studies", routes.filter((r) => r.group === "projects")],
    [
      "Painting guides & comparisons",
      routes.filter((r) => r.group === "resources"),
    ],
    ["Diagnostic painting Q&As", routes.filter((r) => r.group === "faq")],
  ];
  return `<section class="indices sitemap-hub">${sections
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

export function content(r: (typeof routes)[number]) {
  const { path, group, h1 } = r;
  const p = pages[path];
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
    ? `<p class="source"><a href="${esc(p.source)}">${group === "service-areas" ? "Local reference" : "Further reading"} · ${esc(new URL(p.source).hostname.replace("www.", ""))}</a></p>`
    : "";
  const area = group === "service-areas",
    project = group === "projects" || path === "/projects/",
    legal = group === "legal",
    directory = [
      "/services/",
      "/service-areas/",
      "/projects/",
      "/resources/",
      "/tools/",
      "/sitemap/",
      "/faq/",
    ].includes(path);
  const action = project
    ? '<a class="cta" href="mailto:info@wppaint.com?subject=Project%20examples">Ask for project photos</a>'
    : cta;
  const trail = `<nav class="crumb" aria-label="Breadcrumb"><a href="/">Home</a> <span aria-hidden="true">/</span> ${parent ? `<a href="/${group}/">${esc(parent)}</a> <span aria-hidden="true">/</span> ` : ""}<span>${esc(label(path))}</span></nav>`;

  const extra = book[path];
  const used = new Set(extra.photos);
  if (path === "/projects/")
    for (const x of groups("projects")) used.add(book[x].photos[0]);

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
  const thumbnail = (x: string) => {
    if (path === "/contact/" || path === "/sitemap/") return "";
    const id =
      book[x].photos.find((pid) => !used.has(pid)) ||
      fallbackThumbPool.find((pid) => !used.has(pid)) ||
      book[x].photos[0];
    used.add(id);
    return shot(id, false, true);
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

  // Keep core cluster links first alongside curated related links (up to 10 so spokes are never clipped)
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

  const related = `<section id="related" class="related"><h2>${legal ? "More information" : area ? "Services and planning for this property" : "Explore related topics"}</h2><div class="next-page">${extra.next
    .filter((x) => routeMap.has(x))
    .map(
      (x) =>
        `<div class="related-card"><h3><a href="${x}">${thumbnail(x)}<span class="card-title">${esc(label(x))} ${icon("arrow")}</span></a></h3><p>${esc(pages[x].summary)}</p></div>`,
    )
    .join("")}</div>${crossLinksHtml}</section>`;
  const ending = feature(path, group) + related;

  const hasSpec = Boolean(extra.specTable) || group === "service-areas";
  const specAnchor: [string, string] | null = !hasSpec
    ? null
    : group === "service-areas"
      ? ["#local-specs", "ZIPs & climate"]
      : group === "services"
        ? ["#scope-specs", "Specs & scope"]
        : group === "resources" || group === "faq"
          ? ["#comparison-matrix", "Spec matrix"]
          : ["#reference-chart", "Reference table"];

  const tocItems: [string, string][] = [
    ...(group === "tools"
      ? ([["#tool-app", "Interactive tool"]] as [string, string][])
      : path === "/tools/"
        ? ([["#all-tools", `All ${tools.length} tools`]] as [string, string][])
        : path === "/resources/"
          ? ([["#browse-resources", `Filter ${guides.length} guides`]] as [
              string,
              string,
            ][])
          : path === "/faq/"
            ? ([["#browse-faq", `Filter ${allFaqRoutes.length} Q&As`]] as [
                string,
                string,
              ][])
            : []),
    ["#overview", "Overview"],
    ["#details", "Technical guide"],
    ...(extra.process?.length
      ? ([["#process-steps", "Step-by-step"]] as [string, string][])
      : []),
    ...(specAnchor ? [specAnchor] : []),
    ["#faq", "FAQs"],
    ["#related", "Related"],
  ];

  const tocNav = `<nav class="toc" aria-label="On this page"><span>On this page:</span>${tocItems.map(([href, text]) => `<a href="${href}">${esc(text)}</a>`).join("")}</nav>`;

  if (group === "tools")
    return `<div class="wrap toolbox">${trail}<div class="tool-head"><div><h1>${esc(h1)}</h1><p class="toolbox-lead">${esc(p.summary)}</p></div>${action}</div>${tocNav}${tldrBox(path)}<div id="tool-app">${toolPage(slug)}</div><section id="overview" class="related"><h2>${esc(p.heading)}</h2>${renderParagraphs(p.body)}${src}</section>${ending}</div>${closing(action)}`;

  const specials: Record<string, string> = {
    "/services/": indexGroups(
      "Find your painting service",
      [
        [
          "Homes and interiors",
          "lounge",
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
          "Exteriors and wood",
          "patio",
          [
            "exterior-painting",
            "stucco-painting",
            "wood-staining",
            "deck-fence-staining",
          ],
        ],
        [
          "Businesses and communities",
          "commons",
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
    ),
    "/service-areas/": indexGroups(
      "Find your community",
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
    ),
    "/resources/": buildFilterHub(
      "resources",
      `Browse all ${guides.length} painting guides & comparisons`,
      "Filter by cost & bid comparison, Southern California paint colors, brand chemistry, or HOA and compliance guides.",
      "guide",
      "guides",
    ),
    "/tools/": buildToolsHub(),
    "/sitemap/": buildHtmlSitemap(),
    "/projects/": gallery(visualLinks(groups("projects"))),
    "/contact/": `<h2>Contact details</h2><div class="links">${phone}<a href="sms:+17604213216">Text (760) 421-3216</a><a href="mailto:info@wppaint.com">info@wppaint.com</a></div><p>Monday–Friday, 8 am–6 pm<br>Saturday, 9 am–5 pm · Pacific time</p>${quick}`,
    "/faq/":
      "<h2>Do I need to choose a color first?</h2><p>No. Start with the surfaces and note any existing colors you want to match. Confirm physical samples in the room before deciding.</p><h2>Does a request reserve a visit?</h2><p>A visit is arranged separately. Let us know which days work best and how to reach you.</p>" +
      buildFilterHub(
        "faq",
        `Diagnostic painting Q&A library (${groups("faq").length} topics)`,
        "Filter technical questions across stucco cracks, coastal salt air, drywall texture, cabinets, decks, California HOA rules, commercial OSHA specs, and quotes.",
        "topic",
        "topics",
      ),
    "/about/":
      '<p><a href="https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1134028">Verify California CSLB License #1134028 (C-33)</a></p>',
  };

  const firstValidNext =
    extra.next.find((x) => routeMap.has(x)) || "/free-estimate/";
  const side = project
    ? [
        "Project photography",
        "These images illustrate materials and design choices. Request a documented West Pacific example for your property type.",
        "/projects/",
        "Explore all project types",
      ]
    : area
      ? [
          "Confirm your location",
          "Share the property’s ZIP and any neighborhood or building name to verify coverage before arranging a walkthrough.",
          "/tools/service-area-checker/",
          "Check the project ZIP",
        ]
      : extra.cost
        ? [
            extra.cost.heading,
            extra.cost.text,
            extra.cost.direct
              ? "/free-estimate/" + qs
              : "/tools/painting-cost-calculator/" +
                (service ? "?service=" + esc(service) : ""),
            extra.cost.direct
              ? "Request a written estimate"
              : "Explore painting costs",
          ]
        : legal
          ? [
              "Questions about this page",
              "Reach West Pacific Painting Inc. in Vista, California.",
              "/contact/",
              "Contact us",
            ]
          : group === "resources" || group === "faq"
            ? [
                "Plan your project",
                "Pair this technical guide with our matching interactive calculator or written scope walkthrough.",
                firstValidNext,
                label(firstValidNext),
              ]
            : [
                "Talk to West Pacific",
                "Call Vista HQ with your city and the room, building, or surface you have in mind.",
                "/free-estimate/",
                "Request an estimate",
              ];

  const metaStamp =
    group === "resources" || group === "faq"
      ? `<p class="meta-stamp">${group === "faq" ? "Diagnostic Q&A" : "Planning guide"} · Reviewed by West Pacific Painting Inc. (CSLB #1134028) · <time datetime="${contentDate}">Updated ${esc(contentMonthLabel)}</time></p>`
      : "";

  const bodyParagraphs = renderParagraphs(p.body);

  return `<article class="wrap article">${trail}
 <div class="lead"><div><h1>${esc(h1)}</h1><p>${esc(p.summary)}</p>${legal ? phone : action}</div>
 <figure>${shot(extra.photos[0], true)}<figcaption>Illustrative photograph${project ? " · Design reference only" : ""}</figcaption></figure></div>
 ${tocNav}
 ${tldrBox(path)}
 <div id="overview" class="reading${directory ? " single" : ""}"><div>${metaStamp}<h2>${esc(p.heading)}</h2>${bodyParagraphs}${src}${specials[path] || ""}</div>
 ${directory ? "" : `<aside><h2>${esc(side[0])}</h2><p>${esc(side[1])}</p><a href="${side[2]}">${esc(side[3])} ${icon("arrow")}</a>${!service && !area && group !== "resources" && group !== "faq" ? phone : ""}</aside>`}</div>
 ${ending}</article>${legal ? "" : closing(project ? cta : action)}`;
}

function indexGroups(
  title: string,
  lists: [string, string, string[]][],
  group: string,
) {
  return `<section class="indices"><h2>${esc(title)}</h2><div class="three">${lists.map(([heading, img, slugs]) => `<div class="group-col">${shot(img, false, true)}<h3>${esc(heading)}</h3>${links(slugs.map((s) => "/" + group + "/" + s + "/").filter((p) => routeMap.has(p)))}</div>`).join("")}</div></section>`;
}

function visualLinks(paths: string[]) {
  return `<div class="visual-links">${paths.map((x) => `<a class="visual-card" href="${x}">${shot(book[x].photos[0], false, true)}<span class="card-title">${esc(label(x))} ${icon("arrow")}</span></a>`).join("")}</div>`;
}

export function planningLinks() {
  const featured = [
    "/resources/house-painting-cost-san-diego/",
    "/resources/cabinet-refinishing-vs-replacement/",
    "/resources/hoa-painting-planning-guide/",
  ].filter((p) => routeMap.has(p));
  const rest = guides.filter((g) => !featured.includes(g)).slice(0, 8);
  const topTools = tools.slice(0, 6);
  return `<section id="home-tools" class="home-tools"><div class="wrap duet"><div class="related"><h2>Plan a residential, commercial, or HOA project</h2><p>Measure rooms, stucco elevations, decks, or multi-building HOA phases, compare sheen and LRV heat load, or verify your North County ZIP code — ungated before you send any contact details.</p>${links(topTools)}<a class="overview" href="/tools/">Explore all ${tools.length} interactive tools ${icon("arrow")}</a></div>${shot("plans")}</div></section>
<section class="wrap indices"><div class="section-head"><h2>Painting guides &amp; checklists</h2><p>Compare written quotes line by line, evaluate cabinet refinishing vs. replacement, choose coastal-ready stucco colors, and prepare your home, business, or HOA for Day 1.</p></div>
${visualLinks(featured)}${links(rest)}<div class="section-foot"><a class="overview" href="/resources/">Browse all ${guides.length} painting guides ${icon("arrow")}</a><a class="overview" href="/faq/">Explore all ${groups("faq").length}+ diagnostic Q&amp;As ${icon("arrow")}</a><a class="overview" href="/sitemap/">Browse full site directory ${icon("arrow")}</a></div></section>
${closing(start())}`;
}
