// Run after npm run build:vercel with WP_DATABASE_URL unset.
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import hosted from "../api/[endpoint].js";
process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";
const { chromium } = await import("playwright");
assert(!process.env.WP_DATABASE_URL);
const server = createServer((req, res) => {
  if (req.url.startsWith("/api/")) return hosted(req, res);
  const url = new URL(req.url, "http://localhost");
  const path = url.pathname;
  if (!/^\/[a-z0-9/.-]*$/.test(path) || path.includes(".."))
    return res.writeHead(404).end();
  try {
    const file = readFileSync(
      "dist/site" + path + (path.endsWith("/") ? "index.html" : ""),
    );
    res.setHeader(
      "content-type",
      path.endsWith(".js")
        ? "text/javascript"
        : path.endsWith(".css")
          ? "text/css"
          : path.endsWith("/")
            ? "text/html; charset=utf-8"
            : "application/octet-stream",
    );
    res.end(file);
  } catch {
    res.writeHead(404).end();
  }
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch();
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(5000);
  const failures = [];
  p.on("pageerror", (e) => failures.push(e.message));
  p.on("request", (r) => {
    if (r.method() !== "GET") failures.push("Unexpected request " + r.method());
  });
  // Stop before handing a message to any external mail application.
  await p.route("**/form.js", async (r) => {
    const response = await r.fetch();
    const body = (await response.text()).replace(
      /location\.href\s*=\s*"mailto:/,
      'window.testMail = "mailto:',
    );
    assert(body.includes("window.testMail"));
    await r.fulfill({ response, body });
  });
  for (const path of ["/free-estimate/", "/contact/"]) {
    await p.goto(base + path);
    await p.locator("#inquiry[data-mode=email]").waitFor();
    if (path === "/free-estimate/") {
      await p.check("[value=home]");
      await p.check("[value=Interior]");
      await p.click("#next");
      await p.fill("[name=scope]", "Bedroom & hall");
      assert.equal(await p.locator("#photos").count(), 0);
      await p.click("#next");
      await p.fill("[name=city]", "Vista");
      await p.fill("[name=zip]", "92083");
      await p.getByText(/Vista is on/).waitFor();
      await p.click("#next");
    } else await p.check("[value=Exterior]");
    await p.fill("[name=name]", "Site Test");
    await p.fill("[name=phone]", "7605550110");
    await p.check("[name=consent]");
    if (path === "/free-estimate/") await p.click("#next");
    await p.getByRole("button", { name: "Open email app" }).click();
    const text = await p.inputValue("#notice textarea");
    const link = new URL(await p.evaluate(() => window.testMail));
    assert.equal(link.protocol, "mailto:");
    assert.equal(link.pathname, "info@wppaint.com");
    assert.equal(link.searchParams.get("body"), text.replaceAll("\n", "\r\n"));
    assert(text.includes("Site Test") && text.includes("7605550110"));
    if (path === "/free-estimate/") assert(text.includes("Bedroom & hall"));
    assert.equal(await p.getByText("Request saved").count(), 0);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth === innerWidth,
      ),
    );
  }
  await p.goto(base + "/tools/paint-sheen-selector/");
  await p.locator("#transfer").waitFor();
  await p.click("#transfer");
  await p.locator("#inquiry[data-mode=email]").waitFor();
  assert(((await p.textContent("#context")) || "").trim().length > 5);
  assert.deepEqual(failures, []);
  assert.equal(
    (await (await fetch(base + "/api/pricing")).json()).status,
    "unavailable",
  );
  assert.equal(
    (
      await fetch(base + "/api/estimates", {
        method: "POST",
        headers: { origin: base.replace("http:", "https:"), "x-wp-form": "1" },
      })
    ).status,
    503,
  );
  console.log(
    "Both email drafts, copy fallback, ZIP, disabled rates and unsaved request response verified. No mail sent.",
  );
} finally {
  await browser.close();
  server.close();
}
