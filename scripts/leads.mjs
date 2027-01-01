import { once } from "node:events";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

process.env.WP_DATA = "tmp/test-" + randomUUID();
if (
  (await import("node:fs")).existsSync(
    "node_modules/playwright-core/.local-browsers",
  )
)
  process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";

const { server } = await import("../dist/server.js");
const { db, expirePhotos, deliver } = await import("../dist/store.js");
const { chromium, firefox, webkit } = await import("playwright");

const dir = "docs/qa/phase-4/";
mkdirSync(dir, { recursive: true });

server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;

const record = [];
const sample = readFileSync("prototype/assets/home-760.webp");
const headers = {
  Origin: base,
  "X-WP-Form": "1",
  "Content-Type": "application/json",
};
const post = (body, extra = {}) =>
  fetch(base + "/api/estimates", {
    method: "POST",
    headers: { ...headers, ...extra },
    body: JSON.stringify(body),
  });

const fixture = {
  idempotencyKey: randomUUID(),
  kind: "estimate",
  property: "home",
  name: "Test Only",
  contactMethod: "email",
  email: "test@example.com",
  services: ["Interior"],
  location: "Vista 92083",
  notes: "",
  source: "/",
  website: "",
  consent: true,
};

let expectedLeads = 0;

try {
  // 1. Coverage API checks
  for (const [zip, status] of Object.entries({
    92083: "candidate",
    92078: "shared",
    92999: "review",
    10001: "outside",
  })) {
    assert.equal(
      (await (await fetch(base + "/api/coverage?zip=" + zip)).json()).status,
      status,
    );
  }
  assert.equal((await fetch(base + "/api/coverage?zip=x")).status, 400);
  record.push(
    "Draft candidate, shared, unknown, outside and malformed ZIP passed.",
  );

  // 2. Concurrent dedupe, 409 conflict, validation, callback, origin & photo expiry
  const responses = await Promise.all([post(fixture), post(fixture)]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 201]);
  const ids = await Promise.all(responses.map((r) => r.json()));
  assert.equal(ids[0].leadId, ids[1].leadId);
  expectedLeads++;
  assert.equal(
    db.prepare("SELECT count(*) as n FROM leads").get().n,
    expectedLeads,
  );
  assert.equal((await post({ ...fixture, name: "Changed" })).status, 409);
  assert.equal((await post({ ...fixture, price: 1 })).status, 400);
  assert.equal(
    (await post({ ...fixture, idempotencyKey: randomUUID(), services: [] }))
      .status,
    400,
  );
  assert.equal(
    (
      await post({
        ...fixture,
        idempotencyKey: randomUUID(),
        request: "visit",
      })
    ).status,
    400,
  );
  assert.equal(
    (await post({ ...fixture, idempotencyKey: randomUUID(), consent: false }))
      .status,
    400,
  );
  assert.equal(
    (await post(fixture, { Origin: "https://example.org" })).status,
    403,
  );
  assert.equal((await fetch(base + "/api/estimates")).status, 404);
  assert.equal((await fetch(base + "/api/photos")).status, 404);

  // Callback API accepts phone without requiring services[]
  const cbApi = await post({
    idempotencyKey: randomUUID(),
    kind: "callback",
    name: "Callback API Test",
    contactMethod: "phone",
    phone: "(760) 555-0140",
    notes: "Call afternoon",
    source: "/contact/",
    website: "",
    consent: true,
  });
  assert.equal(cbApi.status, 201);
  expectedLeads++;

  const upload = (body) =>
    fetch(base + "/api/photos", {
      method: "POST",
      headers: { ...headers, "Content-Type": "image/webp" },
      body,
    });
  assert.equal((await upload("invalid")).status, 400);
  const photo = (await (await upload(sample)).json()).photoId;
  assert(photo);
  db.prepare("UPDATE photos SET expires=0").run();
  expirePhotos();
  assert.equal(
    (await post({ ...fixture, idempotencyKey: randomUUID(), photos: [photo] }))
      .status,
    400,
  );

  // Outbox outage and single-delivery retry
  await deliver(async () => {
    throw Error("offline");
  });
  assert.equal(db.prepare("SELECT attempts FROM outbox").get().attempts, 1);
  db.exec("UPDATE outbox SET next=0");
  let delivered = 0;
  await deliver(async () => {
    delivered++;
  });
  await deliver(async () => {
    delivered++;
  });
  assert.equal(delivered, expectedLeads);
  record.push(
    "Concurrent dedupe, 409 conflict, validation, callback API, origin, private reads, expired upload rollback, outbox outage and retry passed.",
  );

  // 3. Multi-browser E2E (Chromium, Firefox, WebKit x 390px & 1440px)
  const axeSrc = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
  for (const [engine, launcher] of Object.entries({
    chromium,
    firefox,
    webkit,
  })) {
    const browser = await launcher.launch();
    try {
      for (const width of [390, 1440]) {
        const p = await browser.newPage({
          viewport: { width, height: width === 390 ? 844 : 900 },
          hasTouch: width === 390,
        });
        p.setDefaultTimeout(15000);
        const errors = [];
        p.on("pageerror", (e) => errors.push(e.message));
        const isChromium = engine === "chromium";
        const click = async (selector) =>
          width === 390
            ? p.locator(selector).first().tap()
            : p.locator(selector).first().click();

        async function capture(state) {
          if (!isChromium) return;
          await p.evaluate(() => document.fonts.ready);
          assert(
            await p.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
            `Horizontal overflow on ${state} (${width}px)`,
          );
          await p.screenshot({
            path: dir + width + "-" + state + ".png",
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
          assert.deepEqual(
            issues,
            [],
            `Axe WCAG 2.2 AA violations on ${state} (${width}px): ${JSON.stringify(issues)}`,
          );
        }

        async function assertNoPiiLeaked(tokens) {
          const snap = await p.evaluate(() => ({
            href: location.href,
            storage: Object.entries(sessionStorage).map(
              ([k, v]) => `${k}=${v}`,
            ),
          }));
          const hay = (snap.href + " " + snap.storage.join(" ")).toLowerCase();
          for (const tok of tokens) {
            assert(
              !hay.includes(tok.toLowerCase()),
              `PII token "${tok}" leaked into URL or sessionStorage: ${hay}`,
            );
          }
        }

        // --- A. 1-Screen Short Estimate Form (/free-estimate/) ---
        await p.goto(base + "/free-estimate/");
        await p.locator("#inquiry").waitFor();
        assert.equal(
          await p.locator("#next").count(),
          0,
          "Old wizard #next still present",
        );
        await capture("estimate-initial");

        // Empty submit shows inline validation & focuses first invalid control
        await click("#submit");
        await p.locator("#work-error").waitFor();
        assert(await p.locator("#name-error").isVisible());
        assert(await p.locator("#phone-error").isVisible());
        assert(await p.locator("#consent-error").isVisible());
        assert.equal(
          await p
            .locator('input[name="work"]')
            .first()
            .getAttribute("aria-invalid"),
          "true",
        );
        await capture("estimate-invalid");

        // Services checkboxes + Name
        await click('label:has(input[name="work"][value="Interior"])');
        await click('label:has(input[name="work"][value="Cabinets"])');
        await p.fill('[name="name"]', "Jordan Rivera");

        // Phone/Email radio toggle: clear hidden validation, exclude hidden field from POST, restore unsent input on switch-back
        await p.fill('[name="phone"]', "123");
        await p.locator('[name="phone"]').blur();
        await p.locator("#phone-error").waitFor();

        await click('label:has(input[name="contactMethod"][value="email"])');
        assert.equal(
          await p.locator("#phone-error").count(),
          0,
          "Switching to Email must clear hidden phone validation error",
        );
        assert(await p.locator('label[data-contact="phone"]').isHidden());
        assert(await p.locator('label[data-contact="email"]').isVisible());
        await p.fill('[name="email"]', "jordan@example.com");

        // Switch back to Phone -> unsent phone restored
        await click('label:has(input[name="contactMethod"][value="phone"])');
        assert.equal(
          await p.inputValue('[name="phone"]'),
          "123",
          "Unsent phone input must be restored on switch-back",
        );
        await p.fill('[name="phone"]', "7605550145");

        // Switch back to Email -> unsent email restored (and phone excluded from POST!)
        await click('label:has(input[name="contactMethod"][value="email"])');
        assert.equal(
          await p.inputValue('[name="email"]'),
          "jordan@example.com",
          "Unsent email input must be restored on switch-back",
        );

        // Optional City/ZIP + live coverage check + optional Notes + Consent
        await p.fill('[name="location"]', "Vista 92083");
        await p.waitForFunction(() => {
          const t = document.querySelector("#coverage")?.textContent || "";
          return t.includes("Vista") && !t.includes("Checking");
        });
        await p.fill('[name="notes"]', "Living room walls and upper cabinets.");
        await click("label.agree");
        await capture("estimate-filled");

        // Capture posted JSON payloads to check hidden field exclusion, idempotencyKey reuse, 429, 409 & double-click guard
        const postedPayloads = [];
        if (isChromium) {
          let attempt = 0;
          let releaseSlow;
          const slowHold = new Promise((r) => (releaseSlow = r));

          await p.route("**/api/estimates", async (route) => {
            attempt++;
            const body = route.request().postDataJSON();
            postedPayloads.push(body);
            assert(
              !("phone" in body),
              "Hidden phone field must be excluded from email-mode POST",
            );
            assert.equal(body.contactMethod, "email");
            assert.equal(body.email, "jordan@example.com");

            if (attempt === 1) {
              // Abort / timeout failure
              await route.abort("timedout");
              return;
            }
            if (attempt === 2) {
              // 429 with Retry-After
              await route.fulfill({
                status: 429,
                headers: {
                  "Content-Type": "application/json",
                  "Retry-After": "45",
                },
                body: JSON.stringify({ error: "Too many attempts." }),
              });
              return;
            }
            if (attempt === 3) {
              // Hold briefly for double-click guard, then return 409 conflict
              await slowHold;
              await route.fulfill({
                status: 409,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  error:
                    "A different request with this reference was already saved.",
                }),
              });
              return;
            }
            await route.continue();
          });

          // Attempt 1: timeout/abort -> honest error + values preserved
          await click("#submit");
          await p.getByText(/We couldn't confirm your request/i).waitFor();
          assert.equal(await p.inputValue('[name="name"]'), "Jordan Rivera");
          assert.equal(await p.inputValue('[name="location"]'), "Vista 92083");
          await capture("estimate-retry");

          // Attempt 2: retry with SAME idempotencyKey -> 429 with Retry-After
          await click("#submit");
          await p.getByText(/Wait 45 seconds/i).waitFor();
          assert.equal(
            postedPayloads[1].idempotencyKey,
            postedPayloads[0].idempotencyKey,
            "Retry after timeout must reuse the same idempotencyKey",
          );

          // Attempt 3: double-click guard during in-flight request -> 409 conflict
          await click("#submit");
          await p.waitForFunction(
            () => document.querySelector("#submit")?.disabled === true,
          );
          assert.match((await p.textContent("#notice")) || "", /Sending/);
          // Second activation while disabled/sending must NOT fire another POST
          await p
            .locator("#submit")
            .dispatchEvent("click")
            .catch(() => {});
          releaseSlow();
          await p.getByText(/different request with this reference/i).waitFor();
          assert.equal(
            postedPayloads.length,
            3,
            "Double-click guard failed to block duplicate in-flight POST",
          );
          assert.equal(
            postedPayloads[2].idempotencyKey,
            postedPayloads[0].idempotencyKey,
          );

          // Edit after 409 generates fresh idempotencyKey and succeeds
          await p.fill(
            '[name="notes"]',
            "Living room walls, hallway, and upper cabinets.",
          );
          await click("#submit");
          await p.getByText("Thanks, we received your request.").waitFor();
          assert.notEqual(
            postedPayloads[3].idempotencyKey,
            postedPayloads[0].idempotencyKey,
            "Edit after 409 must generate a fresh idempotencyKey",
          );
          await p.unroute("**/api/estimates");
        } else {
          await p.route("**/api/estimates", async (route) => {
            const body = route.request().postDataJSON();
            postedPayloads.push(body);
            assert(!("phone" in body), "Hidden phone leaked in POST");
            assert.equal(body.contactMethod, "email");
            await route.continue();
          });
          await click("#submit");
          await p.getByText("Thanks, we received your request.").waitFor();
          await p.unroute("**/api/estimates");
        }

        expectedLeads++;
        await capture("estimate-confirmed");
        await assertNoPiiLeaked([
          "Jordan Rivera",
          "jordan@example.com",
          "7605550145",
          "Living room walls",
        ]);

        // --- B. Context chip (?type=community) & /free-estimate/?from=planner (Chromium) ---
        if (isChromium) {
          // Commercial/HOA ?type=community shows context chip without guessing Interior/Exterior + Remove works
          await p.goto(
            base + "/free-estimate/?type=community&service=hoa-painting",
          );
          await p.locator("#context-bar:not([hidden])").waitFor();
          assert.match(
            (await p.textContent("#context")) || "",
            /HOA \/ multifamily community/,
          );
          assert.equal(
            await p.locator('input[name="work"]:checked').count(),
            0,
            "HOA ?type=community must never guess Interior or Exterior checkboxes",
          );
          await click("#clear-context");
          assert(await p.locator("#context-bar").isHidden());

          // Submit HOA email-only request with "Other / not sure"
          await p.goto(base + "/free-estimate/?type=community");
          await p.locator("#context-bar:not([hidden])").waitFor();
          await click(
            'label:has(input[name="work"][value="Other / not sure"])',
          );
          await p.fill('[name="name"]', "HOA Board Member");
          await click('label:has(input[name="contactMethod"][value="email"])');
          await p.fill('[name="email"]', "board@example.com");
          await click("label.agree");
          await click("#submit");
          await p.getByText("Thanks, we received your request.").waitFor();
          expectedLeads++;
          const lastHoa = JSON.parse(
            db
              .prepare("SELECT payload FROM leads ORDER BY rowid DESC LIMIT 1")
              .get().payload,
          );
          assert.equal(lastHoa.property, "community");
          assert.deepEqual(lastHoa.services, ["Other / not sure"]);
          assert.equal(lastHoa.contactMethod, "email");
          assert.equal(lastHoa.phone, "");

          // Fresh /free-estimate/?from=planner session (empty sessionStorage) still renders cleanly
          await p.evaluate(() => sessionStorage.clear());
          await p.goto(base + "/free-estimate/?from=planner");
          await p.locator("#inquiry").waitFor();
          assert(await p.locator("#context-bar").isHidden());

          // Valid /free-estimate/?from=planner session renders removable summary
          await p.evaluate(() => {
            sessionStorage.setItem(
              "wp-selection",
              JSON.stringify({
                until: Date.now() + 3600000,
                property: "home",
                services: ["Cabinets"],
                plan: {
                  kind: "Cabinets",
                  inputs: {
                    Doors: "16",
                    Drawers: "6",
                    Finish: "Spray",
                    Profile: "Flat",
                    Preparation: "Light",
                  },
                },
              }),
            );
          });
          await p.goto(base + "/free-estimate/?from=planner");
          await p.locator("#context-bar:not([hidden])").waitFor();
          assert.match((await p.textContent("#context")) || "", /Cabinets/);
          assert(
            await p.locator('input[name="work"][value="Cabinets"]').isChecked(),
          );
          await p.evaluate(() => sessionStorage.clear());

          // Service & Area URL prefill
          await p.goto(base + "/free-estimate/?service=cabinet-refinishing");
          assert(
            await p.locator('input[name="work"][value="Cabinets"]').isChecked(),
          );
          await p.goto(base + "/free-estimate/?area=vista");
          assert.equal(await p.inputValue('[name="location"]'), "Vista");
        }

        // --- C. Streamlined Callback Form (/contact/) across all 3 browsers ---
        await p.goto(base + "/contact/");
        await p.locator('#inquiry[data-quick="yes"]').waitFor();
        assert.equal(
          await p.locator('input[name="work"]').count(),
          0,
          "Callback form must not force callers to categorize job services",
        );
        assert(
          (await p.locator('a[href="mailto:info@wppaint.com"]').count()) >= 1,
        );
        await capture("callback-initial");

        await click("#submit");
        await p.locator("#name-error").waitFor();
        assert(await p.locator("#phone-error").isVisible());
        assert(await p.locator("#consent-error").isVisible());

        await p.fill('[name="name"]', "Alex Callback");
        await p.fill('[name="phone"]', "7605550148");
        await p.fill('[name="notes"]', "Prefer afternoon callback.");
        await click("label.agree");
        await click("#submit");
        await p.getByText("Thanks, we received your request.").waitFor();
        expectedLeads++;
        await capture("callback-confirmed");
        await assertNoPiiLeaked([
          "Alex Callback",
          "7605550148",
          "Prefer afternoon",
        ]);

        assert.deepEqual(
          errors,
          [],
          `Page errors on ${engine} ${width}px: ${errors.join(" | ")}`,
        );
        record.push(`${engine} ${width} passed`);
        await p.close();
      }
    } finally {
      await browser.close();
    }
  }

  // 4. Verify durable counts & 429 rate-limit with Retry-After
  const count = db.prepare("SELECT count(*) AS n FROM leads").get().n;
  assert.equal(count, expectedLeads);
  assert.equal(db.prepare("SELECT count(*) AS n FROM outbox").get().n, count);

  let limitedResp = null;
  for (let n = 0; n < 45; n++) {
    const r = await post({});
    if (r.status === 429) {
      limitedResp = r;
      break;
    }
  }
  assert(limitedResp, "Expected 429 rate limit response");
  assert.equal(
    limitedResp.headers.get("retry-after"),
    "60",
    "429 response missing Retry-After: 60 header",
  );
  record.push(
    `${count} durable test records, ${count} outbox entries, 429 throttling with Retry-After passed.`,
  );

  console.log(record);
  writeFileSync(dir + "results.json", JSON.stringify(record, null, 2));
} finally {
  server.close();
  db.close();
}
