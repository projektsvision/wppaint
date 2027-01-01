import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
process.env.WP_DATA = "tmp/check-" + randomUUID();
process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";
const { server } = await import("../dist/server.js");
const { db } = await import("../dist/store.js");
const { chromium } = await import("playwright");
const b = await chromium.launch();
const dir = "docs/qa/phase-6/states/";
mkdirSync(dir, { recursive: true });
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;
const events = [];
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const shot = (name) => p.screenshot({ path: dir + name + ".png" });
  const c = await p.context().newCDPSession(p);
  await c.send("Network.enable");
  await c.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: 180000,
    uploadThroughput: 100000,
  });
  await p.goto(base, { waitUntil: "domcontentloaded" });
  await shot("slow");
  await p.waitForLoadState("load");
  await c.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  await p.route("**/assets/*.webp", (r) => r.abort());
  await p.reload();
  await p.locator(".missing").first().waitFor();
  await shot("photo-error");
  await p.unroute("**/assets/*.webp");
  assert.equal((await p.goto(base + "/missing/")).status(), 404);
  await shot("404");
  await p.exposeFunction("metric", (event) => events.push(event));
  await p.addInitScript(() => {
    window.westPacificMetrics = { consent: false, send: window.metric };
  });
  await p.goto(base + "/free-estimate/?utm_term=test%40example.com");
  await p.click("#next");
  assert.equal(events.length, 0);
  await p.evaluate(() => (window.westPacificMetrics.consent = true));
  await p.click("#next");
  await p.click("[value=home]");
  await p.click("[value=Exterior]");
  await p.click("#next");
  await p.fill("[name=scope]", "Synthetic scope");
  let release;
  const hold = new Promise((resolve) => {
    release = resolve;
  });
  await p.route(
    "**/api/photos",
    async (route) => {
      await hold;
      await route.continue();
    },
    { times: 1 },
  );
  await p.setInputFiles("#photos", "assets/room.webp");
  await p.getByText("Cancel", { exact: true }).waitFor();
  await p.locator("#uploads").scrollIntoViewIfNeeded();
  await shot("uploading");
  await p.getByText("Cancel", { exact: true }).click();
  release();
  await p.setInputFiles("#photos", "assets/room.webp");
  await p.getByText(/Attached/).waitFor();
  await p.getByText("Remove", { exact: true }).click();
  await p.click("#next");
  await p.fill("[name=city]", "Vista");
  await p.fill("[name=zip]", "92083");
  await p.click("#next");
  await p.fill("[name=name]", "Fixture");
  await p.fill("[name=phone]", "7605550111");
  await p.click("[name=consent]");
  await p.click("#next");
  db.exec("PRAGMA query_only=ON");
  await p.click("#next");
  await p.getByText(/Unable to save/).waitFor();
  await shot("storage-error");
  db.exec("PRAGMA query_only=OFF");
  let resume;
  const pending = new Promise((resolve) => {
    resume = resolve;
  });
  await p.route(
    "**/api/estimates",
    async (route) => {
      await pending;
      await route.continue();
    },
    { times: 1 },
  );
  await p.click("#next");
  await p.getByText("Sending…").waitFor();
  await shot("sending");
  resume();
  await p.getByText("Request saved").waitFor();
  assert.equal(db.prepare("SELECT count(*) AS n FROM outbox").get().n, 1);
  assert(events.some((e) => e.event === "estimate_validation_error"));
  assert(
    events.every(
      (e) =>
        e.path === "/free-estimate/" &&
        Object.keys(e).every((k) => ["path", "event", "step"].includes(k)),
    ),
  );
  const backup = process.env.WP_DATA + "/restore.sqlite";
  db.prepare("VACUUM INTO ?").run(backup);
  const copy = new DatabaseSync(backup);
  assert.equal(
    copy.prepare("PRAGMA integrity_check").get().integrity_check,
    "ok",
  );
  assert.equal(copy.prepare("SELECT count(*) AS n FROM leads").get().n, 1);
  copy.exec("BEGIN; ALTER TABLE leads ADD COLUMN test TEXT; ROLLBACK;");
  assert(
    !copy
      .prepare("PRAGMA table_info(leads)")
      .all()
      .some((r) => r.name === "test"),
  );
  copy.close();
  const plain = await b.newPage({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 700 },
  });
  for (const path of [
    "/",
    "/projects/",
    "/free-estimate/",
    "/tools/painting-cost-calculator/",
  ]) {
    await plain.goto(base + path);
    assert(await plain.locator('header [href^="tel:"]:visible').count());
  }
  writeFileSync(
    dir + "results.json",
    JSON.stringify(
      {
        events,
        durable: 1,
        backup: "integrity, restored count and transaction rollback passed",
        noScript: "phone reachable",
      },
      null,
      2,
    ),
  );
  console.log("Recovery, sandbox analytics and isolated restore passed.");
} finally {
  await b.close();
  server.close();
  db.close();
}
