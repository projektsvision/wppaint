import { readFileSync, existsSync } from "node:fs";
import { z } from "zod";
import { esc, icon } from "./layout.js";

const read = (name: string) =>
  JSON.parse(readFileSync("content/" + name + ".json", "utf8"));

const library = new Map(
  z
    .array(
      z.object({
        id: z.string().regex(/^[a-z]+$/),
        desc: z.string().min(10),
        source: z.url({ protocol: /^https?$/ }),
      }),
    )
    .parse(read("library"))
    .map((p) => [p.id, p.desc]),
);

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
  .refine((id) => library.has(id), { message: "Unknown photo id in library" });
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

export const file = (id: string, w = 1280) => `/assets/field/${id}-${w}.webp`;

for (const id of library.keys())
  for (const w of [560, 1280])
    if (!existsSync("." + file(id, w)))
      throw Error("Missing local photo " + id);

export function shot(id: string, eager = false, small = false) {
  const alt = library.get(id);
  if (!alt) throw Error("Unknown photo " + id);
  return `<img src="${file(id)}" width="1280" height="960" srcset="${file(id, 560)} 560w, ${file(id)} 1280w" sizes="(max-width: 849px) 92vw, ${small ? "(max-width: 1390px) 30vw, 405px" : "(max-width: 1390px) 45vw, 620px"}" ${eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'} alt="${esc(alt)}">`;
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

export function renderSpecTable(path: string, group: string) {
  const custom = book[path]?.specTable;
  if (custom) {
    const id =
      group === "service-areas"
        ? "local-specs"
        : group === "services"
          ? "scope-specs"
          : group === "resources" || group === "faq"
            ? "comparison-matrix"
            : "reference-chart";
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
    return `<section id="${id}" class="field spec-panel"><h2>${esc(custom.title)}</h2><p>${esc(custom.intro)}</p><p class="table-hint" aria-hidden="true">Swipe table horizontally on narrow screens to compare every column.</p><div class="table-wrap" tabindex="0" role="region" aria-label="${esc(custom.title)}"><table><thead><tr>${headCells}</tr></thead><tbody>${bodyRows}</tbody></table></div></section>`;
  }
  if (group === "service-areas") {
    const slug = path.split("/")[2] || "";
    const city = cityNameForSlug(slug);
    const zips = coverageData.cities[city] || [];
    const coastal = coastalSlugs.has(slug);
    return `<section id="local-specs" class="field spec-panel"><h2>${esc(city)} painting climate &amp; ZIP reference</h2>
<p>Local exposure and neighborhood rules shape surface preparation, recoat windows, and finish durability in ${esc(city)}.</p><p class="table-hint" aria-hidden="true">Swipe table horizontally on narrow screens to compare every column.</p>
<div class="table-wrap" tabindex="0" role="region" aria-label="${esc(city)} painting climate and ZIP reference"><table><thead><tr><th scope="col">Planning factor</th><th scope="col">${esc(city)}, CA guidance</th><th scope="col">What to check at walkthrough</th></tr></thead><tbody>
<tr><th scope="row">ZIP codes reviewed</th><td>${esc(zips.join(", ") || "Confirm with address")}</td><td>Share the exact property street and ZIP for scheduling confirmation</td></tr>
<tr><th scope="row">Micro-climate exposure</th><td>${coastal ? "Coastal marine layer, salt mist, and morning humidity" : "Inland UV intensity, warm afternoons, and diurnal stucco expansion"}</td><td>${coastal ? "Check for osmotic blistering, chalking, and rusted exterior fasteners" : "Check south/west stucco walls for UV fade and hairline cracking"}</td></tr>
<tr><th scope="row">Coating &amp; prep priority</th><td>${coastal ? "Salt-neutralizing wash, breathable 100% acrylic finish, midday dry windows" : "Alkali-resistant masonry primer, UV-stable pigments, flexible crack patching"}</td><td>Confirm substrate moisture, patch texture blend, and primer spec in writing</td></tr>
<tr><th scope="row">HOA / local approvals</th><td>Many ${esc(city)} neighborhoods require written architectural color approval</td><td>Confirm committee turnaround, color-board size, and monotony rules early</td></tr>
</tbody></table></div></section>`;
  }
  return "";
}

export function tldrBox(path: string) {
  const tldr = book[path]?.tldr;
  if (!tldr) return "";
  return `<div class="tldr" role="note" aria-label="Quick summary"><p class="tldr-label">Key takeaway</p><p>${esc(tldr)}</p></div>`;
}

export function processTimeline(path: string) {
  const steps = book[path]?.process;
  if (!steps?.length) return "";
  return `<section id="process-steps" class="field process-band"><h2>Step-by-step execution plan</h2><ol class="process-steps">${steps
    .map(
      (s, i) =>
        `<li><span class="step-num" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span><div><h3>${esc(s.step)}</h3><p>${esc(s.detail)}</p></div></li>`,
    )
    .join("")}</ol></section>`;
}

export function faqBlock(path: string, headingText: string) {
  const items = pageFaqs(path);
  if (!items.length) return "";
  return `<section id="faq" class="field faq-block"><h2>${esc(headingText)}</h2><p class="faq-lead">Direct answers to the most common questions homeowners, business managers, and HOA boards ask before scheduling a walkthrough.</p><div class="faq-list">${items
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

export function feature(path: string, group: string) {
  const { heading, sections, photos, example } = book[path];
  const long = group === "resources" || group === "faq",
    compact = group === "legal",
    projects = group === "projects",
    local = group === "service-areas",
    helper = group === "tools" || path === "/free-estimate/";
  const intro = helper ? shot(photos[0]) : "";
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
    return `<section class="field policy">${headingHtml}${text.join("")}${note}</section>${specs}${faqs}`;
  if (long || projects) {
    const first = text[0] || "";
    const second = text[1] || "";
    const last = text.length >= 3 ? text[text.length - 1] : "";
    const middle = text.length > 3 ? text.slice(2, -1).join("") : "";
    return `<section class="field chapter${projects ? " study" : ""}">${headingHtml}<div class="duet">${first}${shot(photos[1])}</div>${second ? `<div class="duet reverse">${second}${shot(photos[2])}</div>` : ""}${middle ? `<div class="longform-grid">${middle}</div>` : ""}<div class="duet final-pair">${last}${note}</div></section>${timeline}${specs}${faqs}`;
  }
  const headSections = text.slice(0, 3).join("");
  const deepSections = text.slice(3).join("");
  return `<section class="field${local ? " town" : ""}">${headingHtml}<div class="duet${local ? "" : " reverse"}"><div class="steps-copy">${headSections}</div><div class="paired">${intro}${shot(photos[1])}${shot(photos[2])}</div></div>${deepSections ? `<div class="longform-grid">${deepSections}</div>` : ""}<div class="example-band">${note}</div></section>${timeline}${specs}${faqs}`;
}

export function closing(action: string) {
  return `<section class="closing"><div class="wrap"><div><h2>Talk through your painting project</h2><p>Share your city, property type, and the surfaces you want refreshed — or call Vista HQ at (760) 421-3216.</p></div>${action}</div></section>`;
}
