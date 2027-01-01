import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";

const routes = JSON.parse(readFileSync("content/routes.json", "utf8"));
const host = "wppaint.com";
const urlList = routes
  .filter((r) => !["/privacy-policy/", "/terms/"].includes(r.path))
  .map((r) => `https://${host}${r.path}`);

assert(
  urlList.length >= 200,
  `Expected >=200 indexable URLs, got ${urlList.length}`,
);
assert.equal(new Set(urlList).size, urlList.length, "Duplicate IndexNow URLs");

const keyArg = process.argv.find((a) => a.startsWith("--key="))?.slice(6);
const key = (keyArg || process.env.WP_INDEXNOW_KEY || "").trim();
const submit = process.argv.includes("--submit");

const effectiveKey = key || "SET_WP_INDEXNOW_KEY_ENV_AT_LAUNCH";
const payload = {
  host,
  key: effectiveKey,
  keyLocation: `https://${host}/${effectiveKey}.txt`,
  urlList,
};

mkdirSync("docs/qa", { recursive: true });
writeFileSync(
  "docs/qa/indexnow-payload.json",
  JSON.stringify(payload, null, 2),
);

if (submit) {
  assert(
    /^[a-zA-Z0-9-]{8,128}$/.test(key),
    "Provide a valid IndexNow key via WP_INDEXNOW_KEY or --key=<key> before using --submit",
  );
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });
  assert(
    res.status === 200 || res.status === 202,
    `IndexNow submission returned HTTP ${res.status}`,
  );
  console.log(
    `IndexNow submitted ${urlList.length} URLs (HTTP ${res.status}).`,
  );
} else {
  console.log(
    `IndexNow manifest ready: ${urlList.length} canonical URLs saved to docs/qa/indexnow-payload.json`,
  );
}
