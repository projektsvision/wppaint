import assert from "node:assert/strict";
import { server } from "../dist/server.js";
import { once } from "node:events";
import { writeFileSync, readFileSync, mkdirSync } from "node:fs";
const routes = JSON.parse(readFileSync("content/routes.json"));
const paths = routes.map((r) => r.path);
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
  texts = {};
const get = (path) => fetch(base + path, { redirect: "manual" });
try {
  assert.equal(paths.length, 64);
  for (const path of paths) {
    const res = await get(path);
    const body = await res.text();
    function check(test, message) {
      if (!test) audit.issues.push([path, message]);
    }
    check(res.status === 200, "wrong status");
    check((body.match(/<h1[ >]/g) || []).length === 1, "H1");
    check(
      res.headers.get("x-robots-tag")?.includes("noindex"),
      "draft indexing",
    );
    check(
      body.includes('rel="canonical" href="https://wppaint.com' + path + '"'),
      "canonical",
    );
    check(body.includes('property="og:image"'), "Open Graph");
    const title = body.match(/<title>(.*?)<\/title>/)?.[1];
    const summary = body.match(/name="description" content="([^"]+)"/)?.[1];
    check(title && !titles.has(title), "missing or repeated title");
    check(
      summary && !summaries.has(summary),
      "missing or repeated description",
    );
    titles.add(title);
    summaries.add(summary);
    const graphData = JSON.parse(body.match(/ld\+json">([^<]*)<\/script>/)[1]);
    check(
      graphData["@context"] === "https://schema.org" &&
        graphData["@graph"].length > 0,
      "structured data",
    );
    check(
      !/lorem ipsum|\bundefined\b|\[object Object\]|\bNaN\b/i.test(body),
      "leaked placeholder",
    );
    graph[path] = [];
    for (const [, url] of body.matchAll(/(?:href|src|srcset)="([^"]+)"/g)) {
      if (url.startsWith("#"))
        check(
          body.includes('id="' + url.slice(1) + '"'),
          "missing fragment " + url,
        );
      if (!url.startsWith("/")) continue;
      for (const item of url.split(", ")) {
        const link = item.split(/[ ?#]/)[0];
        if (link.endsWith("/")) {
          check(paths.includes(link), "missing " + link);
          graph[path].push(link);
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
      if (similarity > 0.7) audit.similar.push({ path, other, similarity });
    }
    texts[path] = terms;
    audit.drafts++;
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
  ]) {
    const res = await get(from);
    assert.equal(res.status, 301);
    assert.equal(res.headers.get("location"), to);
    assert.equal((await get(to)).status, 200);
  }
  assert.equal((await get("/missing/")).status, 404);
  assert.equal((await get("/.private/data.sqlite")).status, 404);
  assert(!(await (await get("/sitemap.xml")).text()).includes("<loc>"));
  assert((await (await get("/robots.txt")).text()).includes("Disallow: /"));
  mkdirSync("docs/qa/" + (process.argv[2] || "phase-3"), { recursive: true });
  writeFileSync(
    "docs/qa/" + (process.argv[2] || "phase-3") + "/crawl.json",
    JSON.stringify(audit, null, 2),
  );
  console.log(audit);
  assert.deepEqual(audit.issues, []);
  assert.deepEqual(audit.orphan, []);
} finally {
  server.close();
}
