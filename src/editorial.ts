import { readFileSync, existsSync } from "node:fs";
import { z } from "zod";
import { esc, icon } from "./layout.js";

const read = (name: string) =>
  JSON.parse(readFileSync("content/" + name + ".json", "utf8"));

const variantSchema = z.object({
  w: z.number().int().positive(),
  h: z.number().int().positive(),
  avif: z.string().startsWith("/assets/derived/"),
  webp: z.string().startsWith("/assets/derived/"),
  avifBytes: z.number().int().positive(),
  webpBytes: z.number().int().positive(),
});

const assetSchema = z.object({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  alt: z.string().min(5),
  focalDesktop: z.string().min(3),
  focalMobile: z.string().min(3),
  variants: z.array(variantSchema).min(1),
});

const daylightSchema = assetSchema.extend({
  id: z.string().min(3),
  label: z.string().min(2),
  colorName: z.string().min(2),
  hex: z.string().nullable(),
  aspect: z.string().min(2),
});

export const mediaManifest = z
  .object({
    generatedAt: z.string(),
    assets: z.record(z.string(), assetSchema),
    heroMobile: assetSchema.extend({
      id: z.string(),
      source: z.string(),
      aspect: z.string(),
    }),
    daylightPreviews: z.record(z.string(), daylightSchema),
  })
  .parse(read("media-manifest"));

for (const [id, entry] of Object.entries(mediaManifest.assets)) {
  for (const v of entry.variants) {
    if (!existsSync("." + v.avif) || !existsSync("." + v.webp))
      throw Error(`Missing derived media for ${id} (${v.w}w)`);
  }
}
for (const v of mediaManifest.heroMobile.variants) {
  if (!existsSync("." + v.avif) || !existsSync("." + v.webp))
    throw Error(`Missing derived heroMobile (${v.w}w)`);
}
for (const [key, preview] of Object.entries(mediaManifest.daylightPreviews)) {
  for (const v of preview.variants) {
    if (!existsSync("." + v.avif) || !existsSync("." + v.webp))
      throw Error(`Missing derived daylight preview ${key} (${v.w}w)`);
  }
}

const paragraph = z.string().min(40);
const specTableSchema = z
  .object({
    title: z.string().min(5),
    intro: z.string().min(30),
    headers: z.array(z.string().min(2)).min(2).max(5),
    rows: z.array(z.array(z.string().min(1)).min(2).max(5)).min(3),
  })
  .refine((t) => t.rows.every((r) => r.length === t.headers.length), {
    message: "Spec table row column count must match headers length",
  });

export const photoIdSchema = z
  .string()
  .regex(/^[a-z]+$/)
  .refine((id) => id in mediaManifest.assets, {
    message: "Unknown photo id in media-manifest.json",
  });

const chapter = z.object({
  cost: z
    .object({ heading: z.string(), text: paragraph, direct: z.boolean() })
    .optional(),
  tldr: z.string().min(35).optional(),
  heading: z.string(),
  sections: z.array(z.object({ title: z.string(), text: paragraph })).min(1),
  process: z
    .array(z.object({ step: z.string().min(4), detail: z.string().min(25) }))
    .min(3)
    .optional(),
  specTable: specTableSchema.optional(),
  question: z.string(),
  answer: paragraph,
  example: paragraph,
  photos: z.array(photoIdSchema).length(3),
  next: z.array(z.string()).min(2),
});

export const book = z.record(z.string(), chapter).parse(read("editorial"));

const faqSchema = z.object({
  title: z.string().min(8).max(60),
  description: z.string().min(90).max(165),
  faqs: z
    .array(z.object({ q: z.string().min(10), a: z.string().min(25) }))
    .min(1),
});
export const seoMeta = z.record(z.string(), faqSchema).parse(read("faqs"));

export const coverageData = z
  .object({
    status: z.enum(["draft", "approved"]),
    cities: z.record(z.string(), z.array(z.string().regex(/^\d{5}$/))),
  })
  .parse(read("coverage"));

const coastalSlugs = new Set([
  "oceanside",
  "carlsbad",
  "encinitas",
  "cardiff-by-the-sea",
  "solana-beach",
  "del-mar",
]);

function focalClass(focal: string): string {
  const m = focal.match(/(\d+)%\s+(\d+)%/);
  if (!m) return "focal-center";
  const x = Number(m[1]);
  const y = Number(m[2]);
  if (x >= 56) return "focal-right";
  if (y <= 40) return "focal-top";
  if (y >= 70) return "focal-bottom";
  if (x <= 44) return "focal-left";
  return "focal-center";
}

export function assetMeta(id: string, maxWidth = 1280) {
  const entry = mediaManifest.assets[id];
  if (!entry) throw Error("Unknown photo " + id);
  const eligible = entry.variants.filter((v) => v.w <= maxWidth);
  const chosen = eligible.length
    ? eligible[eligible.length - 1]
    : entry.variants[0];
  return {
    url: chosen.webp,
    width: chosen.w,
    height: chosen.h,
    alt: entry.alt,
  };
}

export const file = (id: string, w = 1280) => assetMeta(id, w).url;

export type PictureOptions = {
  eager?: boolean;
  sizes?: string;
  decorative?: boolean;
  alt?: string;
  className?: string;
  maxWidth?: number;
};

export function picture(id: string, opts: PictureOptions = {}) {
  const entry = mediaManifest.assets[id];
  if (!entry) throw Error("Unknown photo " + id);
  const filtered = opts.maxWidth
    ? entry.variants.filter((v) => v.w <= opts.maxWidth!)
    : entry.variants;
  const variants = filtered.length ? filtered : [entry.variants[0]];
  const fallback = variants[variants.length - 1];
  const sizes =
    opts.sizes || "(max-width: 849px) 92vw, (max-width: 1390px) 45vw, 620px";
  const avifSrcset = variants.map((v) => `${v.avif} ${v.w}w`).join(", ");
  const webpSrcset = variants.map((v) => `${v.webp} ${v.w}w`).join(", ");
  const altText = opts.decorative ? "" : (opts.alt ?? entry.alt);
  const cls = [focalClass(entry.focalDesktop), opts.className]
    .filter(Boolean)
    .join(" ");
  const loading = opts.eager
    ? 'fetchpriority="high" decoding="async"'
    : 'loading="lazy" decoding="async"';
  return `<picture><source type="image/avif" srcset="${avifSrcset}" sizes="${esc(sizes)}"><source type="image/webp" srcset="${webpSrcset}" sizes="${esc(sizes)}"><img src="${fallback.webp}" width="${fallback.w}" height="${fallback.h}" class="${esc(cls)}" ${loading} alt="${esc(altText)}"></picture>`;
}

export function heroPicture() {
  const home = mediaManifest.assets.home;
  const mob = mediaManifest.heroMobile;
  const mAvif = mob.variants.map((v) => `${v.avif} ${v.w}w`).join(", ");
  const mWebp = mob.variants.map((v) => `${v.webp} ${v.w}w`).join(", ");
  const deskVars = home.variants.filter((v) => v.w >= 768);
  const dAvif = deskVars.map((v) => `${v.avif} ${v.w}w`).join(", ");
  const dWebp = deskVars.map((v) => `${v.webp} ${v.w}w`).join(", ");
  const fallback =
    deskVars.find((v) => v.w === 1440) || deskVars[deskVars.length - 1];
  return `<picture><source media="(max-width:799px)" type="image/avif" srcset="${mAvif}" sizes="100vw"><source media="(max-width:799px)" type="image/webp" srcset="${mWebp}" sizes="100vw"><source type="image/avif" srcset="${dAvif}" sizes="100vw"><source type="image/webp" srcset="${dWebp}" sizes="100vw"><img src="${fallback.webp}" width="${home.width}" height="${home.height}" class="${esc(focalClass(home.focalDesktop))}" fetchpriority="high" decoding="async" alt="${esc(home.alt)}"></picture>`;
}

export function shot(
  id: string,
  eager = false,
  small = false,
  decorative = false,
) {
  return picture(id, {
    eager,
    decorative,
    maxWidth: small ? 768 : 1280,
    sizes: small
      ? "(max-width: 619px) 92vw, (max-width: 849px) 46vw, 405px"
      : "(max-width: 849px) 92vw, (max-width: 1390px) 45vw, 620px",
  });
}

export function cityNameForSlug(slug: string) {
  const exact: Record<string, string> = {
    "cardiff-by-the-sea": "Cardiff-by-the-Sea",
    "rancho-penasquitos": "Rancho Peñasquitos",
    "lake-san-marcos": "Lake San Marcos",
    "rancho-santa-fe": "Rancho Santa Fe",
    "rancho-bernardo": "Rancho Bernardo",
    "san-marcos": "San Marcos",
    "solana-beach": "Solana Beach",
    "del-mar": "Del Mar",
    "carmel-valley": "Carmel Valley",
    "valley-center": "Valley Center",
  };
  return (
    exact[slug] ||
    slug
      .split("-")
      .map((s) => (s ? s[0].toUpperCase() + s.slice(1) : ""))
      .join(" ")
  );
}

const faqStop = new Set([
  "what",
  "when",
  "where",
  "which",
  "does",
  "your",
  "with",
  "from",
  "that",
  "this",
  "have",
  "will",
  "should",
  "before",
  "about",
  "need",
  "paint",
  "painting",
  "painters",
  "west",
  "pacific",
]);

function faqTokens(text: string) {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !faqStop.has(w)),
  );
}

export function pageFaqs(path: string): { q: string; a: string }[] {
  const list: { q: string; a: string }[] = [];
  const tokenSets: Set<string>[] = [];
  const add = (q: string, a: string) => {
    const cleanQ = q.trim();
    const cleanA = a.trim();
    if (!cleanQ || !cleanA) return;
    const tokens = faqTokens(cleanQ);
    const isNearDuplicate = tokenSets.some((prev) => {
      if (!tokens.size || !prev.size) return false;
      let shared = 0;
      for (const w of tokens) if (prev.has(w)) shared++;
      return shared / Math.min(tokens.size, prev.size) >= 0.72;
    });
    if (isNearDuplicate) return;
    tokenSets.push(tokens);
    list.push({ q: cleanQ, a: cleanA });
  };
  for (const item of seoMeta[path]?.faqs || []) add(item.q, item.a);
  const ed = book[path];
  if (ed?.question && ed?.answer) add(ed.question, ed.answer);
  return list;
}

export function renderSpecTable(
  path: string,
  group: string,
  opts?: { collapsible?: boolean; summary?: string },
) {
  const custom = book[path]?.specTable;
  let id = "reference-chart";
  let title = "";
  let intro = "";
  let tableInner = "";

  if (custom) {
    id =
      group === "service-areas"
        ? "local-specs"
        : group === "services"
          ? "scope-specs"
          : group === "resources" || group === "faq"
            ? "comparison-matrix"
            : "reference-chart";
    title = custom.title;
    intro = custom.intro;
    const headCells = custom.headers
      .map((h) => `<th scope="col">${esc(h)}</th>`)
      .join("");
    const bodyRows = custom.rows
      .map(
        (row) =>
          `<tr><th scope="row">${esc(row[0])}</th>${row
            .slice(1)
            .map((cell) => `<td>${esc(cell)}</td>`)
            .join("")}</tr>`,
      )
      .join("");
    tableInner = `<div class="table-wrap" tabindex="0" role="region" aria-label="${esc(title)}"><table><thead><tr>${headCells}</tr></thead><tbody>${bodyRows}</tbody></table></div>`;
  } else if (group === "service-areas") {
    const slug = path.split("/")[2] || "";
    const city = cityNameForSlug(slug);
    const zips = coverageData.cities[city] || [];
    const coastal = coastalSlugs.has(slug);
    id = "local-specs";
    title = `${city} painting climate & ZIP reference`;
    intro = `Local exposure and neighborhood rules shape surface preparation, recoat windows, and finish durability in ${city}.`;
    tableInner = `<div class="table-wrap" tabindex="0" role="region" aria-label="${esc(title)}"><table><thead><tr><th scope="col">Planning factor</th><th scope="col">${esc(city)}, CA guidance</th><th scope="col">What to check at walkthrough</th></tr></thead><tbody>
<tr><th scope="row">ZIP codes reviewed</th><td>${esc(zips.join(", ") || "Confirm with address")}</td><td>Share the exact property street and ZIP for scheduling confirmation</td></tr>
<tr><th scope="row">Micro-climate exposure</th><td>${coastal ? "Coastal marine layer, salt mist, and morning humidity" : "Inland UV intensity, warm afternoons, and diurnal stucco expansion"}</td><td>${coastal ? "Check for osmotic blistering, chalking, and rusted exterior fasteners" : "Check south/west stucco walls for UV fade and hairline cracking"}</td></tr>
<tr><th scope="row">Coating &amp; prep priority</th><td>${coastal ? "Salt-neutralizing wash, breathable 100% acrylic finish, midday dry windows" : "Alkali-resistant masonry primer, UV-stable pigments, flexible crack patching"}</td><td>Confirm substrate moisture, patch texture blend, and primer spec in writing</td></tr>
<tr><th scope="row">HOA / local approvals</th><td>Many ${esc(city)} neighborhoods require written architectural color approval</td><td>Confirm committee turnaround, color-board size, and monotony rules early</td></tr>
</tbody></table></div>`;
  } else {
    return "";
  }

  if (opts?.collapsible) {
    const sum = opts.summary || "Primer, sheen & substrate specifications";
    return `<section id="${id}" class="field spec-panel"><details class="tech-details"><summary>${esc(sum)} ${icon("down")}</summary><div class="tech-details-body"><h2>${esc(title)}</h2><p>${esc(intro)}</p><p class="table-hint" aria-hidden="true">Swipe table horizontally on narrow screens to compare every column.</p>${tableInner}</div></details></section>`;
  }

  return `<section id="${id}" class="field spec-panel"><h2>${esc(title)}</h2><p>${esc(intro)}</p><p class="table-hint" aria-hidden="true">Swipe table horizontally on narrow screens to compare every column.</p>${tableInner}</section>`;
}

export function tldrBox(path: string) {
  const tldr = book[path]?.tldr;
  if (!tldr) return "";
  return `<p class="answer-lead">${esc(tldr)}</p>`;
}

export function processTimeline(path: string, heading = "Step-by-step plan") {
  const steps = book[path]?.process;
  if (!steps?.length) return "";
  return `<section id="process-steps" class="field process-band"><h2>${esc(heading)}</h2><ol class="process-steps">${steps
    .map(
      (s, i) =>
        `<li><span class="step-num" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span><div><h3>${esc(s.step)}</h3><p>${esc(s.detail)}</p></div></li>`,
    )
    .join("")}</ol></section>`;
}

export function faqBlock(path: string, headingText: string) {
  const items = pageFaqs(path);
  if (!items.length) return "";
  return `<section id="faq" class="field faq-block"><h2>${esc(headingText)}</h2><div class="faq-list">${items
    .map(
      (item, idx) =>
        `<details${idx === 0 ? " open" : ""}><summary>${esc(item.q)}${icon("down")}</summary><div class="faq-body"><p>${esc(item.a)}</p></div></details>`,
    )
    .join("")}</div></section>`;
}

export function renderParagraphs(text: string) {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p)}</p>`)
    .join("");
}

export function renderExample(path: string, title: string) {
  const ex = book[path]?.example;
  if (!ex) return "";
  return `<div class="example"><h3>${esc(title)}</h3>${renderParagraphs(ex)}</div>`;
}

export function feature(path: string, group: string) {
  const { heading, sections, photos, example } = book[path];
  const long = group === "resources" || group === "faq",
    compact = group === "legal",
    projects = group === "projects",
    local = group === "service-areas",
    helper = group === "tools";
  const text = sections.map(
    ({ title, text }, idx) =>
      `<div id="sec-${idx + 1}" class="sec-block"><h3>${esc(title)}</h3>${renderParagraphs(text)}</div>`,
  );
  const headingHtml = `<h2 id="details">${esc(heading)}</h2>`;
  const cityLabel = local ? cityNameForSlug(path.split("/")[2] || "") : "";
  const note = `<div class="example"><h3>${esc(
    local
      ? "An example in " + cityLabel
      : projects
        ? "What to inspect up close"
        : compact
          ? "Practical example"
          : long
            ? "Worked planning example"
            : "A practical North County example",
  )}</h3>${renderParagraphs(example)}</div>`;
  const faqHeading = local
    ? `Frequently asked questions about painting in ${cityLabel}, CA`
    : "Frequently asked questions";
  const specs = renderSpecTable(path, group);
  const timeline = processTimeline(path);
  const faqs = faqBlock(path, faqHeading);

  if (compact)
    return `<section class="field policy">${headingHtml}${text.join("")}${note}</section>`;
  if (helper)
    return `<section class="field tool-details">${headingHtml}<div class="longform-grid">${text.join("")}</div><div class="example-band">${note}</div></section>${specs}${faqs}`;
  if (long || projects) {
    const first = text[0] || "";
    const second = text[1] || "";
    const last = text.length >= 3 ? text[text.length - 1] : "";
    const middle = text.length > 3 ? text.slice(2, -1).join("") : "";
    return `<section class="field chapter${projects ? " study" : ""}">${headingHtml}<div class="duet">${first}${shot(photos[1])}</div>${second ? `<div class="duet reverse">${second}${shot(photos[2])}</div>` : ""}${middle ? `<div class="longform-grid">${middle}</div>` : ""}<div class="duet final-pair">${last}${note}</div></section>${timeline}${specs}${faqs}`;
  }
  const headSections = text.slice(0, 3).join("");
  const deepSections = text.slice(3).join("");
  return `<section class="field${local ? " town" : ""}">${headingHtml}<div class="duet${local ? "" : " reverse"}"><div class="steps-copy">${headSections}</div><div class="paired">${shot(photos[1])}${shot(photos[2])}</div></div>${deepSections ? `<div class="longform-grid">${deepSections}</div>` : ""}<div class="example-band">${note}</div></section>${timeline}${specs}${faqs}`;
}

export function closing(action: string) {
  return `<section class="closing"><div class="wrap"><div><h2>Talk through your painting project</h2><p>Share your city, property type, and the surfaces you want painted — or call Vista HQ at (760) 421-3216.</p></div><div class="closing-actions">${action}</div></div></section>`;
}
