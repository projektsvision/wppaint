import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const routes = JSON.parse(readFileSync("content/routes.json", "utf8"));
const normalize = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\b(painters?|painting|painted)\b/g, "paint")
    .replace(/\b(costs?|prices?|pricing)\b/g, "cost")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter(
      (x) =>
        x.length > 2 &&
        ![
          "the",
          "for",
          "and",
          "how",
          "our",
          "near",
          "are",
          "your",
          "with",
          "from",
        ].includes(x),
    )
    .map((x) => x.replace(/s$/, ""));
const review = [];
for (const r of routes) {
  const html = readFileSync("dist/site" + r.path + "index.html", "utf8");
  const main = html
    .match(/<main[^>]*>([\s\S]*?)<\/main>/)[1]
    .replace(/<[^>]+>/g, " ")
    .replaceAll("&amp;", "&");
  const title = html.match(/<title>(.*?)<\/title>/)[1];
  const description = html.match(/name="description" content="([^"]+)"/)[1];
  const used = new Set(normalize(title + " " + main + " " + description));
  const terms = [...new Set(normalize(r.primary))];
  const remaining = terms.filter((x) => !used.has(x));
  assert(main.includes(r.h1));
  review.push({
    path: r.path,
    primary: r.primary,
    secondary: r.secondary,
    h1: r.h1,
    title,
    description,
    remaining,
  });
}
mkdirSync("docs/qa/phase-6", { recursive: true });
writeFileSync("docs/qa/phase-6/search.json", JSON.stringify(review, null, 2));
console.log(
  review.length,
  "page mappings. Terms to inspect",
  review
    .filter((x) => x.remaining.length)
    .map((r) => r.path + " " + r.remaining.join(", ")),
);
