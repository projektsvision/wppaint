import { book, coverageData } from "./editorial.js";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  cpSync,
  rmSync,
  renameSync,
  existsSync,
} from "node:fs";
import { routes, meta, content, contentDate } from "./pages.js";
import assert from "node:assert/strict";
import { layout, homepage, iconSprite, isPublic, phone } from "./layout.js";
import { estimate } from "./forms.js";
import { zipCheckerWidget } from "./tool-page.js";

import sharp from "sharp";

if (isPublic && process.env.WP_ALLOW_UNAPPROVED_PREVIEW !== "1") {
  const gates = JSON.parse(readFileSync("content/release-gates.json", "utf8"));
  const unapproved = (gates.gates || []).filter(
    (g: { approved?: boolean }) => !g.approved,
  );
  if (!gates.ownerSignoffComplete || unapproved.length) {
    throw Error(
      `Refusing public build before Phase 0 owner sign-off (${unapproved.length} pending gates in content/release-gates.json).`,
    );
  }
}

for (const key of ["path", "primary", "secondary", "h1"] as const)
  assert.equal(
    new Set(routes.map((r) => r[key])).size,
    routes.length,
    `Duplicate route ${key}`,
  );

// shortcut: regex CSS minifier assumes no quoted content: strings or data URIs in src/*.css; switch to lightningcss if added later
function minifyCss(raw: string) {
  return raw
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\s*\n\s*/g, " ")
    .replace(/\s{2,}/g, " ")
    .replace(/\s*([{};,])\s*/g, "$1")
    .replace(/:\s+/g, ":")
    .replace(/;}/g, "}")
    .trim();
}

// Keep brand assets + home-760.webp (needed by studio.ts Exterior canvas mask & gallery noscript)
const coreProtoFiles = new Set([
  "brand.svg",
  "symbol.svg",
  "manrope.woff2",
  "home-760.webp",
]);

const root = "dist/site";
const stage = `dist/.site-stage-${process.pid}`;
const backup = `dist/.site-prev-${process.pid}`;
rmSync(stage, { recursive: true, force: true });
rmSync(backup, { recursive: true, force: true });
mkdirSync(stage + "/assets/derived", { recursive: true });

cpSync("prototype/assets", stage + "/assets", {
  recursive: true,
  filter: (src) => {
    const base = src.replace(/\\/g, "/").split("/").pop() || "";
    return src.endsWith("assets") || coreProtoFiles.has(base);
  },
});

cpSync("assets/derived", stage + "/assets/derived", { recursive: true });

// Keep room.webp & kitchen.webp for studio.ts Interior/Cabinets canvas masks
for (const canvasAsset of ["room.webp", "kitchen.webp"]) {
  cpSync("assets/" + canvasAsset, stage + "/assets/" + canvasAsset);
}

writeFileSync(stage + "/assets/icons.svg", iconSprite);
await sharp(readFileSync("prototype/assets/brand.svg"))
  .resize(480, 107)
  .png()
  .toFile(stage + "/assets/logo.png");

const css = minifyCss(
  ["style", "content", "forms", "tools", "editorial"]
    .map((f) => readFileSync("src/" + f + ".css", "utf8"))
    .join("\n"),
);
writeFileSync(stage + "/style.css", css);

for (const f of [
  "math",
  "studio",
  "tools",
  "events",
  "form",
  "ui",
  "metrics-adapter",
])
  cpSync("dist/" + f + ".js", stage + "/" + f + ".js");

const estimateLinks = `<nav class="wrap estimate-links" aria-label="Helpful planning references"><a href="/our-process/">How our painting process works</a><a href="/tools/service-area-checker/">Check North County ZIP coverage</a><a href="/tools/painting-cost-calculator/">Painting scope calculator</a><a href="/contact/">Direct contact &amp; callback</a><a href="/privacy-policy/">Privacy policy</a></nav>`;

for (const route of routes) {
  const { path, h1 } = route;
  const form = path === "/free-estimate/";
  const noindexLegal =
    isPublic && route.group === "legal" ? "noindex,follow" : undefined;
  const body = form
    ? `<div class="page-utility page-estimate">${estimate}${estimateLinks}</div>`
    : path === "/"
      ? homepage(h1, zipCheckerWidget("Check your North County ZIP"))
      : content(route);
  const { title, head } = meta(route);
  mkdirSync(stage + path, { recursive: true });
  writeFileSync(
    stage + path + "index.html",
    layout(title, body, form, head, path, noindexLegal),
  );
}

writeFileSync(
  stage + "/404.html",
  layout(
    "Page not found",
    `<div class="wrap prose page-utility"><h1>Page not found</h1><p>Check the web address or choose a section below to continue.</p><div class="actions"><a class="cta" href="/">Return home</a>${phone}</div><div class="section-foot"><a class="overview" href="/services/">Painting services</a><a class="overview" href="/tools/">Planning tools</a><a class="overview" href="/contact/">Contact us</a><a class="overview" href="/sitemap/">Site directory</a></div></div>`,
    false,
    "",
    "",
    "noindex,nofollow",
  ),
);

if (isPublic) {
  const indexable = routes.filter((r) => r.group !== "legal");
  const makeUrlset = (list: typeof routes) =>
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${list
      .map(
        (r) =>
          `<url><loc>https://wppaint.com${r.path}</loc><lastmod>${contentDate}</lastmod></url>`,
      )
      .join("")}</urlset>`;

  writeFileSync(stage + "/sitemap.xml", makeUrlset(indexable));

  const buckets: [string, (r: (typeof routes)[number]) => boolean][] = [
    ["sitemap-core.xml", (r) => r.group === "core" || r.group === "projects"],
    ["sitemap-services.xml", (r) => r.group === "services"],
    ["sitemap-areas.xml", (r) => r.group === "service-areas"],
    ["sitemap-resources.xml", (r) => r.group === "resources"],
    ["sitemap-tools.xml", (r) => r.group === "tools"],
    ["sitemap-faq.xml", (r) => r.group === "faq"],
  ];
  const indexEntries: string[] = [];
  const bucketPaths: string[] = [];
  for (const [name, pred] of buckets) {
    const subset = indexable.filter(pred);
    if (!subset.length) continue;
    bucketPaths.push(...subset.map((r) => r.path));
    writeFileSync(stage + "/" + name, makeUrlset(subset));
    indexEntries.push(
      `<sitemap><loc>https://wppaint.com/${name}</loc><lastmod>${contentDate}</lastmod></sitemap>`,
    );
  }
  assert.equal(
    bucketPaths.length,
    indexable.length,
    "Bucket sitemap count mismatch",
  );
  assert.equal(
    new Set(bucketPaths).size,
    indexable.length,
    "Duplicate URL across bucket sitemaps",
  );
  writeFileSync(
    stage + "/sitemap-index.xml",
    `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${indexEntries.join("")}</sitemapindex>`,
  );

  writeFileSync(
    stage + "/robots.txt",
    [
      "User-agent: *",
      "Allow: /",
      "Disallow: /api/",
      "",
      ...[
        "GPTBot",
        "ClaudeBot",
        "PerplexityBot",
        "OAI-SearchBot",
        "Google-Extended",
        "CCBot",
      ].flatMap((bot) => [
        `User-agent: ${bot}`,
        "Allow: /",
        "Disallow: /api/",
        "",
      ]),
      "Sitemap: https://wppaint.com/sitemap-index.xml",
      "",
    ].join("\n"),
  );

  const indexNowKey = (process.env.WP_INDEXNOW_KEY || "").trim();
  if (/^[a-zA-Z0-9-]{8,128}$/.test(indexNowKey)) {
    writeFileSync(stage + "/" + indexNowKey + ".txt", indexNowKey + "\n");
  }

  const svcRoutes = routes.filter((r) => r.group === "services");
  const areaRoutes = routes.filter((r) => r.group === "service-areas");
  const toolRoutes = routes.filter((r) => r.group === "tools");
  const llmsLines = [
    "# West Pacific Painting Inc.",
    "",
    "> Licensed residential, commercial, and HOA painting contractor based in Vista, CA serving 18 North County San Diego communities (CSLB #1134028 · (760) 421-3216 · info@wppaint.com).",
    "",
    "## Core Hubs",
    "- [Home](https://wppaint.com/)",
    "- [Painting Services](https://wppaint.com/services/)",
    "- [North County Service Areas](https://wppaint.com/service-areas/)",
    "- [Painting Ideas & Finish Guides](https://wppaint.com/projects/)",
    "- [Painting Guides & Checklists](https://wppaint.com/resources/)",
    "- [Interactive Painting Tools](https://wppaint.com/tools/)",
    "- [Painting FAQs](https://wppaint.com/faq/)",
    "- [About West Pacific Painting](https://wppaint.com/about/)",
    "- [Our Process](https://wppaint.com/our-process/)",
    "- [Contact](https://wppaint.com/contact/)",
    "- [Free Estimate](https://wppaint.com/free-estimate/)",
    "",
    `## Painting Services (${svcRoutes.length})`,
    ...svcRoutes.map((r) => `- [${r.h1}](https://wppaint.com${r.path})`),
    "",
    `## North County Service Areas (${areaRoutes.length})`,
    ...areaRoutes.map((r) => `- [${r.h1}](https://wppaint.com${r.path})`),
    "",
    `## Interactive Planning Tools (${toolRoutes.length})`,
    ...toolRoutes.map((r) => `- [${r.h1}](https://wppaint.com${r.path})`),
    "",
    "## Full Catalog",
    "- [Full LLM Knowledge Index](https://wppaint.com/llms-full.txt)",
    "- [Site Directory](https://wppaint.com/sitemap/)",
    "",
  ];
  writeFileSync(stage + "/llms.txt", llmsLines.join("\n"));

  const fullLines = [
    "# West Pacific Painting Inc. — Complete Knowledge Index",
    "",
    `Total canonical routes: ${indexable.length} · Last updated: ${contentDate} · CSLB #1134028 · Vista, CA · (760) 421-3216 · info@wppaint.com`,
    "",
    "## Service Area Cities & ZIP Codes",
    ...Object.entries(coverageData.cities).map(
      ([city, zips]) => `- ${city}, CA: ${zips.join(", ")}`,
    ),
    "",
    ...[
      "core",
      "services",
      "service-areas",
      "resources",
      "tools",
      "projects",
      "faq",
    ].flatMap((grp) => {
      const sub = indexable.filter((r) => r.group === grp);
      if (!sub.length) return [];
      return [
        `## ${grp.toUpperCase()} (${sub.length})`,
        ...sub.map((r) => {
          const tldr = book[r.path]?.tldr || "";
          const spec = book[r.path]?.specTable?.title || "";
          return `### ${r.h1}\nURL: https://wppaint.com${r.path}\nTopic: ${r.primary}\nSummary: ${tldr}${spec ? `\nSpec Table: ${spec}` : ""}`;
        }),
        "",
      ];
    }),
  ];
  writeFileSync(stage + "/llms-full.txt", fullLines.join("\n"));

  console.log(
    `${routes.length} public pages built with sitemap-index.xml, sitemap.xml (${indexable.length} URLs), llms.txt, and llms-full.txt.`,
  );
} else {
  writeFileSync(stage + "/robots.txt", "User-agent: *\nDisallow: /\n");
  writeFileSync(
    stage + "/sitemap.xml",
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>',
  );
  console.log(`${routes.length} private drafts. No public pages.`);
}

const hadRoot = existsSync(root);
if (hadRoot) renameSync(root, backup);
try {
  renameSync(stage, root);
} catch (err) {
  if (hadRoot && existsSync(backup) && !existsSync(root))
    renameSync(backup, root);
  throw err;
}
rmSync(backup, { recursive: true, force: true });
