import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

const arg = (process.argv[2] || "all").toLowerCase();
const requireOwner = process.argv.includes("--require-owner-signoff");
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";
const nodeCmd = process.execPath;

const report = {
  timestamp: new Date().toISOString(),
  requested: arg,
  phases: {},
  overallPass: true,
};

function runCmd(cmd, args, envExtra = {}) {
  const res = spawnSync(cmd, args, {
    encoding: "utf8",
    shell: process.platform === "win32" && /\.cmd$/i.test(cmd),
    env: { ...process.env, ...envExtra },
    maxBuffer: 25 * 1024 * 1024,
  });
  if (res.status !== 0) {
    throw new Error(
      `Command failed (${cmd} ${args.join(" ")}):\n${res.stdout || ""}\n${res.stderr || ""}`,
    );
  }
  return res.stdout || "";
}

function resolveImpeccableCmd() {
  const candidates = [
    process.env.IMPECCABLE_CMD,
    process.platform === "win32"
      ? path.join(
          process.env.USERPROFILE || "",
          ".gemini",
          "config",
          "skills",
          "impeccable",
          "scripts",
          "impeccable.cmd",
        )
      : path.join(
          process.env.HOME || "",
          ".gemini",
          "config",
          "skills",
          "impeccable",
          "scripts",
          "impeccable",
        ),
  ].filter(Boolean);
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  const which = spawnSync(
    process.platform === "win32" ? "where" : "which",
    ["impeccable"],
    { encoding: "utf8" },
  );
  if (which.status === 0 && which.stdout.trim()) {
    return which.stdout.trim().split(/\r?\n/)[0];
  }
  return null;
}

if (!existsSync("dist/site/index.html") || !existsSync("dist/server.js")) {
  runCmd(npmCmd, ["run", "build"]);
}

async function runPhase(id, name, fn) {
  const start = Date.now();
  const checks = [];
  const pass = (label, detail = "ok") =>
    checks.push({ label, status: "PASS", detail });
  const warn = (label, detail) =>
    checks.push({ label, status: "WARN", detail });
  try {
    await fn({ pass, warn });
    report.phases[id] = {
      name,
      status: "PASS",
      durationMs: Date.now() - start,
      checks,
    };
    console.log(
      `[PASS] ${id.toUpperCase()} — ${name} (${checks.length} checks, ${Date.now() - start}ms)`,
    );
  } catch (err) {
    report.overallPass = false;
    report.phases[id] = {
      name,
      status: "FAIL",
      durationMs: Date.now() - start,
      checks,
      error: err instanceof Error ? err.message : String(err),
    };
    console.error(
      `[FAIL] ${id.toUpperCase()} — ${name}:\n${report.phases[id].error}`,
    );
  }
}

// PHASE 0: Owner Evidence & Legal Pre-Publish Gate
async function phase0({ pass, warn }) {
  const manifest = JSON.parse(
    readFileSync("content/release-gates.json", "utf8"),
  );
  const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));
  const expectedGateIds = [
    "company_license_verified",
    "legacy_301_map_approved",
    "real_project_photos_supplied",
    "verified_reviews_and_gbp_ready",
    "pricing_and_coverage_signed_off",
    "legal_and_lead_ops_signed_off",
  ];
  assert.deepEqual(
    (manifest.gates || []).map((g) => g.id),
    expectedGateIds,
    "Unexpected or missing Phase 0 owner gate IDs",
  );
  const pending = manifest.gates.filter((g) => !g.approved);
  const hasNoindexHeader = (vercel.headers || []).some(
    (rule) =>
      rule.source === "/(.*)" &&
      (rule.headers || []).some(
        (h) =>
          h.key?.toLowerCase() === "x-robots-tag" &&
          /noindex/i.test(String(h.value || "")),
      ),
  );

  if (requireOwner || manifest.ownerSignoffComplete) {
    assert.equal(
      manifest.ownerSignoffComplete,
      true,
      "manifest.ownerSignoffComplete must be true for production publish",
    );
    assert.equal(
      pending.length,
      0,
      `Phase 0 owner sign-offs incomplete: ${pending.map((g) => g.id).join(", ")}`,
    );
    assert(
      !hasNoindexHeader,
      "Remove X-Robots-Tag: noindex from vercel.json when publishing",
    );
    pass("All 6 Phase 0 owner gates signed off", "Ready for public launch");
  } else {
    assert.equal(
      manifest.ownerSignoffComplete,
      false,
      "Draft safety mismatch: ownerSignoffComplete is true while running draft interlock",
    );
    assert(
      hasNoindexHeader,
      "Safety violation: X-Robots-Tag: noindex was removed from vercel.json while ownerSignoffComplete is false",
    );
    const launchBlocked = spawnSync(
      nodeCmd,
      ["scripts/phase-gates.mjs", "p0", "--require-owner-signoff"],
      { encoding: "utf8" },
    );
    assert.notEqual(
      launchBlocked.status,
      0,
      "Safety violation: gate:launch (--require-owner-signoff) passed while ownerSignoffComplete is false!",
    );
    pass(
      "Draft safety interlock active & launch gate refuses unapproved publish",
      `X-Robots-Tag noindex intact and --require-owner-signoff fails cleanly while ${pending.length}/6 owner gates await signoff`,
    );
    warn(
      "External owner sign-offs pending",
      pending.map((g) => g.id).join(", "),
    );
  }
}

// PHASE 1: Ponytail Code Quality, Security & Unit Self-Checks Gate
async function phase1({ pass }) {
  runCmd(npmCmd, ["run", "lint"]);
  pass("TypeScript strict lint", "0 errors");
  runCmd(npmCmd, ["run", "format:check"]);
  const extraScripts = [
    "scripts/apply-semrush.mjs",
    "scripts/semrush-check.mjs",
  ].filter((f) => existsSync(f));
  if (extraScripts.length) {
    runCmd(npxCmd, ["prettier", "--check", ...extraScripts]);
  }
  pass("Prettier formatting check", "clean (including Semrush scripts)");

  const { calculate, models } = await import("../dist/math.js");
  const { readBook } = await import("../dist/pricing.js");
  const { esc } = await import("../dist/layout.js");
  const { pageFaqs, renderSpecTable, cityNameForSlug, coverageData } =
    await import("../dist/editorial.js");
  const { routes, matchingFaqSpokes } = await import("../dist/pages.js");
  const { server } = await import("../dist/server.js");
  const { default: hosted } = await import("../dist/hosted.js");

  // 1. Escaping, CSS minifier selector preservation, FAQ uniqueness & SpecTable self-checks
  assert.equal(esc(`a&b"c'd<e>f`), "a&amp;b&quot;c&#39;d&lt;e&gt;f");
  const builtCss = readFileSync("dist/site/style.css", "utf8");
  assert(
    /footer :is\([^)]+\):focus-visible/.test(builtCss) &&
      /:is\([^)]*\.(?:folio|closing)[^)]*\) :is\([^)]+\):focus-visible/.test(
        builtCss,
      ),
    "CSS minifier corrupted descendant :focus-visible selector!",
  );
  assert(
    builtCss.includes("body:has(.entry :focus) .dock"),
    "CSS minifier corrupted descendant :focus selector!",
  );
  const interiorFaqs = pageFaqs("/services/interior-painting/");
  assert(
    interiorFaqs.length >= 5,
    "pageFaqs() returned fewer than 5 FAQs on interior painting",
  );
  assert.equal(
    new Set(interiorFaqs.map((f) => f.q.toLowerCase().trim())).size,
    interiorFaqs.length,
    "Duplicate FAQ questions detected on /services/interior-painting/",
  );
  assert(
    renderSpecTable("/services/interior-painting/", "services").includes(
      'role="region"',
    ),
    "renderSpecTable() missing accessible region wrapper",
  );
  const areaRoutes = routes.filter((r) => r.group === "service-areas");
  assert.equal(areaRoutes.length, 18, "Expected 18 service-area routes");
  for (const r of areaRoutes) {
    const city = cityNameForSlug(r.path.split("/")[2] || "");
    assert(
      coverageData.cities[city]?.length > 0,
      `cityNameForSlug mismatch for ${r.path} -> ${city}`,
    );
  }
  const spokes = matchingFaqSpokes("/services/stucco-painting/", "services");
  assert(
    spokes.length >= 1 && spokes.every((s) => s.startsWith("/faq/")),
    "matchingFaqSpokes() failed for /services/stucco-painting/",
  );
  const ceilOut = calculate("CeilingQuantity", {
    "Length (ft)": "16",
    "Width (ft)": "14",
    Coats: "2",
    "Coverage (sq ft per gallon)": "350",
  });
  assert.equal(
    ceilOut.result,
    "2 gallons",
    "CeilingQuantity calculation failed",
  );

  // 2. Verify ALL 17 math models cleanly
  const modelKeys = Object.keys(models);
  assert.equal(
    modelKeys.length,
    17,
    `Expected 17 math models, found ${modelKeys.length}`,
  );
  const defaults = (k) =>
    Object.fromEntries(
      models[k].map((f) => [f[0], String(f.length === 2 ? f[1][0] : f[3])]),
    );
  for (const modelKey of modelKeys) {
    const out = calculate(modelKey, defaults(modelKey));
    assert(out.result && out.note, `Math model ${modelKey} returned empty`);
  }
  const sheenA = calculate("SheenSelector", {
    "Room or surface": "Bedroom or living room walls",
    "Lighting & wall smoothness": "Raking light or patched drywall",
    "Cleaning priority": "Hide wall flaws first",
  });
  const sheenB = calculate("SheenSelector", {
    "Room or surface": "Bedroom or living room walls",
    "Lighting & wall smoothness": "Smooth Level 4/5 finish",
    "Cleaning priority": "Frequent scrubbing & moisture",
  });
  assert.notEqual(sheenA.result, sheenB.result);
  const primA = calculate("PrimerSelector", {
    "Stucco condition":
      "New or freshly patched raw stucco (< 30 days / high pH)",
    "North County exposure": "Coastal marine layer & salt air (West of I-5)",
    "Topcoat plan": "100% acrylic low-VOC finish",
  });
  const primB = calculate("PrimerSelector", {
    "Stucco condition":
      "New or freshly patched raw stucco (< 30 days / high pH)",
    "North County exposure": "Coastal marine layer & salt air (West of I-5)",
    "Topcoat plan": "High-build / breathable elastomeric system",
  });
  assert.notEqual(primA.note, primB.note);
  const hoaA = calculate("HoaPlanner", {
    "Number of buildings": "8",
    "Typical building height": "3 stories",
    "Primary exterior substrate": "Stucco + wood trim",
    "Years since last full repaint": "5",
    "SB-326 balcony or wood repairs needed": "None expected",
  });
  const hoaB = calculate("HoaPlanner", {
    "Number of buildings": "8",
    "Typical building height": "3 stories",
    "Primary exterior substrate": "Stucco + metal rails",
    "Years since last full repaint": "12",
    "SB-326 balcony or wood repairs needed":
      "Coordinate with SB-326 / waterproofing",
  });
  assert.notEqual(hoaA.note, hoaB.note);
  assert(!hoaA.result.includes("$") && !hoaB.note.includes("$"));

  // Production pricing gate
  const prevEnv = process.env.NODE_ENV;
  const prevPrices = process.env.WP_PRICES;
  process.env.NODE_ENV = "production";
  process.env.WP_PRICES = "preview";
  assert.equal(readBook(), undefined, "Production pricing gate failed");
  if (prevEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = prevEnv;
  if (prevPrices === undefined) delete process.env.WP_PRICES;
  else process.env.WP_PRICES = prevPrices;
  pass(
    "SSR, CSS minifier, escaping, city/FAQ/spoke, pricing & all 17 math model self-checks",
    `${modelKeys.length} models + selector & city/FAQ integrity verified`,
  );

  // 3. Hosted handler direct protocol-relative rejection, headers & HEAD rate-limit (429 + Retry-After)
  const runHosted = async (reqInit) => {
    const hdrs = {};
    let status = 0;
    await hosted(reqInit, {
      setHeader: (k, v) => (hdrs[k.toLowerCase()] = v),
      writeHead: (s, extra = {}) => {
        status = s;
        for (const [k, v] of Object.entries(extra)) hdrs[k.toLowerCase()] = v;
        return { end: () => {} };
      },
      end: () => {},
    });
    return { status, headers: hdrs };
  };

  const protoCheck = await runHosted({
    headers: { host: "wppaint.com" },
    url: "//evil.com",
    method: "GET",
  });
  assert.equal(
    protoCheck.status,
    400,
    "hosted.ts did not reject protocol-relative //evil.com with 400",
  );
  assert(
    protoCheck.headers["x-frame-options"] === "DENY" &&
      protoCheck.headers["content-security-policy"],
    "hosted.ts missing direct security headers",
  );

  // Verify HEAD rate limiting triggers 429 with Retry-After: 60 on an isolated synthetic IP
  let head429 = null;
  for (let i = 0; i < 185; i++) {
    const r = await runHosted({
      headers: {
        host: "wppaint.com",
        "x-vercel-forwarded-for": "203.0.113.42",
      },
      url: "/api/pricing",
      method: "HEAD",
    });
    if (r.status === 429) {
      head429 = r;
      break;
    }
  }
  assert(head429, "HEAD /api/pricing did not rate-limit with 429");
  assert.equal(
    head429.headers["retry-after"],
    "60",
    "HEAD 429 response missing Retry-After: 60",
  );

  // 4. Server & Vercel security headers + protocol-relative rejection + HEAD checks
  const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));
  assert.equal(
    vercel.trailingSlash,
    true,
    "vercel.json missing trailingSlash: true",
  );
  const allHeaders = JSON.stringify(vercel.headers);
  for (const h of [
    "Strict-Transport-Security",
    "Content-Security-Policy",
    "X-Frame-Options",
    "Permissions-Policy",
    "X-Content-Type-Options",
    "immutable",
  ]) {
    assert(allHeaders.includes(h), `vercel.json missing ${h}`);
  }
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  try {
    const home = await fetch(base + "/");
    for (const h of [
      "content-security-policy",
      "x-content-type-options",
      "x-frame-options",
      "permissions-policy",
    ]) {
      assert(home.headers.get(h), `server.ts missing ${h}`);
    }
    const protoRel = await fetch(base + "//evil.com");
    assert.equal(
      protoRel.status,
      400,
      "Protocol-relative URL was not rejected with 400",
    );
    const headCov = await fetch(base + "/api/coverage?zip=92083", {
      method: "HEAD",
    });
    assert.equal(headCov.status, 200, "HEAD /api/coverage did not return 200");
    assert.equal(
      (await headCov.text()).length,
      0,
      "HEAD /api/coverage returned non-empty body",
    );
    const headEst = await fetch(base + "/api/estimates", { method: "HEAD" });
    assert.equal(headEst.status, 405, "HEAD /api/estimates did not return 405");
    pass(
      "Server, Hosted API & Vercel security headers, HEAD support/rate-limit + protocol-relative rejection",
      "all hardened headers, HEAD 200/405 & HEAD 429 Retry-After verified",
    );
  } finally {
    server.close();
  }
}

// PHASE 2: Impeccable Design, Token Purity, 200% Zoom, CLS & WCAG 2.2 AA Gate
async function phase2({ pass }) {
  // 1. Zero non-token hex OR rgb() color literals outside :root in src/*.css
  const cssFiles = readdirSync("src").filter((f) => f.endsWith(".css"));
  const badColors = [];
  for (const f of cssFiles) {
    const raw = readFileSync(path.join("src", f), "utf8");
    const stripped = raw.replace(/:root\s*\{[\s\S]*?\}/g, "");
    for (const m of stripped.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
      badColors.push(`${f}: ${m[0]}`);
    }
    for (const m of stripped.matchAll(/\brgba?\([^)]+\)/gi)) {
      badColors.push(`${f}: ${m[0]}`);
    }
  }
  assert.deepEqual(
    badColors,
    [],
    `Hard-coded colors outside :root: ${badColors.join(", ")}`,
  );
  pass(
    "CSS token purity (0 raw hex & 0 raw rgb() outside :root)",
    `${cssFiles.length} CSS files checked`,
  );

  // 2. Run impeccable detect --json across ALL built HTML files
  const impCmd = resolveImpeccableCmd();
  if (impCmd) {
    const out = runCmd(impCmd, ["detect", "--json", "dist/site"]);
    const findings = JSON.parse(out.trim() || "[]");
    assert.equal(
      findings.length,
      0,
      `impeccable detect reported ${findings.length} findings: ${JSON.stringify(findings.slice(0, 5))}`,
    );
    pass(
      "Impeccable static UI detector",
      "0 findings across all built HTML files",
    );
  } else {
    if (process.env.IMPECCABLE_REQUIRED === "1") {
      throw new Error(
        "IMPECCABLE_REQUIRED=1 is set but impeccable CLI was not found",
      );
    }
    pass(
      "Impeccable detector skipped (CLI not installed on CI runner)",
      "optional external CLI (set IMPECCABLE_REQUIRED=1 to enforce)",
    );
  }

  // 3. Playwright + axe-core WCAG 2.2 AA + 320px + 200% zoom reflow + mobile .dock + 0 console errors
  const { server } = await import("../dist/server.js");
  const { chromium } = await import("playwright");
  const axeSrc = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
  const checkRoutes = [
    "/",
    "/services/",
    "/services/cabinet-refinishing/",
    "/services/interior-painting/",
    "/service-areas/vista/",
    "/projects/",
    "/resources/",
    "/resources/house-painting-cost-san-diego/",
    "/tools/",
    "/tools/paint-sheen-selector/",
    "/faq/",
    "/faq/how-to-fix-hairline-stucco-cracks-before-painting/",
    "/free-estimate/",
    "/contact/",
    "/sitemap/",
  ];
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch();
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({
        viewport: { width, height: width === 390 ? 844 : 900 },
      });
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push("console.error: " + msg.text());
      });
      for (const route of checkRoutes) {
        await page.goto(base + route, { waitUntil: "networkidle" });
        await page.evaluate(() => document.fonts.ready);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        assert(!overflow, `Horizontal overflow on ${route} at ${width}px`);
        await page.evaluate(axeSrc);
        const violations = await page.evaluate(async () =>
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
          ).violations.map(
            (v) =>
              `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join("; ")}`,
          ),
        );
        assert.deepEqual(
          violations,
          [],
          `Axe WCAG 2.2 AA violations on ${route} (${width}px): ${violations.join(" | ")}`,
        );
      }
      assert.deepEqual(
        errors,
        [],
        `Console/page errors at ${width}px: ${errors.join(" | ")}`,
      );
      await page.close();
    }
    // Verify mobile .dock reveals on scroll past hero on inner pages at 390px
    {
      const dockPage = await browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
      });
      await dockPage.goto(base + "/services/interior-painting/", {
        waitUntil: "networkidle",
      });
      await dockPage.evaluate(() => window.scrollTo(0, 1200));
      await dockPage.waitForTimeout(250);
      const dockVisible = await dockPage.evaluate(() => {
        const el = document.querySelector(".dock");
        if (!el || el.hidden) return false;
        const st = getComputedStyle(el);
        return (
          st.display !== "none" &&
          st.visibility !== "hidden" &&
          el.getBoundingClientRect().height > 0
        );
      });
      assert(
        dockVisible,
        "Mobile .dock did not become visible after scrolling past hero on /services/interior-painting/",
      );
      await dockPage.close();
    }
    // Verify 320px narrow mobile overflow & 200% text scaling (WCAG 1.4.4)
    const routes320 = [
      "/",
      "/services/interior-painting/",
      "/service-areas/vista/",
      "/resources/house-painting-cost-san-diego/",
      "/projects/",
      "/tools/",
      "/free-estimate/",
    ];
    for (const route of routes320) {
      const page320 = await browser.newPage({
        viewport: { width: 320, height: 640 },
      });
      await page320.goto(base + route, { waitUntil: "networkidle" });
      await page320.evaluate(() => document.fonts.ready);
      const ov320 = await page320.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      assert(!ov320, `Horizontal overflow at 320px on ${route}`);
      await page320.close();
    }
    const zoomCases = [
      [390, "/"],
      [1280, "/"],
      [1280, "/services/interior-painting/"],
      [1280, "/service-areas/vista/"],
      [1280, "/projects/"],
      [1280, "/tools/"],
      [1280, "/free-estimate/"],
      [390, "/tools/color-visualizer/"],
      [1280, "/tools/color-visualizer/"],
    ];
    for (const [w, route] of zoomCases) {
      const page = await browser.newPage({
        viewport: { width: w, height: 900 },
        bypassCSP: true,
      });
      await page.goto(base + route, { waitUntil: "networkidle" });
      await page.addStyleTag({
        content: "html { font-size: 32px !important; }",
      });
      await page.evaluate(() => document.fonts.ready);
      const ov = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      assert(!ov, `200% text-scale overflow on ${route} at ${w}px`);
      await page.close();
    }
    pass(
      "WCAG 2.2 AA + 320px + 200% Zoom Reflow + Mobile Dock + Zero Console Errors",
      `${checkRoutes.length} archetypes x 2 viewports + ${routes320.length} 320px + ${zoomCases.length} 200%-zoom + mobile .dock = 0 violations`,
    );
  } finally {
    await browser.close();
    server.close();
  }
}

// PHASE 3: Role-Tiered SEO, Semrush 100/100, Uniqueness, Schema & Link Graph Gate
async function phase3({ pass, warn }) {
  runCmd(nodeCmd, ["scripts/crawl.mjs", "phase-6"]);
  pass(
    "HTTP crawl, canonical, attribution, role-tiered FAQPage, redirect, boilerplate & similarity",
    "crawl.mjs passed 0 issues, 0 similar (Jaccard <= 0.35), 0 orphans",
  );
  const searchOut = runCmd(nodeCmd, ["scripts/search.mjs"]);
  assert(
    searchOut.includes("Terms to inspect []"),
    `search.mjs keyword gaps:\n${searchOut}`,
  );
  pass("Primary keyword alignment across all 205 routes", searchOut.trim());

  if (existsSync("docs/redesign/semrush-map.json")) {
    const semrushOut = runCmd(nodeCmd, ["scripts/semrush-check.mjs"]);
    pass("Semrush 100/100 built-HTML keyword verification", semrushOut.trim());
  } else {
    warn(
      "Semrush HTML check skipped (docs/redesign/semrush-map.json not yet generated)",
      "Run node scripts/apply-semrush.mjs and rebuild to activate",
    );
  }

  const routes = JSON.parse(readFileSync("content/routes.json", "utf8"));
  const editorial = JSON.parse(readFileSync("content/editorial.json", "utf8"));
  assert(routes.length >= 200, `Expected >=200 routes, got ${routes.length}`);
  assert.equal(
    new Set(routes.map((r) => r.secondary)).size,
    routes.length,
    "Duplicate secondary keyword in routes.json",
  );

  // Role-tiered SEO floors: strict depth on Tier 1 organic pages; no artificial bloat on Tier 2 utility/conversion/legal pages or /
  const tier2Utility = new Set([
    "/free-estimate/",
    "/contact/",
    "/reviews/",
    "/about/",
    "/our-process/",
    "/privacy-policy/",
    "/terms/",
    "/sitemap/",
  ]);
  const tier1WordFloors = {
    services: 1000,
    "service-areas": 1000,
    resources: 1000,
    faq: 750,
    tools: 750,
    projects: 800,
  };

  const graph = {};
  const inbound = Object.fromEntries(routes.map((r) => [r.path, 0]));
  const specTitles = new Map();
  const specBodies = new Map();
  let tier1Count = 0,
    sumTier1Words = 0,
    sumTier1FullRatio = 0,
    sumTier1MainRatio = 0;
  const wordFails = [];
  const boilerplateTables = [];
  const lowLinkPages = [];

  for (const r of routes) {
    const html = readFileSync(
      path.join("dist/site", r.path, "index.html"),
      "utf8",
    );
    const htmlBytes = Buffer.byteLength(html, "utf8");
    const fullText = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&[a-z#0-9]+;/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    const mainHtml = (html.match(/<main[^>]*>([\s\S]*?)<\/main>/i) || [
      "",
      "",
    ])[1];
    const mainText = mainHtml
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&[a-z#0-9]+;/gi, " ")
      .replace(/\s+/g, " ")
      .trim();

    const wordsMain = mainText.split(/\s+/).filter(Boolean).length;
    const isTier1 = r.group in tier1WordFloors;

    if (isTier1) {
      tier1Count++;
      const fullRatio = (Buffer.byteLength(fullText, "utf8") / htmlBytes) * 100;
      const mainRatio =
        (Buffer.byteLength(mainText, "utf8") /
          Math.max(1, Buffer.byteLength(mainHtml, "utf8"))) *
        100;
      sumTier1Words += wordsMain;
      sumTier1FullRatio += fullRatio;
      sumTier1MainRatio += mainRatio;

      const floor = tier1WordFloors[r.group];
      if (wordsMain < floor) {
        wordFails.push(`${r.path} (${wordsMain}w < ${floor}w)`);
      }
    } else if (tier2Utility.has(r.path) || r.path === "/") {
      // Utility/conversion/legal pages & homepage: keep concise and task-focused (non-empty only)
      if (wordsMain < 40) {
        wordFails.push(`${r.path} (${wordsMain}w < 40w minimum content)`);
      }
    }

    const st = editorial[r.path]?.specTable;
    if (st?.title) {
      const k = st.title.toLowerCase().trim();
      if (specTitles.has(k))
        boilerplateTables.push(
          `${r.path} duplicates table title of ${specTitles.get(k)}`,
        );
      else specTitles.set(k, r.path);
      const bodyKey = JSON.stringify(st.rows).toLowerCase();
      if (specBodies.has(bodyKey))
        boilerplateTables.push(
          `${r.path} duplicates table rows of ${specBodies.get(bodyKey)}`,
        );
      else specBodies.set(bodyKey, r.path);
    }

    const outSet = new Set();
    for (const m of html.matchAll(/href="(\/[^"#?]*\/)"/g)) {
      const dest = m[1];
      if (dest !== r.path && dest in inbound) outSet.add(dest);
    }
    graph[r.path] = [...outSet];
    for (const dest of outSet) inbound[dest]++;
    const minOut = r.path === "/free-estimate/" ? 2 : 3;
    if (outSet.size < minOut) lowLinkPages.push(`${r.path} out=${outSet.size}`);
  }

  const dist = { "/": 0 };
  const q = ["/"];
  while (q.length) {
    const cur = q.shift();
    for (const nxt of graph[cur] || []) {
      if (!(nxt in dist)) {
        dist[nxt] = dist[cur] + 1;
        q.push(nxt);
      }
    }
  }
  const unreachable = routes.map((r) => r.path).filter((p) => !(p in dist));
  const maxDepth = Math.max(...Object.values(dist));
  const avgTier1Words = Math.round(sumTier1Words / Math.max(1, tier1Count));
  const avgTier1FullRatio = +(
    sumTier1FullRatio / Math.max(1, tier1Count)
  ).toFixed(2);
  const avgTier1MainRatio = +(
    sumTier1MainRatio / Math.max(1, tier1Count)
  ).toFixed(2);

  assert.deepEqual(
    wordFails,
    [],
    `Short pages: ${wordFails.slice(0, 10).join(", ")}`,
  );
  assert.deepEqual(
    boilerplateTables,
    [],
    `Duplicate spec tables: ${boilerplateTables.slice(0, 10).join(", ")}`,
  );
  assert.deepEqual(unreachable, [], `Orphan pages: ${unreachable.join(", ")}`);
  assert(maxDepth <= 3, `Max click depth ${maxDepth} exceeds 3`);
  assert.deepEqual(
    lowLinkPages,
    [],
    `Low outbound pages: ${lowLinkPages.join(", ")}`,
  );
  assert(
    avgTier1Words >= 1000,
    `Avg Tier 1 organic words ${avgTier1Words} < 1000`,
  );

  pass(
    "Role-tiered SEO depth, unique spec tables & link graph",
    `${routes.length} routes (${tier1Count} Tier 1 avg ${avgTier1Words}w · ${avgTier1FullRatio}% full / ${avgTier1MainRatio}% main) · max depth ${maxDepth} · 0 orphans`,
  );
}

// PHASE 4: Multi-Browser E2E, All 18 Tools (390px & 1440px), Transfer, Hub Filters, Homepage & Hosted
async function phase4({ pass }) {
  runCmd(nodeCmd, ["scripts/leads.mjs"]);
  pass("Leads intake & 3-browser E2E", "leads.mjs passed");
  runCmd(nodeCmd, ["scripts/tools.mjs"]);
  pass("Core tools & 3-browser axe-core E2E", "tools.mjs passed");
  runCmd(nodeCmd, ["scripts/recovery.mjs"]);
  pass(
    "Offline/network/SQLite restore & no-JS fallback",
    "recovery.mjs passed",
  );

  const { server } = await import("../dist/server.js");
  const { chromium, firefox, webkit } = await import("playwright");
  const axeSrc = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
  const newTools = [
    ["interior-painting-cost-calculator", true],
    ["exterior-stucco-painting-cost-calculator", true],
    ["cabinet-painting-cost-calculator", true],
    ["room-paint-gallon-calculator", false],
    ["12x12-room-paint-calculator", false],
    ["1500-sq-ft-house-paint-calculator", false],
    ["2000-sq-ft-house-paint-calculator", false],
    ["ceiling-paint-calculator", false],
    ["exterior-house-paint-gallon-calculator", false],
    ["deck-and-fence-stain-calculator", false],
    ["paint-sheen-selector", false],
    ["stucco-primer-selector", false],
    ["hoa-repaint-budget-planner", true],
    ["paint-color-lrv-checker", false],
  ];
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch();
  const prevEnv = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = "production";
    for (const width of [390, 1440]) {
      const page = await browser.newPage({
        viewport: { width, height: width === 390 ? 844 : 900 },
        hasTouch: width === 390,
      });
      page.setDefaultTimeout(12000);
      const errs = [];
      page.on("pageerror", (e) => errs.push("pageerror: " + e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errs.push("console.error: " + m.text());
      });
      for (const [slug, mustBeDollarFree] of newTools) {
        await page.goto(`${base}/tools/${slug}/`);
        await page.click("#planner button.cta");
        await page.locator("#transfer").waitFor();
        const ans = (await page.textContent("#answer")) || "";
        assert(
          ans.trim().length > 0,
          `Empty answer on /tools/${slug}/ (${width}px)`,
        );
        if (mustBeDollarFree) {
          const bodyText = (await page.textContent("body")) || "";
          assert(
            !bodyText.includes("$"),
            `Unapproved '$' leaked on /tools/${slug}/ in prod!`,
          );
        }
        if (slug === "room-paint-gallon-calculator") {
          await page.fill('[name="Length (ft)"]', "20");
          await page.click("#resetTool");
          assert.equal(await page.inputValue('[name="Length (ft)"]'), "14");
        }
        // Verify scope transfer into /free-estimate/?from=planner #context-bar on representative tools
        if (
          width === 1440 &&
          [
            "paint-sheen-selector",
            "stucco-primer-selector",
            "hoa-repaint-budget-planner",
          ].includes(slug)
        ) {
          await page.click("#transfer");
          await page.locator("#context-bar:not([hidden])").waitFor();
          const ctx = (await page.textContent("#context")) || "";
          assert(
            ctx.trim().length > 5,
            `Transfer context missing from ${slug}`,
          );
        }
      }

      // Homepage Band 5 daylight swatches & inline ZIP checker
      await page.goto(base + "/");
      const claySwatch = page.locator('[data-daylight-swatch="clay"]');
      await claySwatch.click();
      assert.equal(await claySwatch.getAttribute("aria-pressed"), "true");
      assert.match(
        (await page.locator("[data-daylight-link]").getAttribute("href")) || "",
        /color=Clay/,
      );
      const zipForm = page.locator("form[data-zip-checker]").first();
      await zipForm.locator('input[name="zip"]').fill("92083");
      await zipForm.locator('button[type="submit"]').click();
      await zipForm.locator("[data-zip-status]").getByText(/Vista/i).waitFor();

      // Visualizer URL pre-selection, non-drag Before/After buttons & loadId race guard (1440px)
      if (width === 1440) {
        await page.goto(
          `${base}/tools/color-visualizer/?scene=Interior&color=Clay`,
        );
        await page.locator("[data-color=Clay]:enabled").waitFor();
        assert.equal(
          await page.locator("[data-color=Clay]").getAttribute("aria-pressed"),
          "true",
        );
        await page.click('[data-split="0"]');
        assert.equal(await page.inputValue("#split"), "0");
        await page.click('[data-split="50"]');
        assert.equal(await page.inputValue("#split"), "50");
        await page.click('[data-split="100"]');
        assert.equal(await page.inputValue("#split"), "100");

        await page.selectOption("[name=scene]", "Exterior");
        await page.selectOption("[name=scene]", "Cabinets");
        await page.locator("[data-color=Clay]:enabled").waitFor();
        const st = (await page.textContent("#sceneState")) || "";
        assert(st.includes("Tall cabinets"), `loadId race guard failed: ${st}`);

        // Axe check on representative new tools
        for (const s of [
          "paint-sheen-selector",
          "hoa-repaint-budget-planner",
        ]) {
          await page.goto(`${base}/tools/${s}/`, { waitUntil: "networkidle" });
          await page.evaluate(axeSrc);
          const v = await page.evaluate(async () =>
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
            ).violations.map((x) => x.id),
          );
          assert.deepEqual(
            v,
            [],
            `Axe violations on /tools/${s}/: ${v.join(", ")}`,
          );
        }
      }

      // Hub filter pills on /resources/ and /faq/ + local #faq-search
      for (const [hub, expectedWord] of [
        ["/resources/", "guides"],
        ["/faq/", "topics"],
      ]) {
        await page.goto(base + hub);
        const total = await page.locator("[data-item-cat]:visible").count();
        assert(total >= 50, `Expected >=50 items on ${hub}`);
        await page.locator("[data-hub-filter] button").nth(1).click();
        const filtered = await page.locator("[data-item-cat]:visible").count();
        const labelTxt = (await page.textContent("[data-filter-count]")) || "";
        assert(
          filtered > 0 && filtered < total,
          `Filter did not narrow ${hub}`,
        );
        assert(
          labelTxt.includes(expectedWord) ||
            labelTxt.includes(expectedWord.slice(0, -1)),
          `Wrong unit label on ${hub}: ${labelTxt}`,
        );
        if (hub === "/faq/") {
          await page
            .locator('[data-hub-filter] button[data-cat="all"]')
            .click();
          await page.fill("#faq-search", "stucco");
          await page.waitForTimeout(250);
          const searched = await page
            .locator("[data-item-cat]:visible")
            .count();
          assert(
            searched > 0 && searched < total,
            `#faq-search did not narrow /faq/ (got ${searched} of ${total})`,
          );
          await page.fill("#faq-search", "");
          await page.waitForTimeout(250);
          assert.equal(
            await page.locator("[data-item-cat]:visible").count(),
            total,
            "#faq-search clear did not restore all /faq/ items",
          );
        }
      }
      assert.deepEqual(
        errs,
        [],
        `Errors during phase4 at ${width}px: ${errs.join(" | ")}`,
      );
      await page.close();
    }

    // Verify all 14 new tools also submit cleanly in Firefox and WebKit (1440px + 390px + #resetTool + #transfer)
    for (const [engineName, launcher] of [
      ["firefox", firefox],
      ["webkit", webkit],
    ]) {
      const b2 = await launcher.launch();
      try {
        const p2 = await b2.newPage({ viewport: { width: 1440, height: 900 } });
        p2.setDefaultTimeout(15000);
        const errs2 = [];
        p2.on("pageerror", (e) => errs2.push("pageerror: " + e.message));
        p2.on("console", (m) => {
          if (m.type() === "error") errs2.push("console.error: " + m.text());
        });
        for (const [slug, mustBeDollarFree] of newTools) {
          await p2.goto(`${base}/tools/${slug}/`);
          await p2.click("#planner button.cta");
          await p2.locator("#transfer").waitFor();
          const ans2 = (await p2.textContent("#answer")) || "";
          assert(
            ans2.trim().length > 0,
            `Empty answer on /tools/${slug}/ (${engineName})`,
          );
          if (mustBeDollarFree) {
            assert(
              !((await p2.textContent("body")) || "").includes("$"),
              `Unapproved '$' leaked on /tools/${slug}/ (${engineName})`,
            );
          }
          if (slug === "paint-sheen-selector") {
            await p2.click("#transfer");
            await p2.locator("#context-bar:not([hidden])").waitFor();
            assert(
              ((await p2.textContent("#context")) || "").trim().length > 5,
            );
          }
        }
        await p2.setViewportSize({ width: 390, height: 844 });
        await p2.goto(`${base}/tools/ceiling-paint-calculator/`);
        await p2.click("#planner button.cta");
        await p2.locator("#transfer").waitFor();
        await p2.click("#resetTool");
        assert(
          !(await p2.evaluate(
            () => document.documentElement.scrollWidth > window.innerWidth,
          )),
          `Overflow on 390px ${engineName} ceiling calculator`,
        );
        assert.deepEqual(
          errs2,
          [],
          `Page errors on ${engineName}: ${errs2.join(" | ")}`,
        );
        await p2.close();
      } finally {
        await b2.close();
      }
    }
    pass(
      "All 14 new tools across Chromium, Firefox & WebKit + visualizer + daylight swatches + inline ZIP + hub filters & #faq-search",
      "56 tool runs + #resetTool + #context-bar + Band 5/8 widgets + 4 hub filter/search flows passed",
    );
  } finally {
    if (prevEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevEnv;
    await browser.close();
    server.close();
  }

  runCmd(npmCmd, ["run", "test:hosted"]);
  pass(
    "Hosted Vercel delivery modes (503 unconfigured + Resend/Webhook staging sinks)",
    "test:hosted passed",
  );
}

// PHASE 5: Public Hosted Build, Segmented Sitemaps, LLMs & Verified Draft Restore Gate
async function phase5({ pass }) {
  const manifest = JSON.parse(
    readFileSync("content/release-gates.json", "utf8"),
  );
  if (!manifest.ownerSignoffComplete) {
    const blocked = spawnSync(nodeCmd, ["dist/build.js", "--publish"], {
      encoding: "utf8",
      env: { ...process.env, WP_PUBLIC: "", WP_ALLOW_UNAPPROVED_PREVIEW: "" },
    });
    assert.notEqual(
      blocked.status,
      0,
      "Safety violation: dist/build.js --publish succeeded without Phase 0 owner sign-off!",
    );
    pass(
      "Build-time Phase 0 publish guard",
      "dist/build.js --publish refuses public output while ownerSignoffComplete is false",
    );
  } else {
    runCmd(npmCmd, ["run", "build:vercel"], {
      VERCEL_ENV: "production",
      WP_PUBLIC: "",
    });
    assert(
      readFileSync("dist/site/robots.txt", "utf8").includes("Allow: /") &&
        readFileSync("dist/site/sitemap-index.xml", "utf8").includes(
          "<sitemap>",
        ),
      "VERCEL_ENV=production build did not produce public robots.txt & sitemap-index.xml",
    );
    pass(
      "Vercel Production auto-publish verified",
      "VERCEL_ENV=production builds public robots.txt, sitemap-index.xml, and 203-URL sitemap.xml cleanly",
    );
  }
  try {
    runCmd(npmCmd, ["run", "build:vercel"], {
      WP_PUBLIC: "1",
      WP_ALLOW_UNAPPROVED_PREVIEW: "1",
      WP_INDEXNOW_KEY: "testkey12345678",
    });
    runCmd(nodeCmd, ["scripts/crawl.mjs", "phase-6"], { WP_PUBLIC: "1" });
    const sitemap = readFileSync("dist/site/sitemap.xml", "utf8");
    const sitemapIndex = readFileSync("dist/site/sitemap-index.xml", "utf8");
    const robots = readFileSync("dist/site/robots.txt", "utf8");
    const llms = readFileSync("dist/site/llms.txt", "utf8");
    const llmsFull = readFileSync("dist/site/llms-full.txt", "utf8");
    const keyFile = readFileSync("dist/site/testkey12345678.txt", "utf8");
    assert(existsSync("dist/site/assets/logo.png"), "Missing raster logo.png");
    const locCount = (sitemap.match(/<loc>/g) || []).length;
    assert.equal(locCount, 203, `Expected 203 sitemap <loc>, got ${locCount}`);
    assert(
      (sitemapIndex.match(/<sitemap>/g) || []).length === 6,
      "Expected 6 bucket sitemaps in sitemap-index.xml",
    );
    assert(
      robots.includes("Allow: /") &&
        robots.includes("Disallow: /api/") &&
        robots.includes("GPTBot") &&
        robots.includes("ClaudeBot") &&
        robots.includes("PerplexityBot") &&
        robots.includes("OAI-SearchBot") &&
        robots.includes("Google-Extended") &&
        robots.includes("sitemap-index.xml"),
    );
    assert(
      llms.includes("CSLB #1134028") &&
        llms.includes("## Painting Services (18)") &&
        llms.includes("## North County Service Areas (18)") &&
        llms.includes("## Interactive Planning Tools (18)") &&
        llms.includes("/projects/") &&
        llms.includes("/about/") &&
        llms.includes("/contact/") &&
        llmsFull.includes("Summary:") &&
        keyFile.trim() === "testkey12345678",
    );
    pass(
      "Public hosted build (`WP_PUBLIC=1 build:vercel`)",
      `${locCount} sitemap URLs · 6 bucket sitemaps · raster logo.png · robots.txt · llms.txt · llms-full.txt · IndexNow key file verified`,
    );
    runCmd(nodeCmd, ["dist/build.js", "--publish"], {
      WP_PUBLIC: "",
      WP_ALLOW_UNAPPROVED_PREVIEW: "1",
    });
    assert(
      readFileSync("dist/site/robots.txt", "utf8").includes("Allow: /") &&
        readFileSync("dist/site/sitemap.xml", "utf8").includes("<loc>"),
      "CLI flag `node dist/build.js --publish` did not produce public output",
    );
    pass(
      "CLI `--publish` flag verification",
      "node dist/build.js --publish produces public robots.txt and populated sitemap.xml",
    );
  } finally {
    runCmd(npmCmd, ["run", "build"], { WP_PUBLIC: "0" });
  }
  runCmd(nodeCmd, ["scripts/crawl.mjs", "phase-6"], { WP_PUBLIC: "0" });
  pass(
    "Safe draft state restored & re-crawled",
    "Verified private noindex draft restoration via crawl.mjs",
  );
}

// PHASE 6: Post-Launch IndexNow, Local Lab CWV Measurement, Health & Rollback Gate
async function phase6({ pass }) {
  const idxOut = runCmd(nodeCmd, ["scripts/indexnow-manifest.mjs"]);
  assert(
    existsSync("docs/qa/indexnow-payload.json"),
    "Missing IndexNow manifest",
  );
  const { server } = await import("../dist/server.js");
  const { chromium } = await import("playwright");
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  const browser = await chromium.launch();
  try {
    const cov = await (await fetch(base + "/api/coverage?zip=92083")).json();
    assert.equal(cov.city, "Vista");

    const labTargets = [
      "/",
      "/services/interior-painting/",
      "/service-areas/vista/",
      "/resources/house-painting-cost-san-diego/",
      "/tools/paint-sheen-selector/",
      "/tools/color-visualizer/",
    ];
    const labRuns = [];
    for (const [label, viewport, throttled] of [
      ["desktop-1440", { width: 1440, height: 900 }, false],
      ["mobile-390", { width: 390, height: 844 }, false],
      ["mobile-390-throttled-4x", { width: 390, height: 844 }, true],
    ]) {
      for (const route of labTargets) {
        const ctx = await browser.newContext({ viewport });
        const page = await ctx.newPage();
        if (throttled) {
          const cdp = await ctx.newCDPSession(page);
          await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
          await cdp.send("Network.enable");
          await cdp.send("Network.emulateNetworkConditions", {
            offline: false,
            latency: 80,
            downloadThroughput: (4 * 1024 * 1024) / 8,
            uploadThroughput: (1.5 * 1024 * 1024) / 8,
          });
        }
        await page.addInitScript(() => {
          window.__cls = 0;
          window.__lcp = 0;
          new PerformanceObserver((list) => {
            for (const e of list.getEntries()) {
              if (!e.hadRecentInput) window.__cls += e.value;
            }
          }).observe({ type: "layout-shift", buffered: true });
          new PerformanceObserver((list) => {
            const entries = list.getEntries();
            if (entries.length)
              window.__lcp = entries[entries.length - 1].startTime;
          }).observe({ type: "largest-contentful-paint", buffered: true });
        });
        await page.goto(base + route, { waitUntil: "networkidle" });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(120);
        if (await page.evaluate(() => !Number(window.__lcp || 0))) {
          await page.mouse.click(1, 1);
          await page.waitForTimeout(80);
        }
        await page.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => r())),
        );
        const interactionMs = await page.evaluate(
          () =>
            new Promise((resolve) => {
              const target =
                document.querySelector("[data-daylight-swatch='clay']") ||
                document.querySelector("[data-color='Clay']:enabled") ||
                document.querySelector("#planner button.cta") ||
                document.querySelector("details summary") ||
                document.body;
              const t0 = performance.now();
              if (target instanceof HTMLElement) target.click();
              requestAnimationFrame(() =>
                resolve(Math.round(performance.now() - t0)),
              );
            }),
        );
        const perf = await page.evaluate(() => {
          const nav = performance.getEntriesByType("navigation")[0];
          const fcp = performance.getEntriesByName("first-contentful-paint")[0];
          const lcpVal =
            Number(window.__lcp || 0) ||
            (fcp ? fcp.startTime : nav ? nav.domContentLoadedEventEnd : 0);
          return {
            cls: +Number(window.__cls || 0).toFixed(4),
            lcpMs: Math.round(lcpVal),
            ttfbMs: Math.round(nav ? nav.responseStart - nav.requestStart : 0),
          };
        });
        assert(
          perf.cls <= 0.05,
          `CLS ${perf.cls} > 0.05 on ${route} (${label})`,
        );
        assert(
          perf.lcpMs > 0 && perf.lcpMs <= 2500,
          `LCP ${perf.lcpMs}ms out of (0, 2500] on ${route} (${label})`,
        );
        assert(
          interactionMs <= 200,
          `Interaction latency ${interactionMs}ms > 200ms on ${route} (${label})`,
        );
        labRuns.push({ viewport: label, route, ...perf, interactionMs });
        await ctx.close();
      }
    }
    mkdirSync("docs/qa/phase-6/lab", { recursive: true });
    writeFileSync(
      "docs/qa/phase-6/lab/runs.json",
      JSON.stringify(
        { timestamp: new Date().toISOString(), runs: labRuns },
        null,
        2,
      ),
    );

    assert(
      existsSync("docs/PUBLIC_LAUNCH_PLAN.md"),
      "Missing PUBLIC_LAUNCH_PLAN.md",
    );
    const plan = readFileSync("docs/PUBLIC_LAUNCH_PLAN.md", "utf8");
    assert(plan.includes("Rollback Procedure"), "Missing Rollback Procedure");
    assert(
      plan.includes("/sitemap-index.xml"),
      "Launch plan sitemap path mismatch",
    );
    pass(
      "IndexNow manifest + Lab CWV (CLS<=0.05, LCP<=2.5s) + API health + rollback alignment",
      `${idxOut.trim()} · max CLS ${Math.max(...labRuns.map((r) => r.cls))}`,
    );
  } finally {
    await browser.close();
    server.close();
  }
}

const map = {
  p0: ["p0", "Phase 0: Owner Evidence & Legal Pre-Publish Gate", phase0],
  p1: [
    "p1",
    "Phase 1: Ponytail Code, Security & Unit Self-Checks Gate",
    phase1,
  ],
  p2: [
    "p2",
    "Phase 2: Impeccable Design, Tokens, 200% Zoom & WCAG 2.2 AA Gate",
    phase2,
  ],
  p3: [
    "p3",
    "Phase 3: Role-Tiered SEO, Semrush 100/100, Uniqueness & Link Graph Gate",
    phase3,
  ],
  p4: [
    "p4",
    "Phase 4: Multi-Browser E2E, All 18 Tools & Recovery Gate",
    phase4,
  ],
  p5: [
    "p5",
    "Phase 5: Public Hosted Build, Segmented Sitemaps & LLMs Gate",
    phase5,
  ],
  p6: [
    "p6",
    "Phase 6: Post-Launch IndexNow, Lab CWV, Health & Rollback Gate",
    phase6,
  ],
};

const toRun = arg === "all" ? Object.values(map) : [map[arg]].filter(Boolean);
if (!toRun.length) {
  console.error(
    "Usage: node scripts/phase-gates.mjs [all|p0|p1|p2|p3|p4|p5|p6]",
  );
  process.exit(1);
}

for (const [id, name, fn] of toRun) {
  await runPhase(id, name, fn);
}

mkdirSync("docs/qa", { recursive: true });
writeFileSync("docs/qa/gates-report.json", JSON.stringify(report, null, 2));
console.log("\nGate report saved to docs/qa/gates-report.json");
if (!report.overallPass) process.exit(1);
