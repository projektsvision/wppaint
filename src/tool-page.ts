import { field, select } from "./forms.js";
import { scenes, colors, models } from "./math.js";
import { esc } from "./layout.js";

const script = '<script type="module" src="/tools.js"></script>';

function compareMarkup(width: number, height: number, initialSplit: number) {
  return `<div class="compare"><canvas id="view" role="img" aria-label="Paint sample preview" width="${width}" height="${height}"></canvas>
<div class="split-controls"><label><span class="endpoints"><span>Original</span><span>Color preview</span></span>
<input type="range" aria-label="Amount of color preview visible" id="split" min="0" max="100" value="${initialSplit}"></label>
<div class="split-presets" role="group" aria-label="Comparison view presets"><button type="button" data-split="0" aria-pressed="${initialSplit === 0}">Original</button><button type="button" data-split="50" aria-pressed="${initialSplit === 50}">Split 50/50</button><button type="button" data-split="100" aria-pressed="${initialSplit === 100}">Color preview</button></div></div><p role="status" id="sceneState"></p></div>`;
}

const galleryCategories: [string, string][] = [
  ["all", "All"],
  ["exterior", "Exterior"],
  ["interior", "Interior"],
  ["cabinets", "Cabinets"],
  ["hoa", "HOA"],
  ["commercial", "Commercial"],
  ["wood", "Wood"],
];

export function zipCheckerWidget(
  heading = "Check your North County ZIP",
  headingTag: "h2" | "h3" = "h3",
) {
  const title = heading ? `<${headingTag}>${esc(heading)}</${headingTag}>` : "";
  return `<form class="zip-inline" data-zip-checker action="/tools/service-area-checker/" method="get" novalidate>
<div class="zip-inline-head">${title}<p>Enter a 5-digit ZIP to check our North County service area list.</p></div>
<div class="zip-inline-row"><label><span>Property ZIP code</span><input type="text" name="zip" inputmode="numeric" autocomplete="postal-code" pattern="[0-9]{5}" maxlength="5" placeholder="92081" required></label><button class="cta" type="submit">Check ZIP</button></div>
<div class="zip-inline-out"><p role="status" data-zip-status></p><p role="alert" data-zip-alert></p><a class="zip-inline-link" data-zip-link href="/free-estimate/">Request a free estimate</a></div>
</form>`;
}

export function gallery(list: string) {
  const pills = galleryCategories
    .map(
      ([value, label]) =>
        `<button type="button" data-gallery-filter="${value}" aria-pressed="${value === "all"}">${esc(label)}</button>`,
    )
    .join("");
  return `<h2>Explore project types</h2><div class="tool" id="gallery">
<div hidden id="filters" class="gallery-filters"><div class="gallery-filter-group" role="group" aria-label="Filter painting ideas by category">${pills}</div><button type="button" id="resetFilter" class="secondary-btn">Reset filter</button></div>
<p role="status" id="galleryCount" class="filter-status" tabindex="-1"></p><p role="status" id="empty" hidden>No project guides match this category. Select Reset filter to view all project types.</p>${list}
<h2>Compare a window trim color</h2><p>Use the slider or preset buttons to compare the original photograph with a clay trim preview. Always confirm physical paint samples in daylight.</p>
<div hidden id="comparison">${compareMarkup(600, 400, 50)}</div><noscript><div class="noscript-compare"><figure><img src="/assets/home-760.webp" width="760" height="507" alt="Exterior stucco facade with blue-green window trim in daylight"><figcaption>Original exterior stucco and trim finish reference</figcaption></figure><figure><img src="/assets/room.webp" width="600" height="900" alt="Sunlit interior wall paired with crisp white baseboard trim"><figcaption>Neutral interior wall and trim reference — enable JavaScript to preview paint colors interactively</figcaption></figure></div></noscript></div>${script}`;
}

const transfer =
  '<a class="cta" id="transfer" href="/free-estimate/">Use in my estimate</a>';

const studio = `<section class="tool studio" id="studio" hidden>${compareMarkup(600, 900, 100)}
<div><div class="pair">${select("scene", "Photograph", Object.keys(scenes))}<label>Surface<select id="surface"></select></label></div>
<h2>Choose a color</h2><div id="swatches">${Object.entries(colors)
  .map(
    ([name, hex]) =>
      `<button type="button" data-hex="${esc(hex)}" data-color="${esc(name)}" aria-pressed="false"><i aria-hidden="true"></i><span>${esc(name)}<small>${esc(hex)}</small></span></button>`,
  )
  .join("")}</div>
<p class="swatch-note">Screen colors vary by display. Always check physical brushed samples in daylight before painting.</p>
<div class="buttons"><button type="button" id="undo" class="secondary-btn">Undo</button><button type="button" id="resetScene" class="secondary-btn">Reset</button><button type="button" id="save" class="secondary-btn">Save image</button></div>${transfer}</div></section>`;

type ToolSpec = {
  model: string;
  cta: string;
  heading: string;
  note: string;
  pricing?: boolean;
  preset?: Record<string, string>;
};

const toolMap: Record<string, ToolSpec> = {
  "interior-painting-cost-calculator": {
    model: "Interior",
    cta: "Calculate interior scope",
    heading: "Interior planning range",
    note: "Measure room length, width, and wall height. No contact details required.",
    pricing: true,
  },
  "exterior-stucco-painting-cost-calculator": {
    model: "Exterior",
    cta: "Calculate exterior scope",
    heading: "Exterior planning range",
    note: "Enter paintable exterior square footage, surface type, and story access.",
    pricing: true,
    preset: { Surface: "Stucco" },
  },
  "cabinet-painting-cost-calculator": {
    model: "Cabinets",
    cta: "Calculate cabinet scope",
    heading: "Cabinet planning range",
    note: "Count cabinet doors and drawer fronts, then choose spray or brush/roller finish.",
    pricing: true,
    preset: { Finish: "Spray" },
  },
  "room-paint-gallon-calculator": {
    model: "Quantity",
    cta: "Calculate room gallons",
    heading: "Paint needed",
    note: "Enter room dimensions and door/window deductions in square feet.",
  },
  "12x12-room-paint-calculator": {
    model: "Quantity",
    cta: "Calculate 12×12 room paint",
    heading: "Paint needed (12×12 preset)",
    note: "Pre-filled for a standard 12 × 12 ft bedroom with 8 ft walls and one door/window opening.",
    preset: {
      "Length (ft)": "12",
      "Width (ft)": "12",
      "Wall height (ft)": "8",
      "Wall openings (sq ft)": "35",
      Surface: "Walls",
    },
  },
  "1500-sq-ft-house-paint-calculator": {
    model: "HouseGallons",
    cta: "Calculate 1,500 sq ft paint",
    heading: "Whole-house paint estimate",
    note: "Pre-filled for a 1,500 sq ft home interior. Adjust ceiling height, layout, and coat count.",
    preset: { "Home floor area (sq ft)": "1500" },
  },
  "2000-sq-ft-house-paint-calculator": {
    model: "HouseGallons",
    cta: "Calculate 2,000 sq ft paint",
    heading: "Whole-house paint estimate",
    note: "Pre-filled for a 2,000 sq ft home interior. Adjust ceiling height, layout, and coat count.",
    preset: { "Home floor area (sq ft)": "2000" },
  },
  "ceiling-paint-calculator": {
    model: "CeilingQuantity",
    cta: "Calculate ceiling gallons",
    heading: "Ceiling paint needed",
    note: "Enter ceiling length and width using standard 350 sq ft/gal dead-flat MPI G1 ceiling coverage.",
  },
  "exterior-house-paint-gallon-calculator": {
    model: "ExteriorGallons",
    cta: "Calculate exterior gallons",
    heading: "Exterior paint needed",
    note: "Accounts for lower coverage on sand, lace, and dash stucco compared to smooth siding.",
  },
  "deck-and-fence-stain-calculator": {
    model: "StainGallons",
    cta: "Calculate stain gallons",
    heading: "Wood stain needed",
    note: "Adjusts gallon coverage for weathered redwood/cedar absorption and California low-VOC stains.",
  },
  "paint-sheen-selector": {
    model: "SheenSelector",
    cta: "Recommend paint sheen",
    heading: "Recommended sheen & MPI level",
    note: "Select your surface, lighting condition, and scrub priority to match the right finish.",
  },
  "stucco-primer-selector": {
    model: "PrimerSelector",
    cta: "Recommend stucco primer",
    heading: "Recommended primer system",
    note: "Match your stucco condition and coastal vs. inland exposure to the right primer spec.",
  },
  "hoa-repaint-budget-planner": {
    model: "HoaPlanner",
    cta: "Build HOA repaint plan",
    heading: "Board phasing & scope plan",
    note: "Estimate project phases, access equipment, and SB-326 coordination steps for multi-building communities.",
  },
  "paint-color-lrv-checker": {
    model: "LrvChecker",
    cta: "Check LRV & heat risk",
    heading: "Light reflectance & stucco guidance",
    note: "Check LRV percentage, thermal stress on stucco, and North County HOA palette suitability.",
  },
};

export function toolPage(slug: string) {
  if (slug === "color-visualizer")
    return (
      studio +
      script +
      "<noscript>Call (760) 421-3216 for help with your project, or enable JavaScript for the interactive tools.</noscript>"
    );

  const quantity = slug === "paint-quantity-calculator";
  const zip = slug === "service-area-checker";
  const custom = toolMap[slug];

  const modelName =
    custom?.model || (quantity ? "Quantity" : zip ? "" : "Interior");
  const fieldCount = modelName ? (models[modelName]?.length ?? 0) : 0;
  const dataAttrs =
    (fieldCount ? ` data-fields="${fieldCount}"` : "") +
    (custom
      ? ` data-model="${esc(custom.model)}"${custom.pricing ? ' data-pricing="1"' : ""}${custom.preset ? ` data-preset="${esc(JSON.stringify(custom.preset))}"` : ""}`
      : "");

  const heading = custom
    ? custom.heading
    : zip
      ? "Service area"
      : quantity
        ? "Paint needed"
        : "Planning range";

  const cta = custom
    ? custom.cta
    : zip
      ? "Check area"
      : quantity
        ? "Calculate gallons"
        : "Show my range";

  const note = custom
    ? custom.note
    : zip
      ? "We’ll check the ZIP against our area list."
      : quantity
        ? "Use feet for dimensions. Enter the total area of doors and windows in square feet."
        : "Enter measured dimensions for one room, an exterior or a set of cabinets. No contact details needed.";

  const leadControl = zip
    ? field(
        "zip",
        "Property ZIP code",
        'inputmode="numeric" autocomplete="postal-code" pattern="[0-9]{5}" maxlength="5" placeholder="92081" required',
      )
    : quantity || custom
      ? ""
      : select("kind", "Project", [
          "Interior",
          "Exterior",
          "Cabinets",
          "Commercial",
          "HOA",
        ]);

  const instantFixed = Boolean(custom && !custom.pricing);
  const formAttrs = zip ? " novalidate" : "";
  const form = `<form class="tool bench" id="planner"${dataAttrs}${formAttrs} hidden><div>${leadControl}
<div class="pair" id="fields"></div><div class="buttons tool-actions"><button class="cta" type="submit">${esc(cta)}</button><button type="button" id="resetTool" class="secondary-btn">Reset</button></div></div>
<div class="result" tabindex="-1"><h2 id="resultHeading">${esc(heading)}</h2><div role="status"><strong id="answer"></strong><p id="note">${esc(note)}</p></div><p role="status" id="toolStatus" class="tool-status"></p><p role="alert"></p><div id="use"${instantFixed ? "" : " hidden"}>${transfer}</div></div></form>`;

  return (
    form +
    script +
    "<noscript>Call (760) 421-3216 for help with your project, or enable JavaScript for the interactive tools.</noscript>"
  );
}
