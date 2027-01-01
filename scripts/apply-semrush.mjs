import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const PATCH_DIR = "docs/redesign/semrush-patches";
const CLUSTER_FILES = [
  "cluster-1.json",
  "cluster-2.json",
  "cluster-3.json",
  "cluster-4.json",
];
const MAP_OUT = "docs/redesign/semrush-map.json";
const CSV_CANDIDATES = [
  process.env.WP_SEMRUSH_CSV,
  "c:\\Users\\imzee\\Downloads\\WEST_PACIFIC_100_KEYWORDS.csv",
  "docs/redesign/WEST_PACIFIC_100_KEYWORDS.csv",
].filter(Boolean);

const BOILERPLATE_RE = [
  [/\billustrative\b/i, "illustrative"],
  [/design reference/i, "design reference"],
  [/key takeaway/i, "key takeaway"],
];

const norm = (s) =>
  String(s || "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

function stringifyAsciiJson(obj) {
  return (
    JSON.stringify(obj, null, 2).replace(/[\u0080-\uffff]/g, (ch) => {
      return "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0");
    }) + "\n"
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

function extractCluster(raw, fallbackName) {
  const clusterName = String(raw.cluster || fallbackName);
  const keywordEntries = [];
  const routePatches = [];

  if (Array.isArray(raw.keywords)) {
    for (const item of raw.keywords) {
      if (item && typeof item === "object" && item.keyword) {
        keywordEntries.push({
          keyword: String(item.keyword).trim(),
          targetRoute: String(
            item.targetRoute || item.route || item.path || "",
          ).trim(),
          placements: Array.isArray(item.placements) ? item.placements : [],
          cluster: clusterName,
        });
      }
    }
  }
  if (raw.keywordMap && typeof raw.keywordMap === "object") {
    for (const [keyword, route] of Object.entries(raw.keywordMap)) {
      keywordEntries.push({
        keyword: keyword.trim(),
        targetRoute: String(route).trim(),
        placements: [],
        cluster: clusterName,
      });
    }
  }

  const patchSource =
    raw.patches || raw.routes || (Array.isArray(raw) ? raw : null);
  if (Array.isArray(patchSource)) {
    for (const p of patchSource) {
      const routePath = String(p.path || p.route || "").trim();
      if (routePath) routePatches.push([routePath, p]);
    }
  } else if (patchSource && typeof patchSource === "object") {
    for (const [routePath, p] of Object.entries(patchSource)) {
      if (routePath.startsWith("/")) routePatches.push([routePath, p]);
    }
  } else if (raw && typeof raw === "object") {
    for (const [k, v] of Object.entries(raw)) {
      if (k.startsWith("/") && v && typeof v === "object") {
        routePatches.push([k, v]);
      }
    }
  }

  for (const [routePath, patch] of routePatches) {
    const inlineKeywords =
      patch.keywords || patch.assignedKeywords || patch.targetKeywords;
    if (Array.isArray(inlineKeywords)) {
      for (const kw of inlineKeywords) {
        if (typeof kw === "string" && kw.trim()) {
          keywordEntries.push({
            keyword: kw.trim(),
            targetRoute: routePath,
            placements: [],
            cluster: clusterName,
          });
        }
      }
    }
  }

  return { clusterName, keywordEntries, routePatches };
}

function appendParagraphsIdempotent(existing, addition) {
  const incoming = (Array.isArray(addition) ? addition : [addition])
    .flatMap((chunk) => String(chunk || "").split(/\n{2,}/))
    .map((p) => p.trim())
    .filter(Boolean);
  let out = String(existing || "").trim();
  for (const para of incoming) {
    if (!norm(out).includes(norm(para))) {
      out = out ? `${out}\n\n${para}` : para;
    }
  }
  return out;
}

function routeCorpus(route, pages, editorial, faqs) {
  const p = pages[route.path];
  const e = editorial[route.path];
  const f = faqs[route.path];
  const parts = [
    route.h1,
    f?.title,
    f?.description,
    p?.summary,
    p?.heading,
    p?.body,
    e?.tldr,
    e?.heading,
    ...(e?.sections || []).flatMap((s) => [s.title, s.text]),
    ...(e?.process || []).flatMap((s) => [s.step, s.detail]),
    e?.specTable
      ? [
          e.specTable.title,
          e.specTable.intro,
          ...e.specTable.headers,
          ...e.specTable.rows.flat(),
        ].join(" ")
      : "",
    e?.question,
    e?.answer,
    e?.example,
    ...(f?.faqs || []).flatMap((item) => [item.q, item.a]),
  ];
  return norm(parts.filter(Boolean).join(" "));
}

const routes = JSON.parse(readFileSync("content/routes.json", "utf8"));
const routeMap = new Map(routes.map((r) => [r.path, r]));
const pages = JSON.parse(readFileSync("content/pages.json", "utf8"));
const editorial = JSON.parse(readFileSync("content/editorial.json", "utf8"));
const faqs = JSON.parse(readFileSync("content/faqs.json", "utf8"));

const assignmentsByKey = new Map();
const clusterCounts = {};
const patchedRoutes = new Set();

for (const file of CLUSTER_FILES) {
  const fullPath = path.join(PATCH_DIR, file);
  assert(existsSync(fullPath), `Missing patch file: ${fullPath}`);
  const raw = JSON.parse(readFileSync(fullPath, "utf8"));
  const { clusterName, keywordEntries, routePatches } = extractCluster(
    raw,
    path.basename(file, ".json"),
  );
  clusterCounts[clusterName] = 0;

  for (const entry of keywordEntries) {
    assert(
      routeMap.has(entry.targetRoute),
      `${file}: keyword "${entry.keyword}" points to unknown route "${entry.targetRoute}"`,
    );
    const key = norm(entry.keyword);
    const prev = assignmentsByKey.get(key);
    if (prev && prev.route !== entry.targetRoute) {
      throw new Error(
        `Conflicting routes for "${entry.keyword}": ${prev.route} vs ${entry.targetRoute}`,
      );
    }
    if (!prev) {
      assignmentsByKey.set(key, {
        keyword: entry.keyword,
        route: entry.targetRoute,
        cluster: clusterName,
        placements: entry.placements,
      });
      clusterCounts[clusterName]++;
    }
  }

  for (const [routePath, patch] of routePatches) {
    assert(routeMap.has(routePath), `${file}: unknown route "${routePath}"`);
    assert(
      pages[routePath] && editorial[routePath] && faqs[routePath],
      `${file}: missing content records for "${routePath}"`,
    );
    patchedRoutes.add(routePath);

    const faqRec = faqs[routePath];
    const pageRec = pages[routePath];
    const edRec = editorial[routePath];

    const title = patch.title ?? patch.seoTitle ?? patch.metaTitle;
    if (typeof title === "string" && title.trim()) {
      faqRec.title = title.trim();
    }
    const description =
      patch.description ?? patch.metaDescription ?? patch.seoDescription;
    if (typeof description === "string" && description.trim()) {
      faqRec.description = description.trim();
    }

    const faqsToAppend = patch.faqsAppend ?? patch.appendFaqs ?? [];
    for (const rawFaq of faqsToAppend) {
      const q = String(rawFaq.q ?? rawFaq.question ?? "").trim();
      const a = String(rawFaq.a ?? rawFaq.answer ?? "").trim();
      assert(q && a, `${file} (${routePath}): invalid FAQ item`);
      const qKey = norm(q);
      const existing = faqRec.faqs.find((item) => norm(item.q) === qKey);
      if (existing) {
        existing.q = q;
        existing.a = a;
      } else {
        faqRec.faqs.push({ q, a });
      }
    }

    if (typeof patch.summary === "string" && patch.summary.trim()) {
      pageRec.summary = patch.summary.trim();
    }
    if (typeof patch.heading === "string" && patch.heading.trim()) {
      pageRec.heading = patch.heading.trim();
    }
    if (typeof patch.body === "string" && patch.body.trim()) {
      pageRec.body = patch.body.trim();
    }
    if (patch.bodyAppend ?? patch.appendBody) {
      pageRec.body = appendParagraphsIdempotent(
        pageRec.body,
        patch.bodyAppend ?? patch.appendBody,
      );
    }

    if (typeof patch.tldr === "string" && patch.tldr.trim()) {
      edRec.tldr = patch.tldr.trim();
    }
    if (
      typeof patch.editorialHeading === "string" &&
      patch.editorialHeading.trim()
    ) {
      edRec.heading = patch.editorialHeading.trim();
    }
    const sectionsToAppend = patch.sectionsAppend ?? patch.appendSections ?? [];
    for (const rawSec of sectionsToAppend) {
      const secTitle = String(rawSec.title ?? rawSec.heading ?? "").trim();
      const secText = String(rawSec.text ?? rawSec.body ?? "").trim();
      assert(secTitle && secText, `${file} (${routePath}): invalid section`);
      const tKey = norm(secTitle);
      const existing = edRec.sections.find((s) => norm(s.title) === tKey);
      if (existing) {
        existing.title = secTitle;
        existing.text = secText;
      } else {
        edRec.sections.push({ title: secTitle, text: secText });
      }
    }
    if (patch.exampleAppend) {
      edRec.example = appendParagraphsIdempotent(
        edRec.example,
        patch.exampleAppend,
      );
    }
  }
}

const csvPath = CSV_CANDIDATES.find((p) => existsSync(p));
const expectedKeywords = csvPath
  ? parseCsvKeywords(csvPath)
  : [...assignmentsByKey.values()].map((a) => a.keyword);

assert.equal(
  expectedKeywords.length,
  100,
  `Expected 100 Semrush keywords, found ${expectedKeywords.length}`,
);

const missingAssignments = [];
const missingFromContent = [];
const orderedAssignments = [];

for (const kw of expectedKeywords) {
  const rec = assignmentsByKey.get(norm(kw));
  if (!rec) {
    missingAssignments.push(kw);
    continue;
  }
  const route = routeMap.get(rec.route);
  const corpus = routeCorpus(route, pages, editorial, faqs);
  if (!corpus.includes(norm(kw))) {
    missingFromContent.push({ keyword: kw, route: rec.route });
  }
  orderedAssignments.push({
    keyword: kw,
    route: rec.route,
    cluster: rec.cluster,
    placements: rec.placements,
  });
}

assert.deepEqual(
  missingAssignments,
  [],
  `Unmapped Semrush keywords (${missingAssignments.length}): ${missingAssignments.join(", ")}`,
);
assert.deepEqual(
  missingFromContent,
  [],
  `Keywords missing from assigned route content: ${JSON.stringify(missingFromContent)}`,
);

// Validate SEO metadata invariants across all routes before writing anything
const seenTitles = new Map();
const seenDescs = new Map();
const metaIssues = [];

for (const r of routes) {
  const f = faqs[r.path];
  if (!f?.title) {
    metaIssues.push(`${r.path}: missing title`);
  } else {
    if (f.title.length > 60) {
      metaIssues.push(`${r.path}: title length ${f.title.length} > 60`);
    }
    if (!f.title.includes("West Pacific")) {
      metaIssues.push(`${r.path}: title missing "West Pacific"`);
    }
    if (seenTitles.has(f.title)) {
      metaIssues.push(
        `${r.path}: duplicate title with ${seenTitles.get(f.title)}`,
      );
    } else {
      seenTitles.set(f.title, r.path);
    }
  }

  if (!f?.description) {
    metaIssues.push(`${r.path}: missing description`);
  } else {
    if (f.description.length < 120 || f.description.length > 160) {
      metaIssues.push(
        `${r.path}: description length ${f.description.length} outside 120-160`,
      );
    }
    if (seenDescs.has(f.description)) {
      metaIssues.push(
        `${r.path}: duplicate description with ${seenDescs.get(f.description)}`,
      );
    } else {
      seenDescs.set(f.description, r.path);
    }
  }
}

assert.deepEqual(
  metaIssues,
  [],
  `Metadata validation failed:\n${metaIssues.join("\n")}`,
);

// Boilerplate check across all patched + existing content JSON
const boilerplateHits = [];
for (const [label, data] of [
  ["pages.json", pages],
  ["editorial.json", editorial],
  ["faqs.json", faqs],
]) {
  for (const [routePath, val] of Object.entries(data)) {
    const serialized = JSON.stringify(val);
    for (const [re, name] of BOILERPLATE_RE) {
      if (re.test(serialized)) {
        boilerplateHits.push(`${label} ${routePath}: contains "${name}"`);
      }
    }
  }
}
assert.deepEqual(
  boilerplateHits,
  [],
  `Boilerplate detected:\n${boilerplateHits.join("\n")}`,
);

writeFileSync("content/pages.json", stringifyAsciiJson(pages));
writeFileSync("content/editorial.json", stringifyAsciiJson(editorial));
writeFileSync("content/faqs.json", stringifyAsciiJson(faqs));

const byRoute = {};
for (const item of orderedAssignments) {
  (byRoute[item.route] ||= []).push(item.keyword);
}

const mapDoc = {
  generatedAt: new Date().toISOString(),
  sourceCsv: csvPath || "docs/redesign/semrush-patches",
  totalKeywords: orderedAssignments.length,
  mappedKeywords: orderedAssignments.length,
  patchedRouteCount: patchedRoutes.size,
  patchedRoutes: [...patchedRoutes].sort(),
  clusters: clusterCounts,
  assignments: orderedAssignments,
  byRoute,
};

mkdirSync(path.dirname(MAP_OUT), { recursive: true });
writeFileSync(MAP_OUT, JSON.stringify(mapDoc, null, 2) + "\n");

console.log(
  `Applied Semrush patches to ${patchedRoutes.size} routes (${orderedAssignments.length}/100 keywords verified). Wrote ${MAP_OUT}.`,
);
