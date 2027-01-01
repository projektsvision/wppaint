import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const MAP_PATH = "docs/redesign/semrush-map.json";
const PATCH_DIR = "docs/redesign/semrush-patches";
const REPORT_OUT = "docs/qa/phase-6/semrush-check.json";
const CSV_CANDIDATES = [
  process.env.WP_SEMRUSH_CSV,
  "c:\\Users\\imzee\\Downloads\\WEST_PACIFIC_100_KEYWORDS.csv",
  "docs/redesign/WEST_PACIFIC_100_KEYWORDS.csv",
].filter(Boolean);

const norm = (s) =>
  String(s || "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

function decodeEntities(s) {
  return String(s || "")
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
    .replaceAll("&nbsp;", " ");
}

function stripTags(html) {
  return norm(
    decodeEntities(
      String(html || "")
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
        .replace(/<[^>]+>/g, " "),
    ),
  );
}

function parseCsvKeywords(filePath) {
  const raw = readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) =>
      line.startsWith('"') && line.endsWith('"')
        ? line.slice(1, -1).replaceAll('""', '"').trim()
        : line,
    );
  return lines[0]?.toLowerCase() === "keyword" ? lines.slice(1) : lines;
}

function loadRouteMap() {
  const routeByKw = new Map();
  const mapKeywords = [];

  if (existsSync(MAP_PATH)) {
    const mapDoc = JSON.parse(readFileSync(MAP_PATH, "utf8"));
    for (const item of mapDoc.assignments || []) {
      const kw = String(item.keyword || "").trim();
      const route = String(item.route || item.targetRoute || "").trim();
      if (kw && route) {
        routeByKw.set(norm(kw), route);
        mapKeywords.push(kw);
      }
    }
    return { routeByKw, mapKeywords };
  }

  for (const n of [1, 2, 3, 4]) {
    const p = path.join(PATCH_DIR, `cluster-${n}.json`);
    if (!existsSync(p)) continue;
    const raw = JSON.parse(readFileSync(p, "utf8"));
    for (const item of raw.keywords || []) {
      const kw = String(item.keyword || "").trim();
      const route = String(item.targetRoute || item.route || "").trim();
      if (kw && route) {
        routeByKw.set(norm(kw), route);
        mapKeywords.push(kw);
      }
    }
  }
  return { routeByKw, mapKeywords };
}

const { routeByKw, mapKeywords } = loadRouteMap();
const csvPath = CSV_CANDIDATES.find((p) => existsSync(p));
const keywords = csvPath ? parseCsvKeywords(csvPath) : mapKeywords;

if (!keywords.length || !routeByKw.size) {
  console.error(
    "Missing Semrush keyword list or route map (run scripts/apply-semrush.mjs first).",
  );
  process.exit(1);
}

const parsedCache = new Map();
function inspectRouteHtml(routePath) {
  if (parsedCache.has(routePath)) return parsedCache.get(routePath);
  const htmlPath = path.join("dist/site", routePath, "index.html");
  if (!existsSync(htmlPath)) {
    parsedCache.set(routePath, null);
    return null;
  }
  const html = readFileSync(htmlPath, "utf8");
  const title = stripTags(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || "");
  const description = norm(
    decodeEntities(
      html.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1] ||
        html.match(/<meta\s+content="([^"]*)"\s+name="description"/i)?.[1] ||
        "",
    ),
  );
  const mainHtml = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i)?.[1] || "";
  const h1List = [...mainHtml.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map(
    (m) => stripTags(m[1]),
  );
  const headingList = [
    ...mainHtml.matchAll(/<h[123]\b[^>]*>([\s\S]*?)<\/h[123]>/gi),
  ].map((m) => stripTags(m[1]));
  const mainText = stripTags(mainHtml);

  const parsed = { title, description, h1List, headingList, mainText };
  parsedCache.set(routePath, parsed);
  return parsed;
}

const counts = {
  total: keywords.length,
  matched: 0,
  inTitle: 0,
  inH1: 0,
  inHeadings: 0,
  inDescription: 0,
  inMain: 0,
};
const missing = [];
const results = [];

for (const keyword of keywords) {
  const needle = norm(keyword);
  const route = routeByKw.get(needle);
  if (!route) {
    missing.push({ keyword, route: null, reason: "unmapped" });
    continue;
  }
  const page = inspectRouteHtml(route);
  if (!page) {
    missing.push({ keyword, route, reason: "missing built HTML" });
    continue;
  }
  const inTitle = page.title.includes(needle);
  const inH1 = page.h1List.some((h) => h.includes(needle));
  const inHeadings = page.headingList.some((h) => h.includes(needle));
  const inDescription = page.description.includes(needle);
  const inMain = page.mainText.includes(needle);
  const matched = inTitle || inH1 || inDescription || inMain;

  if (inTitle) counts.inTitle++;
  if (inH1) counts.inH1++;
  if (inHeadings) counts.inHeadings++;
  if (inDescription) counts.inDescription++;
  if (inMain) counts.inMain++;
  if (matched) counts.matched++;
  else missing.push({ keyword, route, reason: "not found in rendered HTML" });

  results.push({
    keyword,
    route,
    matched,
    inTitle,
    inH1,
    inHeadings,
    inDescription,
    inMain,
  });
}

mkdirSync(path.dirname(REPORT_OUT), { recursive: true });
writeFileSync(
  REPORT_OUT,
  JSON.stringify(
    {
      timestamp: new Date().toISOString(),
      source: csvPath || MAP_PATH,
      counts,
      missing,
      results,
    },
    null,
    2,
  ) + "\n",
);

console.log(
  `Semrush HTML check: ${counts.matched}/${counts.total} matched | <title>: ${counts.inTitle} | <h1>/<h2>/<h3>: ${counts.inHeadings} (<h1>: ${counts.inH1}) | <meta description>: ${counts.inDescription} | <main>: ${counts.inMain}`,
);

if (missing.length || counts.matched !== counts.total) {
  console.error(
    `Missing ${missing.length} Semrush keyword(s):\n` +
      missing
        .map(
          (m) => `  - "${m.keyword}" -> ${m.route || "UNMAPPED"} (${m.reason})`,
        )
        .join("\n"),
  );
  process.exit(1);
}
