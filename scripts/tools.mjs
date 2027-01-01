import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { calculate, models } from "../dist/math.js";
import { readBook } from "../dist/pricing.js";
process.env.WP_DATA = "tmp/tools-" + randomUUID();
process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";
const { chromium, firefox, webkit } = await import("playwright");
const { server } = await import("../dist/server.js");
const { db } = await import("../dist/store.js");
const dir = "docs/qa/phase-5/";
mkdirSync(dir, { recursive: true });
const log = [];
const defaults = (k) =>
  Object.fromEntries(
    models[k].map((f) => [f[0], String(f.length === 2 ? f[1][0] : f[3])]),
  );
process.env.WP_PRICES = "preview";
process.env.NODE_ENV = "production";
assert.equal(readBook(), undefined);
process.env.NODE_ENV = "development";
const book = readBook();
assert.equal(book.version, "preview-1");
const run = (k, replace = {}) =>
  calculate(k, { ...defaults(k), ...replace }, book);
for (const val of ["0", "", "-1", "999999999999", "2.52", "NaN"])
  assert.throws(() => run("Interior", { "Length (ft)": val }));
for (const val of ["0", "5", "1.5"])
  assert.throws(() => run("Exterior", { Coats: val }));
assert.throws(() => run("Cabinets", { Doors: "0", Drawers: "0" }));
assert.throws(() => run("Quantity", { "Wall openings (sq ft)": "999" }));
assert.throws(() => run("Quantity", { "Coverage (sq ft per gallon)": "0" }));
assert.equal(
  run("Quantity", { "Wall openings (sq ft)": "18" }).result,
  "3 gallons",
);
assert.equal(run("Quantity", { Surface: "Ceiling" }).result, "1 gallon");
assert.equal(run("Interior", { "Length (ft)": "14.5" }).low, 1150);
assert.equal(run("Interior").high, 1850);
assert.equal(run("Exterior").low, 5850);
assert.equal(run("Cabinets").low, 1750);
assert.equal(run("Cabinets", { Doors: "1", Drawers: "0" }).low, 650);
assert(run("Cabinets", { Doors: "20" }).low > run("Cabinets").low);
assert(
  run("Interior", { Surfaces: "Walls + ceiling + baseboards" }).low >
    run("Interior").low,
);
assert.equal(run("Commercial").low, undefined);
log.push(
  "Bounds, round-up, net area, modifiers, minimum, counts, manual review, preview version and production gate passed.",
);
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;
try {
  for (const [engine, launcher] of Object.entries({
    chromium,
    firefox,
    webkit,
  })) {
    if (process.argv[2] && process.argv[2] !== engine) continue;
    const b = await launcher.launch();
    try {
      for (const width of [390, 1440]) {
        const p = await b.newPage({
          viewport: { width, height: width === 390 ? 844 : 900 },
          hasTouch: width === 390,
          acceptDownloads: true,
        });
        p.setDefaultTimeout(15000);
        const errors = [];
        p.on("pageerror", (e) => errors.push(e.message));
        const go = (slug) => p.goto(base + "/tools/" + slug + "/");
        const click = (s) =>
          width === 390 ? p.locator(s).tap() : p.locator(s).click();
        async function shot(name) {
          if (engine !== "chromium") return;
          await p.evaluate(() => document.fonts.ready);
          assert(
            await p.evaluate(
              () => innerWidth === document.documentElement.scrollWidth,
            ),
            name + " width",
          );
          await p.screenshot({
            path: dir + width + "-" + name + ".png",
            fullPage: true,
          });
          await p.evaluate(
            readFileSync("node_modules/axe-core/axe.min.js", "utf8"),
          );
          const issues = await p.evaluate(async () =>
            (
              await window.axe.run(document, {
                runOnly: {
                  type: "tag",
                  values: [
                    "wcag2a",
                    "wcag2aa",
                    "wcag21a",
                    "wcag21aa",
                    "wcag22aa",
                  ],
                },
              })
            ).violations.map((x) => [x.id, x.nodes.map((n) => n.target)]),
          );
          assert.deepEqual(issues, []);
        }
        await go("painting-cost-calculator");
        for (const k of [
          "Exterior",
          "Cabinets",
          "Commercial",
          "HOA",
          "Interior",
        ]) {
          await p.selectOption("[name=kind]", k);
          await click("#planner button");
          await p.locator("#transfer").waitFor();
          assert.equal(await p.textContent("#answer"), run(k).result);
          await shot(k);
        }
        if (engine === "chromium") {
          await click("#transfer");
          await p
            .locator("#context")
            .getByText(/Length/)
            .waitFor();
          await click("#next");
          assert.match(await p.inputValue("[name=scope]"), /Interior/);
          await click("#next");
          await p.fill("[name=city]", "Vista");
          await p.fill("[name=zip]", "92083");
          await click("#next");
          await p.fill("[name=name]", "Fixture");
          await p.fill("[name=phone]", "7605550111");
          await click("[name=consent]");
          await click("#next");
          assert.match(await p.textContent("#review"), /Length/);
          await click("#next");
          await p.getByText("Request saved").waitFor();
          const stored = JSON.parse(
            db.prepare("SELECT payload FROM leads ORDER BY rowid DESC").get()
              .payload,
          );
          assert.equal(stored.calculation.low, run("Interior").low);
          assert.equal(stored.calculation.version, book.version);
          const { calculation, consentVersion, consentScope, ...body } = stored;
          const spoof = await fetch(base + "/api/estimates", {
            method: "POST",
            headers: {
              Origin: base,
              "X-WP-Form": "1",
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              ...body,
              idempotencyKey: randomUUID(),
              plan: { ...body.plan, low: 2 },
            }),
          });
          assert.equal(spoof.status, 400);
        }
        process.env.NODE_ENV = "production";
        assert.deepEqual(await (await fetch(base + "/api/pricing")).json(), {
          status: "unavailable",
        });
        await go("painting-cost-calculator");
        await click("#planner button");
        await p.getByText("Request a written quote").waitFor();
        assert(!(await p.textContent("body")).includes("$"));
        await shot("disabled");
        process.env.NODE_ENV = "development";
        await go("paint-quantity-calculator");
        await p.fill('[name="Wall openings (sq ft)"]', "18");
        await p.locator("[name=Coats]").press("Enter");
        await p.locator("#answer").getByText("3 gallons").waitFor();
        await shot("gallons");
        await go("service-area-checker");
        for (const zip of ["92078", "10001", "92999", "92083"]) {
          await p.fill("[name=zip]", zip);
          await click("#planner button");
          await p.locator("#transfer").waitFor();
          await shot("zip-" + zip);
        }
        await click("#transfer");
        await p.locator("form").waitFor();
        assert.equal(await p.inputValue("[name=city]"), "Vista");
        assert.equal(await p.inputValue("[name=zip]"), "92083");
        await go("color-visualizer");
        const pixels = () =>
          p
            .locator("canvas")
            .evaluate((c) => c.toDataURL().slice(-1000) + c.toDataURL().length);
        for (const scene of ["Interior", "Exterior", "Cabinets"]) {
          if (scene !== "Interior") await p.selectOption("[name=scene]", scene);
          await p.locator("[data-color=Clay]:enabled").waitFor();
          const before = await pixels();
          await click("[data-color=Clay]");
          const after = await pixels();
          assert.notEqual(after, before);
          await p.selectOption("#surface", { index: 1 });
          await click("[data-color=Lagoon]");
          assert.notEqual(await pixels(), after);
          await shot("color-" + scene);
          await p.locator("#split").press("Home");
          assert.equal(await pixels(), before);
          await p.locator("#split").press("End");
          await click("#undo");
          assert.equal(await pixels(), after);
          await click("#resetScene");
          assert.equal(await pixels(), before);
        }
        await shot("reset");
        await click("[data-color=Clay]");
        const download = p.waitForEvent("download");
        await click("#save");
        assert.match((await download).suggestedFilename(), /Clay/);
        await click("#transfer");
        await p.getByText(/Tall cabinets · Clay/).waitFor();
        await p.goto(base + "/projects/");
        await p.getByText(/Window trim · Clay/).waitFor();
        await p.locator("#split").press("ArrowRight");
        assert.equal(await p.inputValue("#split"), "51");
        await p.selectOption("[name=filter]", "Interior");
        assert.equal(
          await p.locator("#gallery .visual-links a:visible").count(),
          1,
        );
        await shot("gallery");
        await p.selectOption("[name=location]", { index: 1 });
        assert(await p.locator("#empty").isVisible());
        assert.deepEqual(errors, []);
        log.push(engine + " " + width + " tools passed");
        console.log(log.at(-1));
        await p.close();
      }
    } finally {
      await b.close();
    }
  }
  if (!process.argv[2])
    writeFileSync(dir + "results.json", JSON.stringify(log, null, 2));
} finally {
  server.close();
  db.close();
}
