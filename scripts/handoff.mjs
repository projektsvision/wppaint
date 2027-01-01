import { once } from "node:events";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
process.env.WP_DATA = "tmp/release-" + randomUUID();
process.env.NODE_ENV = "production";
process.env.WP_PRICES = "preview";
const { server } = await import("../dist/server.js");
const { db } = await import("../dist/store.js");
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;
const headers = {
  "Content-Type": "application/json",
  "X-WP-Form": "1",
  Origin: base,
};
const example = {
  property: "community",
  services: ["Exterior"],
  scope: "Three buildings",
  request: "callback",
  preference: "phone",
  name: "Synthetic fixture",
  phone: "7605550111",
  email: "",
  source: "/services/hoa-painting/",
  service: "hoa-painting",
  zip: "92083",
  city: "Vista",
  street: "",
  consent: true,
  website: "",
  timeline: "Flexible",
  quick: false,
  photos: [],
  notes: "",
  preferredTime: "",
  idempotencyKey: randomUUID(),
};
const log = [];
try {
  const prices = await (await fetch(base + "/api/pricing")).json();
  assert.deepEqual(prices, { status: "unavailable" });
  const res = await fetch(base + "/api/estimates", {
    method: "POST",
    headers,
    body: JSON.stringify(example),
  });
  assert.equal(res.status, 201);
  const { leadId } = await res.json();
  const row = JSON.parse(
    execFileSync(process.execPath, ["dist/staff.js", "show", leadId], {
      encoding: "utf8",
    }),
  );
  assert.equal(row.id, leadId);
  assert.equal(row.payload.source, example.source);
  assert.equal(row.payload.phone, "+17605550111");
  log.push(
    "Isolated HOA callback submitted through API and retrieved from a separate staff process. Draft rates suppressed.",
  );
  for (const path of [
    "/api/estimates",
    "/api/photos",
    "/.private/inquiries.sqlite",
    "/content/pricing.json",
    "/content/routes.json",
    "/staff.js",
    "/assets/../server.js",
  ])
    assert.equal((await fetch(base + path)).status, 404);
  assert.equal(
    (
      await fetch(base + "/api/estimates", {
        method: "POST",
        headers: { ...headers, Origin: "https://example.com" },
        body: JSON.stringify(example),
      })
    ).status,
    403,
  );
  log.push(
    "No public read of lead, attachment, database, config or staff script. Cross-origin write denied.",
  );
  for (const [from, to] of [
    ["/gallery/", "/projects/"],
    ["/about-us/", "/about/"],
  ]) {
    const r = await fetch(base + from + "?sample=1", { redirect: "manual" });
    assert.equal(r.status, 301);
    assert.equal(r.headers.get("location"), to + "?sample=1");
    assert.equal((await fetch(base + to, { redirect: "manual" })).status, 200);
  }
  log.push(
    "Both provisional redirects preserve query strings in a single hop.",
  );
  mkdirSync("docs/qa/phase-7", { recursive: true });
  writeFileSync("docs/qa/phase-7/handoff.json", JSON.stringify(log, null, 2));
  console.log(log);
} finally {
  server.close();
  db.close();
}
