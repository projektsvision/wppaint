import { execFileSync, fork } from "node:child_process";
import { once } from "node:events";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");
const DIST_SITE = path.join(REPO_ROOT, "dist", "site");
const SUMMARY_PATH = path.join(REPO_ROOT, "docs", "qa", "lhci", "summary.json");

const CATEGORIES = ["performance", "accessibility", "best-practices", "seo"];

const PILOT_PATHS = [
  "/",
  "/services/cabinet-refinishing/",
  "/tools/color-visualizer/",
  "/free-estimate/",
];

const FALLBACK_REPRESENTATIVE_PATHS = [
  "/",
  "/free-estimate/",
  "/contact/",
  "/services/",
  "/services/cabinet-refinishing/",
  "/services/commercial-painting/",
  "/services/hoa-painting/",
  "/projects/",
  "/projects/exterior-home-transformation/",
  "/service-areas/",
  "/service-areas/vista/",
  "/service-areas/carlsbad/",
  "/resources/",
  "/resources/house-painting-cost-san-diego/",
  "/faq/",
  "/faq/how-should-homeowners-store-leftover-touch-up-paint-properly/",
  "/tools/",
  "/tools/painting-cost-calculator/",
  "/tools/color-visualizer/",
  "/tools/service-area-checker/",
  "/about/",
  "/our-process/",
  "/reviews/",
  "/privacy-policy/",
  "/sitemap/",
];

const NON_INDEXABLE_ROUTES = [
  {
    path: "/privacy-policy/",
    expectedStatus: 200,
    justification:
      "Legal policy page intentionally marked noindex (Section 10.4).",
  },
  {
    path: "/terms/",
    expectedStatus: 200,
    justification:
      "Legal terms page intentionally marked noindex (Section 10.4).",
  },
  {
    path: "/missing/",
    expectedStatus: 404,
    justification:
      "Error state must serve true HTTP 404 with noindex (Section 6 & 10.4).",
  },
];

const BUDGET_LIMITS_KIB = {
  mobileHero: 180,
  desktopHero: 320,
  cardImage: 80,
  criticalFonts: 90,
  firstRouteJs: 110,
  initialMobileTransfer: 650,
};

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
};

const COMPRESSIBLE_EXTS = new Set([
  ".html",
  ".css",
  ".js",
  ".mjs",
  ".json",
  ".xml",
  ".txt",
  ".svg",
]);

function parseArgs(argv) {
  const opts = { mode: "representative", runs: null, workers: 4 };
  for (const arg of argv) {
    if (arg.startsWith("--mode=")) {
      opts.mode = arg.slice("--mode=".length);
    } else if (arg.startsWith("--runs=")) {
      opts.runs = Number.parseInt(arg.slice("--runs=".length), 10);
    } else if (arg.startsWith("--workers=")) {
      opts.workers = Number.parseInt(arg.slice("--workers=".length), 10);
    } else {
      throw new Error(
        `Unknown argument: ${arg}. Usage: node scripts/lhci-runner.mjs [--mode=pilot|representative|full] [--runs=3] [--workers=4]`,
      );
    }
  }
  if (!["pilot", "representative", "full"].includes(opts.mode)) {
    throw new Error(
      `Invalid --mode=${opts.mode}. Expected pilot, representative, or full.`,
    );
  }
  if (opts.runs !== null && (!Number.isInteger(opts.runs) || opts.runs < 1)) {
    throw new Error(`Invalid --runs=${opts.runs}. Expected integer >= 1.`);
  }
  if (!Number.isInteger(opts.workers) || opts.workers < 1) {
    throw new Error(
      `Invalid --workers=${opts.workers}. Expected integer >= 1.`,
    );
  }
  return opts;
}

function resolveModule(relPath) {
  const candidates = [
    path.join(REPO_ROOT, "node_modules", relPath),
    path.resolve(REPO_ROOT, "..", "node_modules", relPath),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(
    `Could not find ${relPath} in ${candidates.join(" or ")}.`,
  );
}

async function loadDependencies() {
  const lhEntry = resolveModule("lighthouse/core/index.js");
  const lhPkgPath = resolveModule("lighthouse/package.json");
  const desktopCfgPath = resolveModule(
    "lighthouse/core/config/desktop-config.js",
  );
  const chromeLauncherPath = resolveModule("chrome-launcher/dist/index.js");

  const [{ default: lighthouse }, { default: desktopConfig }, chromeLauncher] =
    await Promise.all([
      import(pathToFileURL(lhEntry).href),
      import(pathToFileURL(desktopCfgPath).href),
      import(pathToFileURL(chromeLauncherPath).href),
    ]);
  const lhPkg = JSON.parse(readFileSync(lhPkgPath, "utf8"));
  return { lighthouse, desktopConfig, chromeLauncher, lhPkg };
}

async function resolveChromePath(chromeLauncher) {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  try {
    const { chromium } = await import("playwright");
    const defaultPwPath = chromium.executablePath();
    if (defaultPwPath && existsSync(defaultPwPath)) return defaultPwPath;
  } catch {
    // Fall through to system Chrome detection.
  }
  const systemPaths = chromeLauncher.Launcher?.getInstallations?.() || [];
  if (systemPaths.length > 0 && existsSync(systemPaths[0])) {
    return systemPaths[0];
  }
  throw new Error(
    "No Chromium/Chrome binary found via CHROME_PATH, Playwright, or chrome-launcher.",
  );
}

function loadLhciConfig(filename) {
  const fullPath = path.join(REPO_ROOT, filename);
  const cfg = JSON.parse(readFileSync(fullPath, "utf8"));
  const collect = cfg?.ci?.collect;
  const assertions = cfg?.ci?.assert?.assertions;
  if (!collect || !assertions) {
    throw new Error(`Invalid LHCI config in ${filename}.`);
  }
  for (const cat of CATEGORIES) {
    const rule = assertions[`categories:${cat}`];
    if (!Array.isArray(rule) || rule[0] !== "error" || !rule[1]) {
      throw new Error(
        `Missing required error assertion categories:${cat} in ${filename}.`,
      );
    }
  }
  return {
    file: filename,
    numberOfRuns: collect.numberOfRuns ?? 3,
    preset: collect.settings?.preset || "mobile",
    onlyCategories: collect.settings?.onlyCategories || CATEGORIES,
    assertions,
    outputDir: path.resolve(
      REPO_ROOT,
      cfg?.ci?.upload?.outputDir ||
        `docs/qa/lhci/${collect.settings?.preset === "desktop" ? "desktop" : "mobile"}`,
    ),
  };
}

function loadIndexableRoutes(mode) {
  const allRoutes = JSON.parse(
    readFileSync(path.join(REPO_ROOT, "content", "routes.json"), "utf8"),
  );
  const legalPaths = new Set(
    allRoutes.filter((r) => r.group === "legal").map((r) => r.path),
  );
  const validPaths = new Set(allRoutes.map((r) => r.path));

  if (mode === "pilot") {
    for (const p of PILOT_PATHS) {
      if (!validPaths.has(p)) {
        throw new Error(`Pilot path ${p} missing from content/routes.json.`);
      }
    }
    return [...PILOT_PATHS];
  }

  if (mode === "representative") {
    const inventoryCandidates = [
      path.join(REPO_ROOT, "WEST_PACIFIC_ROUTES.json"),
      path.resolve(REPO_ROOT, "..", "WEST_PACIFIC_ROUTES.json"),
      path.join(os.homedir(), "Downloads", "WEST_PACIFIC_ROUTES.json"),
    ];
    let repPaths = FALLBACK_REPRESENTATIVE_PATHS;
    for (const candidate of inventoryCandidates) {
      if (existsSync(candidate)) {
        const inv = JSON.parse(readFileSync(candidate, "utf8"));
        if (
          Array.isArray(inv.representativePaths) &&
          inv.representativePaths.length
        ) {
          repPaths = inv.representativePaths;
          break;
        }
      }
    }
    const indexable = repPaths.filter((p) => !legalPaths.has(p));
    for (const p of indexable) {
      if (!validPaths.has(p)) {
        throw new Error(
          `Representative path ${p} missing from content/routes.json.`,
        );
      }
    }
    return indexable;
  }

  return allRoutes.filter((r) => r.group !== "legal").map((r) => r.path);
}

function readVercelConfig() {
  const vercelPath = path.join(REPO_ROOT, "vercel.json");
  const cfg = JSON.parse(readFileSync(vercelPath, "utf8"));
  const globalHeaders = {};
  const globalRule = (cfg.headers || []).find((h) => h.source === "/(.*)");
  for (const h of globalRule?.headers || []) {
    if (h.key.toLowerCase() === "x-robots-tag") continue;
    if (h.key.toLowerCase() === "content-security-policy") {
      // Omit upgrade-insecure-requests on local HTTP loopback so subresources stay on http://127.0.0.1.
      globalHeaders[h.key] = h.value.replace(
        /;\s*upgrade-insecure-requests\b/i,
        "",
      );
      continue;
    }
    globalHeaders[h.key] = h.value;
  }

  const redirects = new Map();
  for (const r of cfg.redirects || []) {
    if (r.has) continue;
    redirects.set(r.source, {
      destination: r.destination,
      status: r.permanent ? 308 : 307,
    });
  }
  return { globalHeaders, redirects };
}

async function startStaticServer() {
  if (!existsSync(path.join(DIST_SITE, "index.html"))) {
    throw new Error(
      `Missing production build at ${DIST_SITE}. Run npm run build first.`,
    );
  }
  const { globalHeaders, redirects } = readVercelConfig();
  let apiHandler = null;
  const apiEntry = path.join(REPO_ROOT, "api", "[endpoint].js");
  if (
    existsSync(apiEntry) &&
    existsSync(path.join(REPO_ROOT, "dist", "hosted.js"))
  ) {
    try {
      apiHandler = (await import(pathToFileURL(apiEntry).href)).default;
    } catch {
      apiHandler = null;
    }
  }

  const fileCache = new Map();
  const notFoundHtml = existsSync(path.join(DIST_SITE, "404.html"))
    ? readFileSync(path.join(DIST_SITE, "404.html"))
    : Buffer.from(
        '<!doctype html><html lang="en"><head><meta name="robots" content="noindex,nofollow"><title>Not Found</title></head><body><h1>404</h1></body></html>',
      );
  const notFoundGzip = gzipSync(notFoundHtml);

  function loadFile(absPath) {
    const cached = fileCache.get(absPath);
    if (cached) return cached;
    const raw = readFileSync(absPath);
    const ext = path.extname(absPath).toLowerCase();
    const entry = {
      raw,
      gzip: COMPRESSIBLE_EXTS.has(ext) ? gzipSync(raw) : null,
      mime: MIME_TYPES[ext] || "application/octet-stream",
    };
    fileCache.set(absPath, entry);
    return entry;
  }

  const server = createServer((req, res) => {
    const rawUrl = req.url || "/";
    if (apiHandler && rawUrl.startsWith("/api/")) {
      return apiHandler(req, res);
    }

    for (const [k, v] of Object.entries(globalHeaders)) {
      res.setHeader(k, v);
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405).end();
      return;
    }

    let url;
    try {
      url = new URL(rawUrl, "http://127.0.0.1");
    } catch {
      res.writeHead(400).end();
      return;
    }

    const pathname = decodeURIComponent(url.pathname);
    const redirect = redirects.get(pathname);
    if (redirect) {
      res.writeHead(redirect.status, {
        Location: redirect.destination + url.search,
      });
      res.end();
      return;
    }

    const normalized = path.posix.normalize(pathname);
    if (!normalized.startsWith("/") || normalized.includes("..")) {
      res.writeHead(400).end();
      return;
    }

    const targetRel = normalized.endsWith("/")
      ? `${normalized}index.html`
      : normalized;
    const absPath = path.resolve(DIST_SITE, `.${targetRel}`);

    if (!absPath.startsWith(DIST_SITE)) {
      res.writeHead(403).end();
      return;
    }

    // Enforce Vercel trailingSlash: true for directory routes without extension.
    if (!existsSync(absPath) || statSync(absPath).isDirectory()) {
      const withSlashIndex = path.resolve(
        DIST_SITE,
        `.${normalized.replace(/\/?$/, "/")}`,
        "index.html",
      );
      if (
        !normalized.endsWith("/") &&
        !path.extname(normalized) &&
        withSlashIndex.startsWith(DIST_SITE) &&
        existsSync(withSlashIndex)
      ) {
        res.writeHead(308, { Location: `${normalized}/${url.search}` });
        res.end();
        return;
      }

      const acceptsGzip = /\bgzip\b/i.test(
        req.headers["accept-encoding"] || "",
      );
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.setHeader("Vary", "Accept-Encoding");
      if (acceptsGzip) res.setHeader("Content-Encoding", "gzip");
      res.writeHead(404);
      res.end(
        req.method === "HEAD"
          ? undefined
          : acceptsGzip
            ? notFoundGzip
            : notFoundHtml,
      );
      return;
    }

    if (normalized.startsWith("/assets/")) {
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    } else if (/\.(?:css|js)$/i.test(normalized)) {
      res.setHeader(
        "Cache-Control",
        "public, max-age=86400, stale-while-revalidate=604800",
      );
    } else {
      res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    }

    const entry = loadFile(absPath);
    const useGzip =
      entry.gzip !== null &&
      /\bgzip\b/i.test(req.headers["accept-encoding"] || "");
    if (entry.gzip !== null) res.setHeader("Vary", "Accept-Encoding");
    if (useGzip) res.setHeader("Content-Encoding", "gzip");
    res.writeHead(200, { "Content-Type": entry.mime });
    res.end(
      req.method === "HEAD" ? undefined : useGzip ? entry.gzip : entry.raw,
    );
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

function slugForPath(routePath) {
  const clean = routePath
    .replace(/^\/|\/$/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-");
  return clean || "home";
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

function toKiB(bytes) {
  return Number((bytes / 1024).toFixed(2));
}

function extractFailingAudits(lhr, categories = CATEGORIES) {
  const failing = [];
  const seen = new Set();
  for (const catId of categories) {
    const cat = lhr.categories?.[catId];
    if (!cat) continue;
    for (const ref of cat.auditRefs || []) {
      const audit = lhr.audits?.[ref.id];
      if (!audit || audit.score === null || audit.score === undefined) continue;
      if (audit.score >= 1) continue;
      if (ref.weight === 0 && cat.score === 1) continue;
      const key = `${catId}:${ref.id}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const rawItems = Array.isArray(audit.details?.items)
        ? audit.details.items
        : [];
      const items = rawItems.slice(0, 8).map((item) => {
        if (item?.node) {
          return {
            selector: item.node.selector,
            snippet: item.node.snippet,
            explanation: item.node.explanation,
          };
        }
        return {
          url: item?.url || item?.sourceLocation?.url,
          description: item?.description,
          source: item?.source,
          label: item?.label,
          wastedBytes: item?.wastedBytes,
          wastedMs: item?.wastedMs,
        };
      });

      failing.push({
        category: catId,
        id: ref.id,
        weight: ref.weight,
        title: audit.title,
        score: audit.score,
        displayValue: audit.displayValue || null,
        numericValue:
          typeof audit.numericValue === "number"
            ? Number(audit.numericValue.toFixed(2))
            : null,
        items,
      });
    }
  }
  return failing;
}

function getMainDocStatus(lhr, requestedUrl) {
  const items = lhr.audits?.["network-requests"]?.details?.items || [];
  const docReq =
    items.find(
      (i) => i.resourceType === "Document" && i.url === lhr.finalDisplayedUrl,
    ) ||
    items.find((i) => i.resourceType === "Document" && i.url === requestedUrl) ||
    items.find((i) => i.resourceType === "Document");
  return docReq?.statusCode ?? null;
}

function getTotalTransferBytes(lhr) {
  const items = lhr.audits?.["network-requests"]?.details?.items || [];
  return items
    .filter((i) => i.statusCode > 0 && !String(i.url || "").startsWith("data:"))
    .reduce((sum, i) => sum + (i.transferSize || 0), 0);
}

function isOnlyExpected404ConsoleError(lhr, expectedUrl) {
  const bpAudits = lhr.categories?.["best-practices"]?.auditRefs || [];
  for (const ref of bpAudits) {
    if (ref.weight === 0) continue;
    const audit = lhr.audits?.[ref.id];
    if (!audit || audit.score === null || audit.score === 1) continue;
    if (ref.id !== "errors-in-console") return false;
    const items = audit.details?.items || [];
    if (!items.length) return false;
    const allExpected = items.every(
      (item) =>
        item?.source === "network" &&
        /status of 404/i.test(String(item?.description || "")) &&
        (!item?.sourceLocation?.url || item.sourceLocation.url === expectedUrl),
    );
    if (!allExpected) return false;
  }
  return true;
}

function buildLighthouseConfig(device, desktopConfig, extraSettings = {}) {
  if (device === "desktop") {
    return {
      ...desktopConfig,
      settings: {
        ...desktopConfig.settings,
        ...extraSettings,
      },
    };
  }
  if (Object.keys(extraSettings).length === 0) return undefined;
  return {
    extends: "lighthouse:default",
    settings: extraSettings,
  };
}

function extractBudgetMetrics(lhr, baseUrl) {
  const items = (lhr.audits?.["network-requests"]?.details?.items || []).filter(
    (i) => i.statusCode > 0 && !String(i.url || "").startsWith("data:"),
  );

  // Locate hero URL(s) from LCP element snippet, falling back to first raster image.
  const lcpNode =
    lhr.audits?.["largest-contentful-paint-element"]?.details?.items?.[0]
      ?.items?.[0]?.node ||
    lhr.audits?.["largest-contentful-paint-element"]?.details?.items?.[0]?.node;
  const lcpSnippet = String(lcpNode?.snippet || "");

  const rasterImages = items.filter((i) => {
    if (i.resourceType !== "Image") return false;
    const pathname = new URL(i.url).pathname.toLowerCase();
    return !pathname.endsWith(".svg") && !pathname.endsWith(".ico");
  });

  const heroMatches = rasterImages.filter((img) => {
    const rel = new URL(img.url).pathname;
    return lcpSnippet.includes(rel);
  });
  const heroItems = heroMatches.length ? heroMatches : rasterImages.slice(0, 1);
  const heroUrls = new Set(heroItems.map((i) => i.url));
  const cardItems = rasterImages.filter((i) => !heroUrls.has(i.url));

  const fontItems = items.filter(
    (i) =>
      i.resourceType === "Font" ||
      /\.(?:woff2?|ttf|otf)$/i.test(new URL(i.url).pathname),
  );
  const jsItems = items.filter((i) => i.resourceType === "Script");

  const sumBytes = (list) => list.reduce((s, i) => s + (i.transferSize || 0), 0);
  const mapList = (list) =>
    list.map((i) => ({
      path: i.url.replace(baseUrl, ""),
      bytes: i.transferSize || 0,
      kib: toKiB(i.transferSize || 0),
    }));

  return {
    heroBytes: sumBytes(heroItems),
    heroRequests: mapList(heroItems),
    cardImages: mapList(cardItems),
    fontBytes: sumBytes(fontItems),
    fontRequests: mapList(fontItems),
    jsBytes: sumBytes(jsItems),
    jsRequests: mapList(jsItems),
    totalBytes: sumBytes(items),
    requestCount: items.length,
  };
}

async function safeKillChrome(chrome) {
  if (!chrome) return;
  try {
    await chrome.kill();
  } catch {
    // Windows temp-dir cleanup occasionally throws EBUSY after Chrome exits.
  }
}

// Each worker runs in its own OS process so Lighthouse's global performance marks never collide.
async function runWorkerProcess() {
  const { lighthouse, desktopConfig, chromeLauncher } = await loadDependencies();
  const chromePath = process.env.LHCI_CHROME_PATH;
  const chrome = await chromeLauncher.launch({
    chromePath,
    chromeFlags: [
      "--headless=new",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-dev-shm-usage",
    ],
  });

  const cleanup = async () => {
    await safeKillChrome(chrome);
  };
  process.once("disconnect", async () => {
    await cleanup();
    process.exit(0);
  });

  process.on("message", async (msg) => {
    if (msg?.type === "shutdown") {
      await cleanup();
      process.exit(0);
    }
    if (msg?.type !== "audit") return;

    try {
      const lhResult = await lighthouse(
        msg.url,
        {
          port: chrome.port,
          output: "json",
          logLevel: "error",
          onlyCategories: msg.onlyCategories || CATEGORIES,
          disableStorageReset: false,
        },
        buildLighthouseConfig(
          msg.device,
          desktopConfig,
          msg.extraSettings || {},
        ),
      );
      const lhr = lhResult.lhr;
      if (msg.reportAbs) {
        writeFileSync(msg.reportAbs, gzipSync(JSON.stringify(lhr)));
      }

      const data = {
        lighthouseVersion: lhr.lighthouseVersion,
        hostUserAgent: lhr.environment?.hostUserAgent || null,
        presetMeta: {
          formFactor: lhr.configSettings?.formFactor,
          throttlingMethod: lhr.configSettings?.throttlingMethod,
          throttling: lhr.configSettings?.throttling,
          screenEmulation: lhr.configSettings?.screenEmulation,
        },
        statusCode: getMainDocStatus(lhr, msg.url),
        finalUrl: lhr.finalDisplayedUrl,
        formFactor: lhr.configSettings?.formFactor ?? null,
        runtimeError: lhr.runtimeError || null,
        scores: Object.fromEntries(
          CATEGORIES.map((c) => [c, lhr.categories?.[c]?.score ?? null]),
        ),
        lcpMs: Math.round(
          lhr.audits?.["largest-contentful-paint"]?.numericValue ?? 0,
        ),
        cls: Number(
          (
            lhr.audits?.["cumulative-layout-shift"]?.numericValue ?? 0
          ).toFixed(4),
        ),
        tbtMs: Math.round(
          lhr.audits?.["total-blocking-time"]?.numericValue ?? 0,
        ),
        transferKiB: toKiB(getTotalTransferBytes(lhr)),
        failingAudits: extractFailingAudits(
          lhr,
          msg.failCategories || CATEGORIES,
        ),
        onlyExpected404Console: msg.checkExpected404
          ? isOnlyExpected404ConsoleError(lhr, msg.url)
          : false,
        budgetMetrics: msg.extractBudget
          ? extractBudgetMetrics(lhr, msg.baseUrl)
          : null,
      };
      process.send({ id: msg.id, ok: true, data });
    } catch (err) {
      process.send({
        id: msg.id,
        ok: false,
        error: err instanceof Error ? err.stack || err.message : String(err),
      });
    }
  });

  process.send({ type: "ready" });
}

async function spawnWorker(chromePath, activeWorkers) {
  const child = fork(__filename, ["--internal-worker"], {
    env: { ...process.env, LHCI_CHROME_PATH: chromePath },
    stdio: ["ignore", "inherit", "inherit", "ipc"],
  });
  activeWorkers.add(child);

  let nextId = 1;
  const pending = new Map();

  child.on("message", (msg) => {
    if (msg?.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.ok) resolve(msg.data);
      else reject(new Error(msg.error || "Worker audit failed"));
    }
  });

  child.on("exit", (code) => {
    activeWorkers.delete(child);
    for (const { reject } of pending.values()) {
      reject(new Error(`Worker exited unexpectedly with code ${code}`));
    }
    pending.clear();
  });

  await new Promise((resolve, reject) => {
    const onMsg = (msg) => {
      if (msg?.type === "ready") {
        child.off("message", onMsg);
        child.off("exit", onEarlyExit);
        resolve();
      }
    };
    const onEarlyExit = (code) => {
      child.off("message", onMsg);
      reject(new Error(`Worker failed to start (exit ${code})`));
    };
    child.on("message", onMsg);
    child.once("exit", onEarlyExit);
  });

  return {
    audit(payload) {
      const id = nextId++;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        child.send({ type: "audit", id, ...payload });
      });
    },
    async close() {
      if (child.exitCode !== null || child.killed) return;
      const done = once(child, "exit").catch(() => {});
      try {
        child.send({ type: "shutdown" });
      } catch {
        child.kill();
      }
      await Promise.race([
        done,
        new Promise((r) => setTimeout(() => { child.kill(); r(); }, 4000)),
      ]);
    },
  };
}

async function runProcessPool({
  tasks,
  workers,
  chromePath,
  activeWorkers,
  workerFn,
}) {
  const count = Math.max(1, Math.min(workers, tasks.length));
  let cursor = 0;
  const results = new Array(tasks.length);

  // Boot all isolated Chrome workers first so cold-start CPU spikes do not skew run 1 traces.
  const pool = await Promise.all(
    Array.from({ length: count }, () => spawnWorker(chromePath, activeWorkers)),
  );
  try {
    await Promise.all(
      pool.map(async (worker) => {
        while (true) {
          const idx = cursor++;
          if (idx >= tasks.length) break;
          results[idx] = await workerFn(tasks[idx], worker);
        }
      }),
    );
  } finally {
    await Promise.all(pool.map((w) => w.close()));
  }
  return results;
}

function getGitInfo() {
  const runGit = (args) => {
    try {
      return execFileSync("git", args, {
        cwd: REPO_ROOT,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      }).trim();
    } catch {
      return null;
    }
  };
  return {
    commit: runGit(["rev-parse", "HEAD"]),
    shortCommit: runGit(["rev-parse", "--short", "HEAD"]),
    branch: runGit(["branch", "--show-current"]),
    dirty: Boolean(runGit(["status", "--porcelain"])),
  };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const { chromeLauncher, lhPkg } = await loadDependencies();
  const chromePath = await resolveChromePath(chromeLauncher);

  const mobileCfg = loadLhciConfig(".lighthouserc.mobile.json");
  const desktopCfg = loadLhciConfig(".lighthouserc.desktop.json");
  const runs = opts.runs ?? mobileCfg.numberOfRuns;

  if (mobileCfg.preset !== "mobile" && mobileCfg.preset !== undefined) {
    throw new Error(
      `.lighthouserc.mobile.json must use mobile preset, got ${mobileCfg.preset}.`,
    );
  }
  if (desktopCfg.preset !== "desktop") {
    throw new Error(
      `.lighthouserc.desktop.json must set preset: "desktop", got ${desktopCfg.preset}.`,
    );
  }

  const indexableUrls = loadIndexableRoutes(opts.mode);

  // Prepare isolated mobile & desktop output directories.
  rmSync(mobileCfg.outputDir, { recursive: true, force: true });
  rmSync(desktopCfg.outputDir, { recursive: true, force: true });
  mkdirSync(mobileCfg.outputDir, { recursive: true });
  mkdirSync(desktopCfg.outputDir, { recursive: true });
  mkdirSync(path.dirname(SUMMARY_PATH), { recursive: true });

  const { server, baseUrl } = await startStaticServer();
  const activeWorkers = new Set();

  const onSignal = () => {
    for (const child of activeWorkers) child.kill();
    server.close();
    process.exit(130);
  };
  process.once("SIGINT", onSignal);
  process.once("SIGTERM", onSignal);

  const failures = [];
  const presetMetadata = {};
  let chromeUserAgent = null;
  let lighthouseVersion = lhPkg.version;

  try {
    console.log(
      `[LHCI] mode=${opts.mode} indexable=${indexableUrls.length} nonIndexable=${NON_INDEXABLE_ROUTES.length} runs=${runs} workers=${opts.workers} origin=${baseUrl}`,
    );

    async function auditDeviceBatch(device, lhciCfg) {
      return runProcessPool({
        tasks: indexableUrls,
        workers: opts.workers,
        chromePath,
        activeWorkers,
        workerFn: async (routePath, worker) => {
          const requestedUrl = baseUrl + routePath;
          const runRecords = [];

          for (let r = 1; r <= runs; r++) {
            const reportName = `${slugForPath(routePath)}--run-${r}.lhr.json.gz`;
            const reportAbs = path.join(lhciCfg.outputDir, reportName);

            const res = await worker.audit({
              url: requestedUrl,
              device,
              onlyCategories: lhciCfg.onlyCategories,
              reportAbs,
            });

            if (!chromeUserAgent && res.hostUserAgent) {
              chromeUserAgent = res.hostUserAgent;
              lighthouseVersion = res.lighthouseVersion || lighthouseVersion;
            }
            if (!presetMetadata[device] && res.presetMeta) {
              presetMetadata[device] = res.presetMeta;
            }

            runRecords.push({
              run: r,
              statusCode: res.statusCode,
              finalUrl: res.finalUrl,
              formFactor: res.formFactor,
              runtimeError: res.runtimeError,
              scores: res.scores,
              lcpMs: res.lcpMs,
              cls: res.cls,
              tbtMs: res.tbtMs,
              transferKiB: res.transferKiB,
              reportFile: path
                .relative(REPO_ROOT, reportAbs)
                .replace(/\\/g, "/"),
              failingAudits: res.failingAudits,
            });
          }

          const minScores = {};
          const medianScores = {};
          const urlFailures = [];

          if (runRecords.length !== runs) {
            urlFailures.push(
              `Expected ${runs} runs, collected ${runRecords.length}`,
            );
          }

          for (const rec of runRecords) {
            if (rec.runtimeError) {
              urlFailures.push(
                `run ${rec.run}: runtimeError ${rec.runtimeError.code} (${rec.runtimeError.message})`,
              );
            }
            if (rec.statusCode !== 200) {
              urlFailures.push(
                `run ${rec.run}: expected HTTP 200, got ${rec.statusCode}`,
              );
            }
            const finalPath = rec.finalUrl
              ? new URL(rec.finalUrl).pathname
              : null;
            if (finalPath !== routePath || rec.finalUrl !== requestedUrl) {
              urlFailures.push(
                `run ${rec.run}: finalUrl mismatch (requested ${requestedUrl}, got ${rec.finalUrl})`,
              );
            }
            if (rec.formFactor !== device) {
              urlFailures.push(
                `run ${rec.run}: expected formFactor=${device}, got ${rec.formFactor}`,
              );
            }
          }

          for (const cat of CATEGORIES) {
            const vals = runRecords.map((x) => x.scores[cat]);
            if (vals.some((v) => typeof v !== "number")) {
              minScores[cat] = null;
              medianScores[cat] = null;
              urlFailures.push(`category ${cat} missing numeric score`);
              continue;
            }
            const minVal = Math.min(...vals);
            const medVal = Number(median(vals).toFixed(4));
            minScores[cat] = minVal;
            medianScores[cat] = medVal;

            const rule = lhciCfg.assertions[`categories:${cat}`]?.[1] || {
              minScore: 1,
              aggregationMethod: "pessimistic",
            };
            const required = rule.minScore ?? 1;
            const aggVal =
              rule.aggregationMethod === "median" ? medVal : minVal;
            if (aggVal < required) {
              urlFailures.push(
                `${cat} ${rule.aggregationMethod}=${Math.round(aggVal * 100)} < ${Math.round(required * 100)} (runs: ${vals.map((v) => Math.round(v * 100)).join(",")})`,
              );
            }
          }

          const passed = urlFailures.length === 0;
          const scoreLine = CATEGORIES.map(
            (c) =>
              `${c[0].toUpperCase()}:${minScores[c] === null ? "ERR" : Math.round(minScores[c] * 100)}`,
          ).join(" ");
          console.log(
            `  [${passed ? "PASS" : "FAIL"}] ${device.padEnd(7)} ${routePath} (${scoreLine})`,
          );

          for (const msg of urlFailures) {
            failures.push({
              scope: "indexable",
              device,
              path: routePath,
              check: "lhci-contract",
              message: msg,
            });
          }

          return {
            path: routePath,
            requestedUrl,
            passed,
            summary: {
              min: minScores,
              median: medianScores,
              allRuns: Object.fromEntries(
                CATEGORIES.map((c) => [c, runRecords.map((x) => x.scores[c])]),
              ),
            },
            failures: urlFailures,
            runs: runRecords,
          };
        },
      });
    }

    // Strictly separate mobile then desktop jobs.
    console.log("\n[LHCI] Running MOBILE indexable batch...");
    const mobileResults = await auditDeviceBatch("mobile", mobileCfg);
    console.log("\n[LHCI] Running DESKTOP indexable batch...");
    const desktopResults = await auditDeviceBatch("desktop", desktopCfg);

    const actualMobileReports = mobileResults.reduce(
      (n, r) => n + r.runs.length,
      0,
    );
    const actualDesktopReports = desktopResults.reduce(
      (n, r) => n + r.runs.length,
      0,
    );
    const expectedIndexableReports = indexableUrls.length * runs * 2;
    const actualIndexableReports = actualMobileReports + actualDesktopReports;

    if (actualIndexableReports !== expectedIndexableReports) {
      failures.push({
        scope: "counts",
        device: "all",
        path: "*",
        check: "report-count",
        message: `Expected ${expectedIndexableReports} indexable reports (${indexableUrls.length} URLs * ${runs} runs * 2), got ${actualIndexableReports}`,
      });
    }

    // Audit intentional noindex & 404 routes plus Section 10 budgets in a dedicated worker.
    console.log(
      "\n[LHCI] Auditing intentional noindex & 404 routes separately...",
    );
    const nonIndexableResults = [];
    const auxWorker = await spawnWorker(chromePath, activeWorkers);
    try {
      for (const spec of NON_INDEXABLE_ROUTES) {
        const targetUrl = baseUrl + spec.path;
        const httpResp = await fetch(targetUrl, { redirect: "manual" });
        const html = await httpResp.text();
        const xRobots = httpResp.headers.get("x-robots-tag") || "";
        const metaRobots =
          html.match(
            /<meta[^>]+name=["']robots["'][^>]+content=["']([^"']+)["']/i,
          )?.[1] ||
          html.match(
            /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']robots["']/i,
          )?.[1] ||
          "";
        const hasNoindex =
          /\bnoindex\b/i.test(xRobots) || /\bnoindex\b/i.test(metaRobots);

        const routeFailures = [];
        if (httpResp.status !== spec.expectedStatus) {
          routeFailures.push(
            `Expected HTTP ${spec.expectedStatus}, got ${httpResp.status}`,
          );
        }
        if (!hasNoindex) {
          routeFailures.push(
            `Missing noindex directive (X-Robots-Tag="${xRobots}", meta robots="${metaRobots}")`,
          );
        }

        const deviceSummaries = {};
        for (const device of ["mobile", "desktop"]) {
          const dRuns = [];
          for (let r = 1; r <= runs; r++) {
            const res = await auxWorker.audit({
              url: targetUrl,
              device,
              onlyCategories: CATEGORIES,
              failCategories: [
                "performance",
                "accessibility",
                "best-practices",
              ],
              extraSettings:
                spec.expectedStatus >= 400 ? { ignoreStatusCode: true } : {},
              checkExpected404: spec.expectedStatus === 404,
            });

            const bpEffectivePass =
              res.scores["best-practices"] === 1 ||
              (spec.expectedStatus === 404 && res.onlyExpected404Console);

            if (res.formFactor !== device) {
              routeFailures.push(
                `${device} run ${r}: expected formFactor=${device}, got ${res.formFactor}`,
              );
            }
            if (res.finalUrl !== targetUrl) {
              routeFailures.push(
                `${device} run ${r}: finalUrl mismatch (got ${res.finalUrl})`,
              );
            }
            if (res.scores.performance !== 1) {
              routeFailures.push(
                `${device} run ${r}: performance=${res.scores.performance} (expected 1)`,
              );
            }
            if (res.scores.accessibility !== 1) {
              routeFailures.push(
                `${device} run ${r}: accessibility=${res.scores.accessibility} (expected 1)`,
              );
            }
            if (!bpEffectivePass) {
              routeFailures.push(
                `${device} run ${r}: best-practices=${res.scores["best-practices"]} (expected 1)`,
              );
            }

            dRuns.push({
              run: r,
              formFactor: res.formFactor,
              finalUrl: res.finalUrl,
              scores: res.scores,
              bestPracticesEffectivePass: bpEffectivePass,
              failingAudits: res.failingAudits,
            });
          }

          deviceSummaries[device] = {
            min: Object.fromEntries(
              CATEGORIES.map((c) => {
                const vals = dRuns
                  .map((x) => x.scores[c])
                  .filter((v) => typeof v === "number");
                return [c, vals.length ? Math.min(...vals) : null];
              }),
            ),
            runs: dRuns,
          };
        }

        const passed = routeFailures.length === 0;
        console.log(
          `  [${passed ? "PASS" : "FAIL"}] non-indexable ${spec.path} (HTTP ${httpResp.status}, noindex=${hasNoindex})`,
        );
        for (const msg of routeFailures) {
          failures.push({
            scope: "non-indexable",
            device: "mobile+desktop",
            path: spec.path,
            check: "non-indexable-contract",
            message: msg,
          });
        }
        nonIndexableResults.push({
          path: spec.path,
          justification: spec.justification,
          expectedStatus: spec.expectedStatus,
          actualStatus: httpResp.status,
          hasNoindex,
          noindexSources: {
            xRobotsTag: xRobots || null,
            metaRobots: metaRobots || null,
          },
          passed,
          failures: routeFailures,
          ...deviceSummaries,
        });
      }

      // Section 10 transfer budgets on / at 390px and 1440px.
      console.log(
        "\n[LHCI] Measuring Section 10 transfer budgets on / (390px & 1440px)...",
      );
      const mobile390 = await auxWorker.audit({
        url: `${baseUrl}/`,
        device: "mobile",
        onlyCategories: ["performance"],
        extraSettings: {
          screenEmulation: {
            mobile: true,
            width: 390,
            height: 844,
            deviceScaleFactor: 2,
            disabled: false,
          },
        },
        extractBudget: true,
        baseUrl,
      });
      const desktop1440 = await auxWorker.audit({
        url: `${baseUrl}/`,
        device: "desktop",
        onlyCategories: ["performance"],
        extraSettings: {
          screenEmulation: {
            mobile: false,
            width: 1440,
            height: 900,
            deviceScaleFactor: 1,
            disabled: false,
          },
        },
        extractBudget: true,
        baseUrl,
      });

      const mBud = mobile390.budgetMetrics;
      const dBud = desktop1440.budgetMetrics;

      const cardImagesCombined = [
        ...mBud.cardImages.map((c) => ({ viewport: "390px", ...c })),
        ...dBud.cardImages.map((c) => ({ viewport: "1440px", ...c })),
      ];
      const maxCardBytes = cardImagesCombined.reduce(
        (m, c) => Math.max(m, c.bytes),
        0,
      );
      const criticalFontBytes = Math.max(mBud.fontBytes, dBud.fontBytes);
      const firstRouteJsBytes = Math.max(mBud.jsBytes, dBud.jsBytes);

      const budgetChecks = {
        mobileHero: {
          bytes: mBud.heroBytes,
          kib: toKiB(mBud.heroBytes),
          limitKiB: BUDGET_LIMITS_KIB.mobileHero,
          pass: mBud.heroBytes <= BUDGET_LIMITS_KIB.mobileHero * 1024,
          requests: mBud.heroRequests,
        },
        desktopHero: {
          bytes: dBud.heroBytes,
          kib: toKiB(dBud.heroBytes),
          limitKiB: BUDGET_LIMITS_KIB.desktopHero,
          pass: dBud.heroBytes <= BUDGET_LIMITS_KIB.desktopHero * 1024,
          requests: dBud.heroRequests,
        },
        cardImages: {
          maxBytes: maxCardBytes,
          maxKiB: toKiB(maxCardBytes),
          limitKiB: BUDGET_LIMITS_KIB.cardImage,
          pass: maxCardBytes <= BUDGET_LIMITS_KIB.cardImage * 1024,
          overruns: cardImagesCombined.filter(
            (c) => c.bytes > BUDGET_LIMITS_KIB.cardImage * 1024,
          ),
          items: cardImagesCombined,
        },
        criticalFonts: {
          bytes: criticalFontBytes,
          kib: toKiB(criticalFontBytes),
          limitKiB: BUDGET_LIMITS_KIB.criticalFonts,
          pass: criticalFontBytes <= BUDGET_LIMITS_KIB.criticalFonts * 1024,
          requests: mBud.fontRequests,
        },
        firstRouteJs: {
          bytes: firstRouteJsBytes,
          kib: toKiB(firstRouteJsBytes),
          limitKiB: BUDGET_LIMITS_KIB.firstRouteJs,
          pass: firstRouteJsBytes <= BUDGET_LIMITS_KIB.firstRouteJs * 1024,
          requests: mBud.jsRequests,
        },
        initialMobileTransfer: {
          bytes: mBud.totalBytes,
          kib: toKiB(mBud.totalBytes),
          limitKiB: BUDGET_LIMITS_KIB.initialMobileTransfer,
          pass:
            mBud.totalBytes <= BUDGET_LIMITS_KIB.initialMobileTransfer * 1024,
          requestCount: mBud.requestCount,
        },
      };

      const budgetsAllPass = Object.values(budgetChecks).every((b) => b.pass);
      for (const [name, b] of Object.entries(budgetChecks)) {
        const actual = name === "cardImages" ? b.maxKiB : b.kib;
        console.log(
          `  [${b.pass ? "PASS" : "FAIL"}] budget ${name}: ${actual} KiB / ${b.limitKiB} KiB`,
        );
        if (!b.pass) {
          failures.push({
            scope: "budget",
            device: name === "desktopHero" ? "desktop-1440" : "mobile-390",
            path: "/",
            check: name,
            message: `${name} ${actual} KiB exceeds budget <= ${b.limitKiB} KiB`,
          });
        }
      }

      const cpus = os.cpus();
      const summary = {
        timestamp: new Date().toISOString(),
        mode: opts.mode,
        runsPerUrlPerDevice: runs,
        workers: opts.workers,
        passed: failures.length === 0,
        versions: {
          node: process.version,
          chromeUserAgent,
          chromeBinary: chromePath,
          lighthouse: lighthouseVersion,
          lhciConfigs: {
            mobile: mobileCfg.file,
            desktop: desktopCfg.file,
          },
        },
        git: getGitInfo(),
        machineProfile: {
          platform: os.platform(),
          arch: os.arch(),
          release: os.release(),
          cpuModel: cpus[0]?.model || "unknown",
          cpuCount: cpus.length,
          totalMemoryGiB: Number((os.totalmem() / 1024 ** 3).toFixed(2)),
        },
        presets: presetMetadata,
        counts: {
          indexableUrls: indexableUrls.length,
          expectedIndexableReports,
          actualIndexableReports,
          mobileReports: actualMobileReports,
          desktopReports: actualDesktopReports,
          nonIndexableRoutes: NON_INDEXABLE_ROUTES.length,
          nonIndexableReports: nonIndexableResults.reduce(
            (n, r) => n + r.mobile.runs.length + r.desktop.runs.length,
            0,
          ),
        },
        budgets: {
          route: "/",
          viewports: { mobile: "390x844@2x", desktop: "1440x900@1x" },
          limitsKiB: BUDGET_LIMITS_KIB,
          allPass: budgetsAllPass,
          checks: budgetChecks,
        },
        indexable: {
          mobile: mobileResults,
          desktop: desktopResults,
        },
        nonIndexable: nonIndexableResults,
        failures,
      };

      writeFileSync(SUMMARY_PATH, JSON.stringify(summary, null, 2));
      console.log(
        `\n[LHCI] Summary saved to ${path.relative(REPO_ROOT, SUMMARY_PATH).replace(/\\/g, "/")}`,
      );
      console.log(
        `[LHCI] Result: ${summary.passed ? "PASS (all checks 100/100 & within budget)" : `FAIL (${failures.length} failure(s))`}`,
      );
      if (!summary.passed) {
        process.exitCode = 1;
      }
    } finally {
      await auxWorker.close();
    }
  } finally {
    process.removeListener("SIGINT", onSignal);
    process.removeListener("SIGTERM", onSignal);
    for (const child of activeWorkers) child.kill();
    server.close();
  }
}

if (process.argv.includes("--internal-worker")) {
  runWorkerProcess().catch((err) => {
    console.error("[LHCI worker] Fatal error:", err);
    process.exit(1);
  });
} else {
  main().catch((err) => {
    console.error("[LHCI] Fatal error:", err);
    process.exit(1);
  });
}
