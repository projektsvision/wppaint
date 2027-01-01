import { server } from "../dist/server.js";
import { once } from "node:events";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import sharp from "sharp";
import assert from "node:assert/strict";

if (
  (await import("node:fs")).existsSync(
    "node_modules/playwright-core/.local-browsers",
  )
)
  process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";
const { chromium, firefox, webkit } = await import("playwright");
const phase = process.argv[2] || "2";
const dir = "docs/qa/phase-" + phase + "/";
mkdirSync(dir + "captures", { recursive: true });

const routes = JSON.parse(readFileSync("content/routes.json", "utf8"));
const report = {
  sha: createHash("sha256")
    .update(readFileSync("dist/site/style.css"))
    .update(readFileSync("dist/site/ui.js"))
    .update(
      routes
        .map((r) => readFileSync("dist/site" + r.path + "index.html"))
        .join(""),
    )
    .digest("hex"),
  runs: [],
  errors: [],
};

server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;

const widths = {
  320: 700,
  360: 800,
  390: 844,
  430: 932,
  768: 1024,
  1024: 768,
  1280: 800,
  1440: 900,
  1920: 1080,
};

const axeSrc = readFileSync("node_modules/axe-core/axe.min.js", "utf8");

async function check(browser, engine, route, w) {
  const h = widths[w];
  const page = await browser.newPage({
    viewport: { width: w, height: h },
    hasTouch: w < 800,
    reducedMotion: engine === "chromium" ? "reduce" : "no-preference",
  });
  const name =
    (route.path.slice(1, -1).replaceAll("/", "-") || "home") +
    "--" +
    w +
    "x" +
    h;
  page.setDefaultTimeout(20000);
  const run = {
    engine,
    version: browser.version(),
    name,
    path: route.path,
    screens: [],
  };
  const primary = [390, 1440].includes(w);
  const save = async (state, fullPage = false) => {
    const file = name + "--" + state + ".png";
    await page.screenshot({
      path: dir + "captures/" + file,
      fullPage,
      animations: "disabled",
    });
    run.screens.push(file);
  };
  try {
    await page.clock.setFixedTime(new Date("2026-12-31T12:00:00Z"));
    page.on("pageerror", (e) => report.errors.push([name, e.message]));
    page.on("response", (r) => {
      if (r.status() >= 400 || !r.url().startsWith(base + "/"))
        report.errors.push([name, r.status(), r.url()]);
    });
    await page.goto(base + route.path);
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.images].map((i) => {
          i.loading = "eager";
          return i.decode().catch(() => {});
        }),
      );
    });
    assert.equal(await page.locator("h1").count(), 1);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow",
    );
    const logo = await page.locator(".logo img").boundingBox();
    assert(
      logo &&
        logo.y >= logo.height / 2 - 0.5 &&
        logo.x >= logo.height / 2 - 0.5,
      "logo space",
    );
    if (engine === "chromium") {
      await save("full", true);
      if (primary) await save("fold");
      if (primary || w === 320) {
        await page.evaluate(axeSrc);
        run.axe = await page.evaluate(async () =>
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
          ).violations.map((v) => [
            v.id,
            v.nodes.slice(0, 2).map((n) => n.target),
          ]),
        );
        if (run.axe.length) report.errors.push([name, run.axe]);
      }
    }

    if (route.path === "/") {
      // CTA above the fold at 390x844 and 1440x900
      if (primary) {
        const cta = await page
          .locator(".hero .cta, .actions .cta")
          .first()
          .boundingBox();
        assert(cta && cta.y + cta.height <= h, "CTA below fold");
      }

      // Skip link focus
      await page.keyboard.press("Tab");
      if (engine === "chromium")
        assert(await page.locator(".skip:focus").count());

      // Mobile drawer + #tools-btn / #tools-panel disclosure (Enter + Escape focus return)
      if (w < 1160) {
        await page.locator("#menu").focus();
        await page.keyboard.press("Enter");
        assert.equal(
          await page.locator("#menu").getAttribute("aria-expanded"),
          "true",
        );
        assert(await page.locator("nav#navigation").isVisible());
        if (engine === "chromium" && primary) await save("menu");
      }
      await page.locator("#tools-btn").focus();
      await page.keyboard.press("Enter");
      assert.equal(
        await page.locator("#tools-btn").getAttribute("aria-expanded"),
        "true",
      );
      assert(await page.locator("#tools-panel").isVisible());
      if (engine === "chromium" && primary) await save("tools");

      await page.keyboard.press("Escape");
      assert.equal(
        await page.locator("#tools-btn").getAttribute("aria-expanded"),
        "false",
      );
      assert(await page.locator("#tools-panel").isHidden());
      assert(
        await page.locator("#tools-btn:focus").count(),
        "Escape must return focus to #tools-btn",
      );

      if (w < 1160) {
        await page.keyboard.press("Escape");
        assert.equal(
          await page.locator("#menu").getAttribute("aria-expanded"),
          "false",
        );
        assert(
          await page.locator("#menu:focus").count(),
          "Escape must return focus to #menu",
        );
      }

      // Band 5 daylight swatch swap
      const claySwatch = page.locator('[data-daylight-swatch="clay"]');
      await claySwatch.scrollIntoViewIfNeeded();
      if (w < 800) await claySwatch.tap();
      else await claySwatch.click();
      assert.equal(await claySwatch.getAttribute("aria-pressed"), "true");
      assert.match(
        (await page.locator("[data-daylight-link]").getAttribute("href")) || "",
        /color=Clay/,
      );
      await page.locator("[data-daylight-picture] img").evaluate(async (el) => {
        el.loading = "eager";
        await el.decode().catch(() => {});
      });
      await page.locator(".daylight-frame").scrollIntoViewIfNeeded();
      if (engine === "chromium" && primary) await save("daylight");

      // Band 8 inline ZIP checker on /
      const zipForm = page.locator("form[data-zip-checker]").first();
      await zipForm.scrollIntoViewIfNeeded();
      await zipForm.locator('input[name="zip"]').fill("92083");
      const zipBtn = zipForm.locator('button[type="submit"]');
      if (w < 800) await zipBtn.tap();
      else await zipBtn.click();
      await zipForm.locator("[data-zip-status]").getByText(/Vista/i).waitFor();
      assert.match(
        (await zipForm.locator("[data-zip-link]").getAttribute("href")) || "",
        /\/free-estimate\/\?from=planner/,
      );

      // #budget deep link reveals cost FAQ
      const budgetLink = page.locator('a[href="#budget"]').first();
      if ((await budgetLink.count()) && (await budgetLink.isVisible())) {
        await budgetLink.click();
      } else {
        await page.evaluate(() => {
          location.hash = "#budget";
        });
      }
      await page.locator("#budget[open]").waitFor();

      if (w === 390) {
        await page.evaluate(() => {
          if (document.activeElement instanceof HTMLElement)
            document.activeElement.blur();
        });
        await page.locator(".dock:not([hidden])").waitFor();
        if (engine === "chromium") await save("scrolled");
      }
    }
  } catch (e) {
    report.errors.push([engine, name, e.stack.slice(0, 430)]);
  } finally {
    report.runs.push(run);
    await page.close();
  }
}

try {
  for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
    const b = await engine.launch();
    try {
      const tasks = [];
      for (const route of phase === "2" || name !== "chromium"
        ? [routes[0]]
        : routes) {
        const screens =
          name !== "chromium"
            ? [390, 1440]
            : route.path === "/"
              ? Object.keys(widths).map(Number)
              : [
                    "/free-estimate/",
                    "/contact/",
                    "/services/cabinet-refinishing/",
                    "/services/interior-painting/",
                    "/service-areas/vista/",
                    "/projects/interior-home-repaint/",
                    "/resources/interior-painting-cost/",
                    "/privacy-policy/",
                    "/services/",
                  ].includes(route.path) || route.group === "tools"
                ? [320, 390, 768, 1440]
                : [390, 1440];
        for (const w of screens) tasks.push(() => check(b, name, route, w));
      }
      while (tasks.length)
        await Promise.all(tasks.splice(0, 4).map((f) => f()));
    } finally {
      await b.close();
    }
  }
} finally {
  server.close();
}

writeFileSync(dir + "results.json", JSON.stringify(report, null, 2));
const files = report.runs.flatMap((r) => r.screens);
writeFileSync(
  dir + "index.html",
  '<!doctype html><html lang="en"><title>Phase ' +
    phase +
    " captures</title><h1>Phase " +
    phase +
    " renders</h1>" +
    files
      .map(
        (f) =>
          '<a style="display:inline-grid;margin:8px;font:14px system-ui" href="captures/' +
          f +
          '"><img width="280" height="310" style="object-fit:contain" loading="lazy" alt="" src="captures/' +
          f +
          '">' +
          f +
          "</a>",
      )
      .join("") +
    "</html>",
);

const sheets = files.filter((f) => f.endsWith("full.png"));
for (let i = 0; i < sheets.length; i += 20) {
  const cells = await Promise.all(
    sheets.slice(i, i + 20).map(async (f, j) => ({
      input: await sharp(dir + "captures/" + f)
        .resize(240, 320, { fit: "contain", background: "#ddd" })
        .png()
        .toBuffer(),
      left: (j % 5) * 242,
      top: Math.floor(j / 5) * 322,
    })),
  );
  await sharp({
    create: {
      width: 1210,
      height: Math.ceil(cells.length / 5) * 322,
      channels: 3,
      background: "#999",
    },
  })
    .composite(cells)
    .jpeg({ quality: 90 })
    .toFile(dir + "sheet-" + i / 20 + ".jpg");
}
console.log(
  report.runs.length,
  files.length,
  JSON.stringify(report.errors.slice(0, 8)),
);
process.exitCode = Number(report.errors.length > 0);
