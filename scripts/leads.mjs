import { once } from "node:events";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
process.env.WP_DATA = "tmp/test-" + randomUUID();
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
  property: "home",
  name: "Test Only",
  email: "test@example.com",
  phone: "",
  preference: "email",
  services: ["Interior"],
  scope: "Two walls",
  notes: "",
  city: "Vista",
  zip: "92083",
  street: "",
  timeline: "Flexible",
  preferredTime: "",
  request: "callback",
  photos: [],
  source: "/",
  website: "",
  service: "",
  consent: true,
  quick: false,
};
try {
  const responses = await Promise.all([post(fixture), post(fixture)]);
  for (const [zip, status] of Object.entries({
    92083: "candidate",
    92078: "shared",
    92999: "review",
    10001: "outside",
  }))
    assert.equal(
      (await (await fetch(base + "/api/coverage?zip=" + zip)).json()).status,
      status,
    );
  assert.equal((await fetch(base + "/api/coverage?zip=x")).status, 400);
  record.push(
    "Draft candidate, shared, unknown, outside and malformed ZIP passed.",
  );
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 201]);
  const ids = await Promise.all(responses.map((r) => r.json()));
  assert.equal(ids[0].leadId, ids[1].leadId);
  assert.equal(db.prepare("SELECT count(*) as n FROM leads").get().n, 1);
  assert.equal((await post({ ...fixture, name: "Changed" })).status, 409);
  assert.equal((await post({ ...fixture, price: 1 })).status, 400);
  assert.equal((await post({ ...fixture, request: "visit" })).status, 400);
  assert.equal((await post({ ...fixture, consent: false })).status, 400);
  assert.equal(
    (await post(fixture, { Origin: "https://example.org" })).status,
    403,
  );
  assert.equal((await fetch(base + "/api/estimates")).status, 404);
  assert.equal((await fetch(base + "/api/photos")).status, 404);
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
  assert.equal(delivered, 1);
  record.push(
    "Concurrent dedupe, 409 payload change, validation, origin, private reads, expired upload rollback, outbox outage and retry passed.",
  );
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
        const test = engine === "chromium";
        const click = async (selector) =>
          width === 390
            ? p.locator(selector).first().tap()
            : p.locator(selector).first().click();
        async function capture(state) {
          if (!test) return;
          await p.evaluate(() => document.fonts.ready);
          assert(
            await p.evaluate(
              () => innerWidth === document.documentElement.scrollWidth,
            ),
          );
          await p.screenshot({
            path: dir + width + "-" + state + ".png",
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
        await p.goto(base + "/free-estimate/");
        await p.locator("form").waitFor();
        await capture("property");
        await click("#next");
        assert(await p.locator("#type-warning").isVisible());
        await capture("invalid");
        await click("[value=office]");
        await click("[value=Interior]");
        await click("[value=Exterior]");
        await click("#next");
        await p.fill("[name=scope]", "Lobby");
        await click("#back");
        await click("[value=home]");
        await click("#next");
        assert.equal(await p.inputValue("[name=scope]"), "");
        await p.fill("[name=scope]", "Three rooms and trim");
        if (test) {
          await p.setInputFiles("#photos", {
            name: "reject.webp",
            mimeType: "image/webp",
            buffer: Buffer.from("invalid"),
          });
          await p.getByText(/Unable to read/).waitFor();
          await capture("upload-error");
          await p.getByRole("button", { name: "Remove" }).click();
          await p.setInputFiles("#photos", "prototype/assets/home-760.webp");
          await p.getByText(/Attached/).waitFor();
        }
        await capture("scope");
        await click("#next");
        await p.fill("[name=zip]", "10001");
        await p.getByText(/looks outside/).waitFor();
        await capture("outside");
        await p.fill("[name=city]", "Vista");
        await p.fill("[name=zip]", "92083");
        await p.waitForFunction(
          () =>
            !document
              .querySelector("#coverage")
              .textContent.includes("Checking"),
        );
        await capture("location");
        await click("#next");
        await click("[value=visit]");
        await p.fill("[name=street]", "Example property");
        await click("[value=callback]");
        assert.equal(await p.inputValue("[name=street]"), "");
        await p.fill("[name=name]", "Test Only");
        await p.fill("[name=phone]", "7605550145");
        await click("[name=consent]");
        await capture("contact");
        await click("#next");
        await capture("review");
        if (test) {
          await p.route("**/api/estimates", (route) => route.abort(), {
            times: 1,
          });
          await click("#next");
          await p.getByText(/Unable to confirm/).waitFor();
          await capture("retry");
        }
        await click("#next");
        await p.getByText("Request saved").waitFor();
        await capture("received");
        assert.deepEqual(errors, []);
        if (test) {
          await p.goto(base + "/services/hoa-painting/");
          await click(".lead .cta");
          await p.locator("#inquiry:not([hidden])").waitFor();
          assert(await p.locator("[value=community]").isChecked());
          await p.goto(base + "/service-areas/vista/");
          await click(".lead .cta");
          await p.locator("#inquiry:not([hidden])").waitFor();
          assert.equal(await p.inputValue("[name=city]"), "Vista");
          await p.goto(base + "/contact/");
          await click("[value=Cabinets]");
          await p.fill("[name=name]", "Test Only");
          await click("[value=email]");
          await p.fill("[name=email]", "test@example.com");
          await click("[name=consent]");
          await click("#next");
          await p.getByText("Request saved").waitFor();
        }
        record.push(engine + " " + width + " passed");
        await p.close();
      }
    } finally {
      await browser.close();
    }
  }
  const count = db.prepare("SELECT count(*) AS n FROM leads").get().n;
  assert.equal(count, 9);
  assert.equal(
    db.prepare("SELECT count(*) AS n FROM photos WHERE lead IS NOT NULL").get()
      .n,
    2,
  );
  assert.equal(db.prepare("SELECT count(*) AS n FROM outbox").get().n, count);
  let limited = false;
  for (let n = 0; n < 41; n++) {
    if ((await post({})).status === 429) {
      limited = true;
      break;
    }
  }
  assert(limited);
  record.push(
    "9 durable test records, 2 attached photos, 9 outbox entries, 429 throttling passed.",
  );
  console.log(record);
  writeFileSync(dir + "results.json", JSON.stringify(record, null, 2));
} finally {
  server.close();
  db.close();
}
