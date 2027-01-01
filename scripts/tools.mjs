import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { calculate, models } from "../dist/math.js";
import { readBook } from "../dist/pricing.js";

process.env.WP_DATA = "tmp/tools-" + randomUUID();
if (
  (await import("node:fs")).existsSync(
    "node_modules/playwright-core/.local-browsers",
  )
)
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
const prodInterior = calculate("Interior", defaults("Interior"));
assert(!prodInterior.result.includes("$") && !prodInterior.note.includes("$"));
log.push(
  "Bounds, round-up, net area, modifiers, minimum, counts, manual review, preview version and production gate passed.",
);

server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;
const axeSrc = readFileSync("node_modules/axe-core/axe.min.js", "utf8");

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
          width === 390
            ? p.locator(s).first().tap()
            : p.locator(s).first().click();

        async function shot(name) {
          if (engine !== "chromium") return;
          await p.evaluate(() => document.fonts.ready);
          assert(
            await p.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
            name + " width",
          );
          await p.screenshot({
            path: dir + width + "-" + name + ".png",
            fullPage: true,
          });
          await p.evaluate(axeSrc);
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

        // 1. Main painting cost calculator (all 5 project branches + #resetTool)
        await go("painting-cost-calculator");
        for (const k of [
          "Exterior",
          "Cabinets",
          "Commercial",
          "HOA",
          "Interior",
        ]) {
          await p.selectOption("[name=kind]", k);
          await click("#planner button.cta");
          await p.locator("#transfer").waitFor();
          assert.equal(await p.textContent("#answer"), run(k).result);
          await shot(k);
        }

        // Verify #resetTool restores defaults on cost calculator
        await p.fill('[name="Length (ft)"]', "25");
        await click("#resetTool");
        assert.equal(await p.inputValue('[name="Length (ft)"]'), "14");
        assert.match(
          (await p.textContent("#toolStatus")) || "",
          /Inputs reset to defaults/i,
        );

        // Transfer into new 1-screen /free-estimate/?from=planner with #context-bar
        if (engine === "chromium") {
          await click("#planner button.cta");
          await p.locator("#transfer").waitFor();
          await click("#transfer");
          await p.locator("#context-bar:not([hidden])").waitFor();
          await p
            .locator("#context")
            .getByText(/Length/)
            .waitFor();
          assert(
            await p.locator('input[name="work"][value="Interior"]').isChecked(),
          );
          await p.fill("[name=name]", "Fixture");
          await p.fill("[name=phone]", "7605550111");
          await p.fill("[name=location]", "Vista 92083");
          await click("label.agree");
          await click("#submit");
          await p.getByText("Thanks, we received your request.").waitFor();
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
              website: "",
              idempotencyKey: randomUUID(),
              plan: { ...body.plan, low: 2 },
            }),
          });
          assert.equal(spoof.status, 400);
        }

        // Production mode: scope summary without invented dollars
        process.env.NODE_ENV = "production";
        assert.deepEqual(await (await fetch(base + "/api/pricing")).json(), {
          status: "unavailable",
        });
        await go("painting-cost-calculator");
        await click("#planner button.cta");
        await p.getByText(/request a written quote/i).waitFor();
        assert.equal(await p.textContent("#resultHeading"), "Scope summary");
        assert(!(await p.textContent("body")).includes("$"));
        await shot("disabled");
        process.env.NODE_ENV = "development";

        // 2. Paint quantity calculator + #resetTool
        await go("paint-quantity-calculator");
        await p.fill('[name="Wall openings (sq ft)"]', "18");
        await p.locator("[name=Coats]").press("Enter");
        await p.locator("#answer").getByText("3 gallons").waitFor();
        await shot("gallons");
        await click("#resetTool");
        assert.equal(await p.inputValue('[name="Wall openings (sq ft)"]'), "0");
        assert.match(
          (await p.textContent("#toolStatus")) || "",
          /Inputs reset to defaults/i,
        );

        // 3. Service area checker + #resetTool + #transfer to [name=location]
        await go("service-area-checker");
        await p.fill("[name=zip]", "92083");
        await click("#resetTool");
        assert.equal(await p.inputValue("[name=zip]"), "");
        for (const zip of ["92078", "10001", "92999", "92083"]) {
          await p.fill("[name=zip]", zip);
          await click("#planner button.cta");
          await p.locator("#transfer").waitFor();
          await shot("zip-" + zip);
        }
        await click("#transfer");
        await p.locator('#inquiry[data-ready="1"]').waitFor();
        assert.equal(await p.inputValue("[name=location]"), "Vista 92083");

        // 4. Color visualizer: URL pre-selection, non-drag Before/After buttons, 3 scenes, undo/reset/export/transfer
        await p.goto(
          base + "/tools/color-visualizer/?scene=Interior&color=Clay",
        );
        await p.locator("[data-color=Clay]:enabled").waitFor();
        assert.equal(await p.inputValue("[name=scene]"), "Interior");
        assert.equal(
          await p.locator("[data-color=Clay]").getAttribute("aria-pressed"),
          "true",
        );
        assert.match((await p.textContent("#sceneState")) || "", /Wall · Clay/);

        const pixels = () =>
          p
            .locator("canvas")
            .evaluate((c) => c.toDataURL().slice(-1000) + c.toDataURL().length);

        // Non-drag comparison preset buttons (WCAG 2.2)
        await click('[data-split="0"]');
        assert.equal(await p.inputValue("#split"), "0");
        assert.equal(
          await p.locator('[data-split="0"]').getAttribute("aria-pressed"),
          "true",
        );
        const origPreselectPixels = await pixels();
        await click('[data-split="50"]');
        assert.equal(await p.inputValue("#split"), "50");
        assert.equal(
          await p.locator('[data-split="50"]').getAttribute("aria-pressed"),
          "true",
        );
        await click('[data-split="100"]');
        assert.equal(await p.inputValue("#split"), "100");
        assert.equal(
          await p.locator('[data-split="100"]').getAttribute("aria-pressed"),
          "true",
        );
        assert.notEqual(await pixels(), origPreselectPixels);

        await go("color-visualizer");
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
          await click('[data-split="0"]');
          assert.equal(await pixels(), before);
          await click('[data-split="100"]');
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
        await p.locator("#context-bar:not([hidden])").waitFor();
        await p
          .locator("#context")
          .getByText(/Tall cabinets · Clay/)
          .waitFor();

        // 5. Projects gallery: category filter buttons + #resetFilter + comparison presets
        await p.goto(base + "/projects/");
        await p.getByText(/Window trim · Clay/).waitFor();
        await p.locator("#split").press("ArrowRight");
        assert.equal(await p.inputValue("#split"), "51");
        await click('[data-split="0"]');
        assert.equal(await p.inputValue("#split"), "0");
        await click('[data-split="50"]');
        assert.equal(await p.inputValue("#split"), "50");

        const allCount = await p
          .locator("#gallery .visual-links a:visible")
          .count();
        assert(allCount >= 6, `Expected >=6 gallery cards, got ${allCount}`);
        await click('[data-gallery-filter="interior"]');
        assert.equal(
          await p
            .locator('[data-gallery-filter="interior"]')
            .getAttribute("aria-pressed"),
          "true",
        );
        assert.equal(
          await p.locator("#gallery .visual-links a:visible").count(),
          1,
        );
        await shot("gallery");

        await click("#resetFilter");
        assert.equal(
          await p
            .locator('[data-gallery-filter="all"]')
            .getAttribute("aria-pressed"),
          "true",
        );
        assert.equal(
          await p.locator("#gallery .visual-links a:visible").count(),
          allCount,
        );
        assert.match(
          (await p.textContent("#galleryCount")) || "",
          /Filter reset/i,
        );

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
