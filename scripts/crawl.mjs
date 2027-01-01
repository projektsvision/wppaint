import assert from "node:assert/strict";
import { server } from "../dist/server.js";
import { once } from "node:events";
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";

const routes = JSON.parse(readFileSync("content/routes.json", "utf8"));
const routeByPath = new Map(routes.map((r) => [r.path, r]));
const paths = routes.map((r) => r.path);

const NO_FAQ_ROUTES = new Set([
  "/free-estimate/",
  "/contact/",
  "/reviews/",
  "/about/",
  "/our-process/",
  "/privacy-policy/",
  "/terms/",
  "/sitemap/",
]);
const REQUIRED_FAQ_GROUPS = new Set([
  "services",
  "service-areas",
  "resources",
  "tools",
  "projects",
  "faq",
]);
const BOILERPLATE_PATTERNS = [
  [/Illustrative photograph/i, "Illustrative photograph"],
  [/Design reference only/i, "Design reference only"],
  [
    /Illustrative photos of property types/i,
    "Illustrative photos of property types",
  ],
  [/Illustrative Planning Scenario/i, "Illustrative Planning Scenario"],
  [/\bKey takeaway\b/i, "Key takeaway"],
];

const decodeEnt = (s) =>
  String(s || "")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&apos;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&nbsp;", " ")
    .replace(/\s+/g, " ")
    .trim();

function parseSitemapXml(xml, rootTag, itemTag) {
  assert(
    xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'),
    `${rootTag}: missing XML declaration`,
  );
  assert(
    new RegExp(`<${rootTag}\\b[^>]*>[\\s\\S]*</${rootTag}>\\s*$`).test(xml),
    `${rootTag}: malformed root element`,
  );
  assert(
    !/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);)/i.test(xml),
    `${rootTag}: unescaped ampersand in XML`,
  );
  const blocks = [
    ...xml.matchAll(new RegExp(`<${itemTag}>([\\s\\S]*?)</${itemTag}>`, "g")),
  ];
  return blocks.map((m, idx) => {
    const loc = m[1].match(/<loc>([^<]+)<\/loc>/)?.[1]?.trim();
    const lastmod = m[1].match(/<lastmod>([^<]+)<\/lastmod>/)?.[1]?.trim();
    assert(loc, `${rootTag} entry #${idx + 1} missing <loc>`);
    assert(
      lastmod && /^\d{4}-\d{2}-\d{2}/.test(lastmod),
      `${rootTag} entry #${idx + 1} (${loc}) missing valid <lastmod>`,
    );
    return { loc, lastmod };
  });
}

server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;

const audit = {
  drafts: 0,
  published: 0,
  issues: [],
  assets: [],
  similar: [],
  orphan: [],
};
const titles = new Set(),
  summaries = new Set(),
  assets = new Set(),
  graph = {},
  texts = {},
  bodies = {};
const crossFragments = [];
const isPublic = process.env.WP_PUBLIC === "1";
const get = (path) => fetch(base + path, { redirect: "manual" });

try {
  assert(paths.length >= 64);
  for (const path of paths) {
    const route = routeByPath.get(path);
    const res = await get(path);
    const body = await res.text();
    bodies[path] = body;
    function check(test, message) {
      if (!test) audit.issues.push([path, message]);
    }

    check(res.status === 200, "wrong status");
    check((body.match(/<h1[ >]/g) || []).length === 1, "H1");
    if (isPublic) {
      const legalNoindex = ["/privacy-policy/", "/terms/"].includes(path);
      check(
        !res.headers.get("x-robots-tag")?.includes("noindex") &&
          body.includes(
            legalNoindex
              ? 'name="robots" content="noindex,follow"'
              : 'name="robots" content="index,follow',
          ),
        "public indexing",
      );
    } else {
      check(
        res.headers.get("x-robots-tag")?.includes("noindex"),
        "draft indexing",
      );
    }
    check(
      body.includes('rel="canonical" href="https://wppaint.com' + path + '"'),
      "canonical",
    );
    check(body.includes('property="og:image"'), "Open Graph");
    check(body.includes('name="twitter:card"'), "Twitter Card");

    const title = decodeEnt(
      body.match(/<title>([\s\S]*?)<\/title>/)?.[1] || "",
    );
    const summary = body.match(/name="description" content="([^"]+)"/)?.[1];
    check(
      title && title.length <= 60 && !titles.has(title),
      "title length/uniqueness",
    );
    check(
      summary && !summaries.has(summary),
      "missing or repeated description",
    );
    titles.add(title);
    summaries.add(summary);

    // Footer attribution on every built page
    const footerHtml = body.match(/<footer[\s\S]*?<\/footer>/i)?.[0] || "";
    const attribMatch = footerHtml.match(
      /<a\b[^>]*href="https:\/\/projektsvision\.com\/?"[^>]*>([\s\S]*?)<\/a>/i,
    );
    check(
      Boolean(attribMatch) &&
        decodeEnt(attribMatch[1]) === "Powered by Projekts",
      "missing footer Powered by Projekts attribution",
    );

    // Structured data & role-tiered FAQPage parity
    const ldMatch = body.match(/ld\+json">([^<]*)<\/script>/);
    const graphData = ldMatch ? JSON.parse(ldMatch[1]) : null;
    check(
      Boolean(
        graphData &&
        graphData["@context"] === "https://schema.org" &&
        Array.isArray(graphData["@graph"]) &&
        graphData["@graph"].length > 0,
      ),
      "structured data",
    );
    const faqNode = graphData?.["@graph"]?.find(
      (n) => n["@type"] === "FAQPage",
    );
    const faqSection =
      body.match(
        /<section\b[^>]*\bid="(?:faq|planning-faq)"[^>]*>[\s\S]*?<\/section>/i,
      ) ||
      body.match(
        /<section\b[^>]*\bclass="[^"]*\b(?:planning|faq-block)\b[^"]*"[^>]*>[\s\S]*?<\/section>/i,
      );
    const visibleQuestions = faqSection
      ? [
          ...faqSection[0].matchAll(/<summary[^>]*>([\s\S]*?)<\/summary>/gi),
        ].map((m) => decodeEnt(m[1]))
      : [];
    const visibleAnswers = faqSection
      ? [
          ...faqSection[0].matchAll(
            /<div\b[^>]*class="[^"]*\bfaq-body\b[^"]*"[^>]*>\s*<p>([\s\S]*?)<\/p>/gi,
          ),
        ].map((m) => decodeEnt(m[1]))
      : [];
    const schemaQuestions = Array.isArray(faqNode?.mainEntity)
      ? faqNode.mainEntity.map((e) => decodeEnt(String(e.name || "")))
      : [];
    const schemaAnswers = Array.isArray(faqNode?.mainEntity)
      ? faqNode.mainEntity.map((e) =>
          decodeEnt(String(e.acceptedAnswer?.text || "")),
        )
      : [];

    if (NO_FAQ_ROUTES.has(path)) {
      check(!faqNode, "utility/conversion/legal page must not emit FAQPage");
    } else if (path === "/" || REQUIRED_FAQ_GROUPS.has(route.group)) {
      check(
        Boolean(faqNode) &&
          visibleQuestions.length > 0 &&
          schemaQuestions.length === visibleQuestions.length &&
          schemaQuestions.every((q, i) => q === visibleQuestions[i]) &&
          schemaAnswers.length === visibleAnswers.length &&
          schemaAnswers.every((a, i) => a === visibleAnswers[i]),
        `FAQPage exact Q&A parity mismatch (${schemaQuestions.length} schema vs ${visibleQuestions.length} visible)`,
      );
    } else if (faqNode || visibleQuestions.length > 0) {
      check(
        Boolean(faqNode) &&
          visibleQuestions.length > 0 &&
          schemaQuestions.length === visibleQuestions.length &&
          schemaQuestions.every((q, i) => q === visibleQuestions[i]) &&
          schemaAnswers.length === visibleAnswers.length &&
          schemaAnswers.every((a, i) => a === visibleAnswers[i]),
        `Hub FAQPage parity mismatch (${schemaQuestions.length} schema vs ${visibleQuestions.length} visible)`,
      );
    }

    // Placeholders & production boilerplate guard
    check(
      !/lorem ipsum|\bundefined\b|\[object Object\]|\bNaN\b/i.test(body),
      "leaked placeholder",
    );
    for (const [re, label] of BOILERPLATE_PATTERNS) {
      check(!re.test(body), `boilerplate leaked: ${label}`);
    }

    graph[path] = [];
    for (const [, url] of body.matchAll(/(?:href|src|srcset)="([^"]+)"/g)) {
      if (url.startsWith("#"))
        check(
          body.includes('id="' + url.slice(1) + '"'),
          "missing fragment " + url,
        );
      if (!url.startsWith("/")) continue;
      for (const item of url.split(/,\s*/)) {
        const rawRef = item.trim().split(/\s+/)[0];
        if (!rawRef.startsWith("/")) continue;
        const [noHash, hash] = rawRef.split("#");
        const link = noHash.split("?")[0];
        if (link.endsWith("/")) {
          check(paths.includes(link), "missing " + link);
          graph[path].push(link);
          if (hash) crossFragments.push([path, link, hash]);
        } else assets.add(link);
      }
    }
    if (path !== "/") {
      const variant = await get(path.slice(0, -1));
      check(
        variant.status === 301 && variant.headers.get("location") === path,
        "slash redirect",
      );
    }
    const block = body.match(/<main[^>]*>([\s\S]*?)<\/main>/)[1];
    const words = block
      .replace(/<[^>]*>/g, " ")
      .toLowerCase()
      .split(/\s+/);
    const terms = new Set(
      words.slice(3).map((_, i) => words.slice(i, i + 4).join(" ")),
    );
    for (const [other, t] of Object.entries(texts)) {
      const similarity =
        [...terms].filter((v) => t.has(v)).length /
        Math.max(terms.size, t.size);
      if (similarity > 0.35) audit.similar.push({ path, other, similarity });
    }
    texts[path] = terms;
    if (isPublic) audit.published++;
    else audit.drafts++;
  }

  for (const [fromPath, destPath, hash] of crossFragments) {
    if (bodies[destPath] && !bodies[destPath].includes('id="' + hash + '"')) {
      audit.issues.push([
        fromPath,
        `missing cross-page fragment ${destPath}#${hash}`,
      ]);
    }
  }

  for (const asset of assets) {
    const res = await get(asset);
    if (!res.ok) audit.issues.push([asset, res.status]);
    await res.arrayBuffer();
    audit.assets.push(asset);
  }

  const seen = new Set(["/"]);
  for (const path of seen) for (const link of graph[path] || []) seen.add(link);
  audit.orphan = paths.filter((p) => !seen.has(p));

  for (const [from, to] of [
    ["/gallery/", "/projects/"],
    ["/about-us", "/about/"],
    [
      "/faq/how-to-paint-exterior-walls-in-95-degree-inland-heat/",
      "/faq/can-you-paint-exterior-walls-in-95-degree-inland-heat/",
    ],
    [
      "/faq/how-to-paint-exterior-walls-in-95-degree-inland-heat",
      "/faq/can-you-paint-exterior-walls-in-95-degree-inland-heat/",
    ],
  ]) {
    const res = await get(from);
    assert.equal(
      res.status,
      301,
      `Expected 301 for ${from}, got ${res.status}`,
    );
    assert.equal(
      res.headers.get("location"),
      to,
      `Expected 1-hop 301 from ${from} to ${to}`,
    );
    assert.equal((await get(to)).status, 200, `Redirect target ${to} not 200`);
  }

  assert.equal((await get("/missing/")).status, 404);
  assert.equal((await get("/.private/data.sqlite")).status, 404);

  if (isPublic) {
    const expectedIndexable = routes
      .filter((r) => r.group !== "legal")
      .map((r) => "https://wppaint.com" + r.path);
    assert.equal(
      expectedIndexable.length,
      203,
      `Expected 203 canonical indexable URLs, got ${expectedIndexable.length}`,
    );
    const expectedSet = new Set(expectedIndexable);

    const robotsRes = await get("/robots.txt");
    assert.equal(robotsRes.status, 200);
    const robotsTxt = await robotsRes.text();
    assert(robotsTxt.includes("Allow: /"), "robots.txt missing Allow: /");
    assert(
      robotsTxt.includes("Disallow: /api/"),
      "robots.txt missing Disallow: /api/",
    );
    assert(
      robotsTxt.includes("Sitemap: https://wppaint.com/sitemap-index.xml"),
      "robots.txt missing sitemap-index.xml directive",
    );

    const rootSmRes = await get("/sitemap.xml");
    assert.equal(rootSmRes.status, 200);
    const rootEntries = parseSitemapXml(
      await rootSmRes.text(),
      "urlset",
      "url",
    );
    const rootLocs = rootEntries.map((e) => e.loc);
    assert.equal(
      new Set(rootLocs).size,
      rootLocs.length,
      "Duplicate URLs in /sitemap.xml",
    );
    assert.equal(
      rootLocs.length,
      203,
      `Expected 203 URLs in /sitemap.xml, got ${rootLocs.length}`,
    );
    assert.deepEqual(
      [...new Set(rootLocs)].sort(),
      [...expectedSet].sort(),
      "/sitemap.xml URLs do not match 203 canonical indexable routes",
    );

    const idxRes = await get("/sitemap-index.xml");
    assert.equal(idxRes.status, 200);
    const childMaps = parseSitemapXml(
      await idxRes.text(),
      "sitemapindex",
      "sitemap",
    );
    assert.equal(
      childMaps.length,
      6,
      `Expected 6 child sitemaps in /sitemap-index.xml, got ${childMaps.length}`,
    );
    const childMapUrls = childMaps.map((m) => m.loc);
    assert.equal(
      new Set(childMapUrls).size,
      6,
      "Duplicate child sitemap entries in /sitemap-index.xml",
    );

    const allChildLocs = [];
    for (const childUrl of childMapUrls) {
      assert(
        childUrl.startsWith("https://wppaint.com/sitemap-") &&
          childUrl.endsWith(".xml"),
        `Unexpected child sitemap URL: ${childUrl}`,
      );
      const childPath = new URL(childUrl).pathname;
      const cRes = await get(childPath);
      assert.equal(cRes.status, 200, `Child sitemap ${childPath} not 200`);
      const cEntries = parseSitemapXml(await cRes.text(), "urlset", "url");
      assert(cEntries.length > 0, `Empty child sitemap ${childPath}`);
      for (const e of cEntries) allChildLocs.push(e.loc);
    }
    assert.equal(
      new Set(allChildLocs).size,
      allChildLocs.length,
      "Duplicate URLs across 6 child sitemaps",
    );
    assert.equal(
      allChildLocs.length,
      203,
      `Expected 203 total URLs across 6 child sitemaps, got ${allChildLocs.length}`,
    );
    assert.deepEqual(
      [...new Set(allChildLocs)].sort(),
      [...expectedSet].sort(),
      "6 child sitemaps union does not match 203 canonical URLs",
    );

    // Verify 100% alignment with /sitemap/ HTML directory
    const sitemapMain =
      bodies["/sitemap/"]?.match(/<main[^>]*>([\s\S]*?)<\/main>/i)?.[1] || "";
    const htmlDirPaths = new Set(
      [...sitemapMain.matchAll(/href="(\/(?:[^"#?]*\/)?)"/g)].map((m) => m[1]),
    );
    const htmlIndexableUrls = [...htmlDirPaths]
      .filter((p) => routeByPath.get(p)?.group !== "legal")
      .map((p) => "https://wppaint.com" + p);
    assert.deepEqual(
      htmlIndexableUrls.sort(),
      [...expectedSet].sort(),
      "/sitemap/ HTML directory is not 100% aligned with the 203 canonical sitemap URLs",
    );
    audit.sitemap = {
      rootUrls: rootLocs.length,
      childSitemaps: childMaps.length,
      childUrls: allChildLocs.length,
      htmlDirectoryAligned: true,
    };
  } else {
    assert(!(await (await get("/sitemap.xml")).text()).includes("<loc>"));
    assert((await (await get("/robots.txt")).text()).includes("Disallow: /"));
  }

  mkdirSync("docs/qa/" + (process.argv[2] || "phase-3"), { recursive: true });
  writeFileSync(
    "docs/qa/" + (process.argv[2] || "phase-3") + "/crawl.json",
    JSON.stringify(audit, null, 2),
  );
  console.log(audit);
  assert.deepEqual(audit.issues, []);
  assert.deepEqual(audit.similar, []);
  assert.deepEqual(audit.orphan, []);
} finally {
  server.close();
}
