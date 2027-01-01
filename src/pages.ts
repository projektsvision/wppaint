import { readFileSync } from "node:fs";
import { z } from "zod";
import { icon, phone, start } from "./layout.js";
import { quick } from "./forms.js";
import { toolPage, gallery } from "./tool-page.js";
export const entry = z.object({
  path: z.string().regex(/^\/(?:[a-z0-9-]+\/)*$/),
  status: z.literal("draft"),
  h1: z.string().min(4),
  group: z.string(),
  primary: z.string().min(4),
  secondary: z.string().min(3),
});
export const routes = entry
  .array()
  .length(64)
  .parse(JSON.parse(readFileSync("content/routes.json", "utf8")));
const pages = z
  .record(
    z.string(),
    z.object({
      photo: z.string().regex(/^[a-z]+$/),
      summary: z.string().min(40),
      heading: z.string(),
      body: z.string().min(60),
      related: z.array(z.string()).min(2),
      source: z.url().optional(),
    }),
  )
  .parse(JSON.parse(readFileSync("content/pages.json", "utf8")));
const alt: Record<string, string> = {
  home: "White stucco and turquoise trim",
  coast: "Palms and a sunlit facade",
  office: "Office with teal walls and glass partitions",
  community: "Stepped apartment balconies",
};
for (const item of JSON.parse(readFileSync("content/photos.json", "utf8")))
  alt[item.id] = item.desc;
const titleCase = (s: string) =>
  s
    .replace(/-/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/Hoa/g, "HOA");
function label(path: string) {
  if (path === "/services/") return "Services";
  if (path === "/service-areas/") return "Service areas";
  if (path === "/contact/") return "Contact";
  if (path === "/free-estimate/") return "Free estimate";
  if (path === "/projects/") return "Projects";
  const r = routes.find((r) => r.path === path);
  if (!r) throw Error("Unknown destination " + path);
  if (r.group === "service-areas") return r.h1.slice(12).split(",")[0];
  if (["services", "projects"].includes(r.group))
    return titleCase(path.split("/")[2]);
  return r.h1;
}
function links(paths: string[]) {
  return (
    '<div class="linklist">' +
    paths
      .map((path) => `<a href="${path}">${label(path)}${icon("arrow")}</a>`)
      .join("") +
    "</div>"
  );
}
const categories: Record<string, string> = {
  services: "Painting services",
  "service-areas": "Service areas",
  projects: "Projects",
};
const groups = (name: string) =>
  routes.filter((r) => r.group === name).map((r) => r.path);
export const tools = groups("tools");
export const guides = groups("resources");
const esc = (v: string) =>
  v.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const origin = "https://wppaint.com";
export function meta(r: (typeof routes)[number]) {
  const { path, group, h1 } = r;
  const page = pages[path];
  const url = origin + path;
  const parent = categories[group];
  const image =
    origin +
    "/assets/" +
    page.photo +
    (page.photo === "home" ||
    page.photo === "coast" ||
    page.photo === "office" ||
    page.photo === "community"
      ? "-760"
      : "") +
    ".webp";
  const crumbs = [
    ["Home", "/"],
    ...(parent ? [[parent, "/" + group + "/"]] : []),
    [h1, path],
  ];
  const records: object[] =
    path === "/"
      ? [
          {
            "@type": "HousePainter",
            name: "West Pacific Painting Inc.",
            url,
            telephone: "+17604213216",
            email: "info@wppaint.com",
            image,
          },
        ]
      : [
          {
            "@type": "BreadcrumbList",
            itemListElement: crumbs.map(([name, p], i) => ({
              "@type": "ListItem",
              position: i + 1,
              name,
              item: origin + p,
            })),
          },
        ];
  if (group === "services")
    records.push({
      "@type": "Service",
      serviceType: label(path),
      description: page.summary,
      url,
      provider: { "@type": "Organization", name: "West Pacific Painting Inc." },
    });
  if (group === "resources")
    records.push({
      "@type": "Article",
      headline: h1,
      description: page.summary,
      image,
      url,
    });
  const title =
    path === "/"
      ? "North County San Diego Painters in Vista"
      : group === "services"
        ? label(path) + " in North County San Diego"
        : path === "/tools/paint-quantity-calculator/"
          ? "Paint quantity calculator for walls and ceilings"
          : path === "/tools/service-area-checker/"
            ? "North County painting service area checker"
            : h1;
  const head = `<link rel="canonical" href="${url}"><meta name="description" content="${esc(page.summary)}">
 <meta property="og:title" content="${esc(title)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${image}"><meta property="og:description" content="${esc(page.summary)}"><meta property="og:type" content="${group === "resources" ? "article" : "website"}">
 <script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": records }).replaceAll("<", "\\u003c")}</script>`;
  return { title: esc(title), head };
}
export function content(r: (typeof routes)[number]) {
  const { path, group, h1 } = r;
  const p = pages[path];
  if (!alt[p.photo]) throw Error(path);
  const parent = categories[group];
  const slug = path.split("/")[2];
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
  const cta = start().replace(
    "/free-estimate/",
    "/free-estimate/" + (query.size ? "?" + query : ""),
  );
  const img =
    p.photo +
    (["home", "coast", "office", "community"].includes(p.photo) ? "-760" : "");
  const src = p.source
    ? `<p class="source"><a href="${esc(p.source)}">${group === "service-areas" ? "Local reference" : "Further reading"} · ${new URL(p.source).hostname.replace("www.", "")}</a></p>`
    : "";
  const area = group === "service-areas";
  const preview = group === "projects";
  const action =
    preview || path === "/projects/"
      ? '<a class="cta" href="mailto:info@wppaint.com?subject=Project%20examples">Ask for project photos</a>'
      : cta;
  const titles = preview
    ? "About this project type"
    : area
      ? "Check the property address"
      : "Discuss the details";
  const text = preview
    ? "These photos illustrate a project category. Contact us to ask about completed work and availability of comparable photos."
    : area
      ? "Send the site ZIP and city for a coverage check. An inquiry does not guarantee availability."
      : "Tell us which surfaces need attention and when the space needs to be available again.";
  const special: Record<string, string> = {
    "/services/": "<h2>Explore services</h2>" + links(groups("services")),
    "/service-areas/":
      "<h2>Find your community</h2>" + links(groups("service-areas")),
    "/projects/": gallery(links(groups("projects"))),
    "/contact/": `<h2>Contact details</h2><div class="links">${phone}<a href="sms:+17604213216">Text the team</a><a href="mailto:info@wppaint.com">info@wppaint.com</a></div><p>Monday–Friday, 8 am–6 pm<br>Saturday, 9 am–5 pm · Pacific time</p>`,
    "/faq/":
      "<h2>Do I need to choose a color first?</h2><p>No. Start with your surfaces and note any existing colors you need to match. Confirm samples in the room before deciding.</p><h2>Does a request reserve a visit?</h2><p>A visit is arranged separately. Let us know which days work best and how to reach you.</p>",
    "/about/":
      '<a href="https://www.cslb.ca.gov/OnlineServices/CheckLicenseII/LicenseDetail.aspx?LicNum=1134028">Look up CSLB #1134028</a>',
  };
  const trail = `<div class="crumb"><a href="/">Home</a> / ${parent ? `<a href="/${group}/">${parent}</a> / ` : ""}${label(path)}</div>`;
  if (group === "tools")
    return `<div class="wrap toolbox">${trail}<h1>${h1}</h1><p>${p.summary}</p>${toolPage(slug)}<section class="related"><h2>${p.heading}</h2><p>${p.body}</p>${src}${links(p.related)}</section></div>`;
  return `<article class="wrap article">${trail}
 <div class="lead"><div><h1>${h1}</h1><p>${p.summary}</p>${group === "legal" ? phone : action}</div>
 <figure><img width="660" height="475" src="/assets/${img}.webp" alt="${esc(alt[p.photo])}"><figcaption>Illustrative photograph</figcaption></figure></div>
 <div class="reading"><div>${group === "resources" ? '<p class="source">Planning guide · December 31, 2026</p>' : ""}<h2>${p.heading}</h2><p>${p.body}</p>${src}${special[path] || ""}
 ${group === "services" ? '<h2>What goes into a quote?</h2><p>Ask for a written list of preparation, surfaces, product and finish, number of coats, access arrangements and exclusions. Confirm any repairs and the cost of changes before work begins.</p><a href="/tools/painting-cost-calculator/?service=' + service + '">Plan the cost of this work</a>' : ""}
 ${path === "/contact/" ? quick : ""}</div><aside><h2>${titles}</h2><p>${text}</p>${phone}</aside></div>
 <section class="related"><h2>Related pages</h2>${links(p.related)}</section></article>`;
}
export function planningLinks() {
  return `<section class="wrap related"><h2>Painting tools</h2>${links(tools)}</section><section class="wrap related"><h2>Painting guides</h2>${links(guides)}</section>`;
}
