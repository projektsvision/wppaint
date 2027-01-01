import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const CATALOG_PATH = path.join(ROOT, "content", "media-catalog.json");
const MANIFEST_PATH = path.join(ROOT, "content", "media-manifest.json");
const DERIVED_DIR = path.join(ROOT, "assets", "derived");

const HERO_IDS = new Set(["home", "office", "community", "coast"]);
const HERO_WIDTHS = [480, 768, 1024, 1440, 1920];
const FIELD_WIDTHS = [480, 768, 1024, 1280];

const BUDGET_MOBILE_HERO = 180 * 1024;
const BUDGET_DESKTOP_HERO = 320 * 1024;
const BUDGET_CARD = 80 * 1024;

// Interior wall mask derived from src/studio.ts (600x900 SVG space, scaled 1.5x to 900x1350)
// with contour-fitted cutouts around the bowl, books, taper candle, candlestick, frame bezel, and console legs
const INTERIOR_WALL_MASK_PATH = [
  "M0 27 L600 26 V665 L0 674 Z",
  "M172.5 223 H293.5 V392 H172.5 Z",
  "M136 500 H374 V515 H136 Z",
  "M136 514 H142 V560 H136 Z",
  "M368 514 H373 V560 H368 Z",
  "M183 487 H245 V496 H250 V501 H177 V496 H183 Z",
  "M194 464 H238 L236 469 L231 474 V487 H201 V474 L196 469 Z",
  "M306 355 H308 L309.5 362 V425 H311 V442 L318 444 L315 449 L311 452 V462 L309.5 466 V478 L311 482 L310 490 L315 495 L320 501 H292 L297 495 L302 490 V482 L303.5 478 V466 L303 462 V452 L298 449 L295 444 L303 442 V425 H304.5 V362 Z",
  "M141 566 H269 V654 H141 Z",
  "M514 633 H600 V667 H514 Z",
  "M50 608 H72 V633 H50 Z",
].join(" ");

// Exact palette hexes from src/math.ts
const DAYLIGHT_SWATCHES = [
  {
    key: "original",
    id: "daylight-original",
    label: "Original",
    colorName: "Original",
    hex: null,
    alt: "Sunlit living room interior with original warm white wall, framed artwork, slim console table, and potted plant",
  },
  {
    key: "sea-glass",
    id: "daylight-sea-glass",
    label: "Sea glass",
    colorName: "Sea glass",
    hex: "#87ADA6",
    alt: "Sunlit living room wall previewed in Sea glass soft coastal blue-green while keeping artwork, console table, and plant unchanged",
  },
  {
    key: "warm-shell",
    id: "daylight-warm-shell",
    label: "Warm shell",
    colorName: "Warm shell",
    hex: "#EFE3CF",
    alt: "Sunlit living room wall previewed in Warm shell soft coastal cream while keeping artwork, console table, and plant unchanged",
  },
  {
    key: "clay",
    id: "daylight-clay",
    label: "Clay",
    colorName: "Clay",
    hex: "#AC6552",
    alt: "Sunlit living room wall previewed in Clay warm terracotta while keeping artwork, console table, and plant unchanged",
  },
];

sharp.concurrency(1);

const adjustments = [];

function parseHex(hex) {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function selectWidths(sourceWidth, isHero) {
  const targets = isHero ? HERO_WIDTHS : FIELD_WIDTHS;
  const kept = targets.filter((w) => w <= sourceWidth);
  const maxTarget = targets[targets.length - 1];
  const last = kept[kept.length - 1] || 0;
  // Preserve native resolution without upscaling when significantly above last target width
  if (sourceWidth < maxTarget && sourceWidth > last * 1.1) {
    kept.push(sourceWidth);
  }
  return kept.length ? kept : [sourceWidth];
}

function budgetFor(id, width) {
  if (id === "home-mobile") return BUDGET_MOBILE_HERO;
  if (HERO_IDS.has(id) && width >= 1440) return BUDGET_DESKTOP_HERO;
  if (width <= 768) return BUDGET_CARD;
  if (id.startsWith("daylight-")) return BUDGET_MOBILE_HERO;
  return null;
}

async function encodeWithinBudget(makeBase, format, budgetBytes, label) {
  const startQ = format === "avif" ? 54 : 78;
  const minQ = format === "avif" ? 20 : 24;
  let q = startQ;
  let buf;

  while (true) {
    const pipe = makeBase();
    const retrying = q !== startQ;
    buf =
      format === "avif"
        ? await pipe.avif({ quality: q, effort: 4 }).toBuffer()
        : await pipe
            .webp({
              quality: q,
              effort: retrying ? 6 : 4,
              smartSubsample: retrying,
            })
            .toBuffer();

    if (!budgetBytes || buf.length <= budgetBytes) {
      if (retrying) {
        adjustments.push(
          `${label}.${format}: q=${startQ}->${q} (${(buf.length / 1024).toFixed(1)} KiB <= ${(budgetBytes / 1024).toFixed(0)} KiB)`,
        );
      }
      return buf;
    }
    if (q <= minQ) {
      throw new Error(
        `Budget exceeded for ${label}.${format}: ${buf.length} B > ${budgetBytes} B even at q=${q}`,
      );
    }
    q = Math.max(minQ, q - 3);
  }
}

async function writeVariant(makeBase, outBase, width, height, budgetBytes) {
  const [avifBuf, webpBuf] = await Promise.all([
    encodeWithinBudget(makeBase, "avif", budgetBytes, outBase),
    encodeWithinBudget(makeBase, "webp", budgetBytes, outBase),
  ]);
  writeFileSync(path.join(DERIVED_DIR, `${outBase}.avif`), avifBuf);
  writeFileSync(path.join(DERIVED_DIR, `${outBase}.webp`), webpBuf);
  return {
    w: width,
    h: height,
    avif: `/assets/derived/${outBase}.avif`,
    webp: `/assets/derived/${outBase}.webp`,
    avifBytes: avifBuf.length,
    webpBytes: webpBuf.length,
  };
}

async function processCatalogAsset(entry) {
  const srcPath = path.join(ROOT, entry.sourceFile);
  assert.ok(existsSync(srcPath), `Missing source asset: ${entry.sourceFile}`);
  const srcBuf = readFileSync(srcPath);
  const meta = await sharp(srcBuf).metadata();
  assert.ok(
    meta.width && meta.height,
    `Unreadable dimensions for ${entry.sourceFile}`,
  );

  const widths = selectWidths(meta.width, HERO_IDS.has(entry.id));
  const variants = [];

  for (const w of widths) {
    assert.ok(w <= meta.width, `Refusing to upscale ${entry.id} to ${w}w`);
    const h = Math.round((meta.height * w) / meta.width);
    const makeBase = () =>
      sharp(srcBuf).resize({ width: w, withoutEnlargement: true });
    const variant = await writeVariant(
      makeBase,
      `${entry.id}-${w}`,
      w,
      h,
      budgetFor(entry.id, w),
    );
    variants.push(variant);
  }

  return [
    entry.id,
    {
      width: meta.width,
      height: meta.height,
      alt: entry.alt,
      focalDesktop: entry.focalDesktop,
      focalMobile: entry.focalMobile,
      variants,
    },
  ];
}

async function generateHeroMobile(homeEntry) {
  const srcPath = path.join(ROOT, homeEntry.sourceFile);
  const srcBuf = readFileSync(srcPath);
  const meta = await sharp(srcBuf).metadata();
  assert.equal(meta.width, 1632, "Expected home-1920.webp width 1632");
  assert.equal(meta.height, 1088, "Expected home-1920.webp height 1088");

  // 16:10 landscape crop focused on stucco doorway, turquoise window trim, and terracotta roof overhang
  const crop = { left: 300, top: 210, width: 1280, height: 800 };
  const croppedRaw = await sharp(srcBuf)
    .extract(crop)
    .raw()
    .toBuffer({ resolveWithObject: true });

  const variants = [];
  for (const [w, h] of [
    [480, 300],
    [768, 480],
  ]) {
    const makeBase = () =>
      sharp(croppedRaw.data, { raw: croppedRaw.info }).resize(w, h, {
        fit: "fill",
      });
    variants.push(
      await writeVariant(
        makeBase,
        `home-mobile-${w}`,
        w,
        h,
        BUDGET_MOBILE_HERO,
      ),
    );
  }

  return {
    id: "home-mobile",
    source: "home",
    width: 768,
    height: 480,
    aspect: "16:10",
    alt: homeEntry.alt,
    focalDesktop: "58% 52%",
    focalMobile: "58% 52%",
    variants,
  };
}

async function generateDaylightPreviews() {
  const roomPath = path.join(ROOT, "assets", "room.webp");
  const W = 900;
  const H = 1350;

  // Match src/studio.ts: scale 600x900 room.webp to 900x1350 and rasterize the 600x900 SVG mask at 1.5x
  const [origRgb, maskRgba] = await Promise.all([
    sharp(roomPath)
      .resize(W, H, { fit: "fill" })
      .removeAlpha()
      .raw()
      .toBuffer(),
    sharp(
      Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 600 900"><path d="${INTERIOR_WALL_MASK_PATH}" fill="#000000" fill-rule="evenodd"/></svg>`,
      ),
    )
      .ensureAlpha()
      .raw()
      .toBuffer(),
  ]);

  assert.equal(origRgb.length, W * H * 3);
  assert.equal(maskRgba.length, W * H * 4);

  // Soft sub-pixel alpha blend matches src/studio.ts (chroma < 29 && g > 112) in wall interior
  // while feathering anti-aliased leaf and object edges cleanly
  const wallAlpha = new Float32Array(W * H);
  let wallPixels = 0;
  for (let p = 0; p < W * H; p++) {
    const mA = maskRgba[p * 4 + 3] / 255;
    if (mA <= 0) continue;
    const i = p * 3;
    const r = origRgb[i];
    const g = origRgb[i + 1];
    const b = origRgb[i + 2];
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    const cA = chroma <= 24 ? 1 : chroma >= 36 ? 0 : (36 - chroma) / 12;
    const gA = g >= 118 ? 1 : g <= 106 ? 0 : (g - 106) / 12;
    const a = mA * cA * gA;
    if (a > 0) {
      wallAlpha[p] = a;
      if (a >= 0.5) wallPixels++;
    }
  }
  assert.ok(wallPixels > 300_000, `Unexpectedly low masked wall pixels: ${wallPixels}`);

  const lut = new Float32Array(256);
  for (let b = 0; b < 256; b++) lut[b] = Math.pow(b / 221, 0.82);

  // Landscape 16:10 crop capturing sunlit wall, framed artwork, taper candle, console table edge, and plant
  const crop = { left: 0, top: 260, width: 900, height: 562 };
  const previews = {};

  for (const sw of DAYLIGHT_SWATCHES) {
    const outRgb = Buffer.from(origRgb);
    if (sw.hex) {
      const target = parseHex(sw.hex);
      for (let p = 0; p < W * H; p++) {
        const a = wallAlpha[p];
        if (a <= 0) continue;
        const i = p * 3;
        const bInt = (origRgb[i] + (origRgb[i + 1] << 1) + origRgb[i + 2]) >> 2;
        const factor = lut[bInt];
        const highlight = Math.max(0, bInt - 221) * 0.27;
        const tR = Math.min(255, Math.max(0, target[0] * factor + highlight));
        const tG = Math.min(255, Math.max(0, target[1] * factor + highlight));
        const tB = Math.min(255, Math.max(0, target[2] * factor + highlight));
        outRgb[i] = Math.round(origRgb[i] * (1 - a) + tR * a);
        outRgb[i + 1] = Math.round(origRgb[i + 1] * (1 - a) + tG * a);
        outRgb[i + 2] = Math.round(origRgb[i + 2] * (1 - a) + tB * a);
      }
    }

    const croppedRaw = await sharp(outRgb, {
      raw: { width: W, height: H, channels: 3 },
    })
      .extract(crop)
      .raw()
      .toBuffer({ resolveWithObject: true });

    const variants = [];
    for (const [w, h] of [
      [640, 400],
      [1024, 640],
    ]) {
      const budget = w <= 640 ? BUDGET_CARD : BUDGET_MOBILE_HERO;
      const makeBase = () =>
        sharp(croppedRaw.data, { raw: croppedRaw.info }).resize(w, h, {
          fit: "fill",
        });
      variants.push(await writeVariant(makeBase, `${sw.id}-${w}`, w, h, budget));
    }

    previews[sw.key] = {
      id: sw.id,
      label: sw.label,
      colorName: sw.colorName,
      hex: sw.hex,
      width: 1024,
      height: 640,
      aspect: "16:10",
      alt: sw.alt,
      focalDesktop: "50% 50%",
      focalMobile: "50% 50%",
      variants,
    };
  }

  return previews;
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const idx = next++;
      results[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, worker),
  );
  return results;
}

async function main() {
  const t0 = Date.now();
  const catalog = JSON.parse(readFileSync(CATALOG_PATH, "utf8"));
  assert.ok(
    Array.isArray(catalog.assets) && catalog.assets.length === 56,
    `Expected 56 catalog assets, found ${catalog.assets?.length}`,
  );

  const daylightOnly = process.argv.includes("--daylight-only");
  let manifest;

  if (daylightOnly && existsSync(MANIFEST_PATH)) {
    mkdirSync(DERIVED_DIR, { recursive: true });
    manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf8"));
    manifest.daylightPreviews = await generateDaylightPreviews();
    manifest.generatedAt = new Date().toISOString();
  } else {
    rmSync(DERIVED_DIR, { recursive: true, force: true });
    mkdirSync(DERIVED_DIR, { recursive: true });

    const workers = Math.max(4, Math.min(12, os.cpus().length || 4));
    const assetEntries = await runPool(
      catalog.assets,
      workers,
      processCatalogAsset,
    );
    const assets = Object.fromEntries(assetEntries);

    const homeEntry = catalog.assets.find((a) => a.id === "home");
    assert.ok(homeEntry, "Missing home entry in media-catalog.json");

    const [heroMobile, daylightPreviews] = await Promise.all([
      generateHeroMobile(homeEntry),
      generateDaylightPreviews(),
    ]);

    manifest = {
      generatedAt: new Date().toISOString(),
      budgets: {
        mobileHeroBytes: BUDGET_MOBILE_HERO,
        desktopHeroBytes: BUDGET_DESKTOP_HERO,
        cardBytes: BUDGET_CARD,
      },
      assets,
      heroMobile,
      daylightPreviews,
    };
  }

  writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n", "utf8");

  // Self-check every generated file & byte budget
  let fileCount = 0;
  let totalBytes = 0;
  let maxMobileHero = { file: "", bytes: 0 };
  let maxDesktopHero = { file: "", bytes: 0 };
  let maxCard = { file: "", bytes: 0 };
  let maxDaylight = { file: "", bytes: 0 };

  const checkVariant = (v, group, budget) => {
    for (const [fmt, rel, recorded] of [
      ["avif", v.avif, v.avifBytes],
      ["webp", v.webp, v.webpBytes],
    ]) {
      const full = path.join(ROOT, rel.replace(/^\//, ""));
      assert.ok(existsSync(full), `Missing output ${rel}`);
      const size = statSync(full).size;
      assert.equal(size, recorded, `Byte mismatch for ${rel}`);
      if (budget) {
        assert.ok(
          size <= budget,
          `Budget failure ${rel}: ${size} B > ${budget} B`,
        );
      }
      fileCount++;
      totalBytes += size;
      const track =
        group === "mobileHero"
          ? maxMobileHero
          : group === "desktopHero"
            ? maxDesktopHero
            : group === "card"
              ? maxCard
              : group === "daylight"
                ? maxDaylight
                : null;
      if (track && size > track.bytes) {
        track.file = `${path.basename(rel)} (${fmt})`;
        track.bytes = size;
      }
    }
  };

  for (const [id, entry] of Object.entries(manifest.assets)) {
    for (const v of entry.variants) {
      if (HERO_IDS.has(id) && v.w >= 1440) {
        checkVariant(v, "desktopHero", BUDGET_DESKTOP_HERO);
      } else if (v.w <= 768) {
        checkVariant(v, "card", BUDGET_CARD);
      } else {
        checkVariant(v, "other", null);
      }
    }
  }
  for (const v of manifest.heroMobile.variants) {
    checkVariant(v, "mobileHero", BUDGET_MOBILE_HERO);
  }
  for (const p of Object.values(manifest.daylightPreviews)) {
    for (const v of p.variants) {
      checkVariant(
        v,
        "daylight",
        v.w <= 640 ? BUDGET_CARD : BUDGET_MOBILE_HERO,
      );
    }
  }

  const fmtKiB = (b) => `${(b / 1024).toFixed(1)} KiB`;
  console.log(
    `Generated ${fileCount} derived files (${(totalBytes / (1024 * 1024)).toFixed(2)} MiB total) in ${((Date.now() - t0) / 1000).toFixed(1)}s`,
  );
  console.log(
    `Peak mobile hero : ${maxMobileHero.file} = ${fmtKiB(maxMobileHero.bytes)} / 180 KiB`,
  );
  console.log(
    `Peak desktop hero: ${maxDesktopHero.file} = ${fmtKiB(maxDesktopHero.bytes)} / 320 KiB`,
  );
  console.log(
    `Peak card (<=768): ${maxCard.file} = ${fmtKiB(maxCard.bytes)} / 80 KiB`,
  );
  console.log(
    `Peak daylight    : ${maxDaylight.file} = ${fmtKiB(maxDaylight.bytes)}`,
  );
  if (adjustments.length) {
    console.log(`Quality auto-adjustments (${adjustments.length}):`);
    for (const line of adjustments) console.log("  -", line);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
