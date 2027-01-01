import { readFileSync, writeFileSync, mkdirSync, cpSync } from "node:fs";
import { routes, meta, content, planningLinks } from "./pages.js";
import assert from "node:assert/strict";
import { layout, homepage } from "./layout.js";
import { estimate } from "./forms.js";
for (const key of ["path", "primary", "h1"] as const)
  assert.equal(new Set(routes.map((r) => r[key])).size, 64);
const root = "dist/site";
mkdirSync(root, { recursive: true });
cpSync("prototype/assets", root + "/assets", { recursive: true });
cpSync("assets", root + "/assets", { recursive: true });
writeFileSync(
  root + "/style.css",
  ["style", "content", "forms", "tools"]
    .map((f) => readFileSync("src/" + f + ".css", "utf8"))
    .join("\n"),
);
for (const f of ["math", "studio", "tools", "events"])
  cpSync("dist/" + f + ".js", root + "/" + f + ".js");
cpSync("dist/form.js", root + "/form.js");
cpSync("dist/ui.js", root + "/ui.js");
for (const route of routes) {
  const { path, h1 } = route;
  const form = path === "/free-estimate/";
  const body = form
    ? estimate
    : path === "/"
      ? homepage(h1) + planningLinks()
      : content(route);
  const { title, head } = meta(route);
  mkdirSync(root + path, { recursive: true });
  writeFileSync(root + path + "index.html", layout(title, body, form, head));
}
writeFileSync(
  root + "/404.html",
  layout(
    "Page not found",
    '<div class="wrap prose"><h1>Page not found</h1><p>Check the address or return to the home page.</p><a href="/">Return home</a></div>',
  ),
);
writeFileSync(root + "/robots.txt", "User-agent: *\nDisallow: /\n");
writeFileSync(
  root + "/sitemap.xml",
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>',
);
console.log("64 private drafts. No public pages.");
