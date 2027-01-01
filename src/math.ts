export type Inputs = Record<string, string>;
export type Book = {
  version: string;
  currency: "USD";
  effective: string;
  status: "draft" | "approved";
  approvedBy: string;
  rates: Record<
    "walls" | "ceiling" | "trim" | "exterior" | "doors" | "drawers",
    [number, number]
  >;
  minimum: number;
  fixed: number;
  roundTo: number;
  units: string;
  multipliers: Record<
    "prep" | "access" | "stucco" | "detail" | "spray",
    number
  >;
  includes: string;
  excludes: string;
};
export const colors: Record<string, string> = {
  "Sea glass": "#87ADA6",
  "Deep tide": "#32495F",
  Lagoon: "#326F73",
  "Beach grass": "#929A78",
  "Warm shell": "#EFE3CF",
  Sandstone: "#CAAA88",
  Clay: "#AC6552",
  Ink: "#303143",
};
export const scenes: Record<string, string[]> = {
  Interior: ["Wall", "Baseboard"],
  Exterior: ["Stucco", "Window trim"],
  Cabinets: ["Tall cabinets", "Island"],
};
const lrvSwatches: Record<string, [string, number]> = {
  "Swiss Coffee (Warm White)": ["#EFECE3", 83],
  "Alabaster (Soft Ivory)": ["#EDEAE0", 82],
  "White Dove (Classic White)": ["#F3F0E6", 85],
  "Navajo White (Coastal Cream)": ["#E9D9B8", 74],
  "Accessible Beige (Warm Greige)": ["#D1C7B8", 58],
  "Agreeable Gray (Neutral Gray)": ["#D1CBC1", 60],
  "Sea Salt (Coastal Mist)": ["#CDD2CA", 63],
  "Repose Gray (Cool Neutral)": ["#CCC9C0", 58],
  "Sandstone Stucco (Mid-Tone)": ["#B5A38C", 42],
  "Coastal Taupe (Medium Deep)": ["#8C7F70", 24],
  "Charcoal Trim (Dark Accent)": ["#3B3E45", 7],
  "Deep Pacific Indigo (Accent)": ["#232265", 4],
};
type Field = [string, string[]] | [string, number, number, number, number];
const dimensions: Field[] = [
  ["Length (ft)", 1, 200, 14, 0.1],
  ["Width (ft)", 1, 200, 12, 0.1],
  ["Wall height (ft)", 1, 40, 9, 0.1],
];
const coats: Field = ["Coats", 1, 4, 2, 1];
const prep: Field = ["Preparation", ["Light", "Extra repairs"]];
const access: Field = ["Access", ["Standard", "Difficult"]];
const openings: Field = ["Wall openings (sq ft)", 0, 32000, 0, 0.1];
export const models: Record<string, Field[]> = {
  Interior: [
    ...dimensions,
    openings,
    [
      "Surfaces",
      [
        "Walls",
        "Walls + ceiling",
        "Walls + baseboards",
        "Walls + ceiling + baseboards",
      ],
    ],
    coats,
    prep,
    access,
  ],
  Exterior: [
    ["Paintable area (sq ft)", 1, 30000, 1800, 0.1],
    ["Surface", ["Siding", "Stucco"]],
    ["Stories / access", ["One story", "Multiple stories or difficult access"]],
    coats,
    prep,
  ],
  Cabinets: [
    ["Doors", 0, 200, 16, 1],
    ["Drawers", 0, 200, 6, 1],
    ["Finish", ["Brush and roller", "Spray"]],
    ["Profile", ["Flat", "Detailed"]],
    prep,
  ],
  Commercial: [],
  HOA: [],
  Quantity: [
    ...dimensions,
    openings,
    ["Surface", ["Walls", "Ceiling", "Walls + ceiling"]],
    coats,
    ["Coverage (sq ft per gallon)", 1, 1000, 350, 1],
  ],
  CeilingQuantity: [
    ["Length (ft)", 0.1, 200, 16, 0.1],
    ["Width (ft)", 0.1, 200, 14, 0.1],
    coats,
    ["Coverage (sq ft per gallon)", 1, 1000, 350, 1],
  ],
  HouseGallons: [
    ["Home floor area (sq ft)", 200, 15000, 2000, 10],
    ["Ceiling height (ft)", 7, 20, 9, 0.5],
    ["Layout", ["Open floor plan", "Standard rooms", "Many partitions"]],
    ["Include ceilings", ["Walls only", "Walls + ceilings"]],
    coats,
    ["Coverage (sq ft per gallon)", 200, 450, 350, 10],
  ],
  ExteriorGallons: [
    ["Exterior wall area (sq ft)", 100, 30000, 2200, 10],
    ["Window & door deductions (sq ft)", 0, 10000, 250, 10],
    [
      "Substrate texture",
      [
        "Smooth stucco or fiber cement",
        "Medium sand / lace stucco",
        "Heavy dash or raw porous masonry",
      ],
    ],
    coats,
  ],
  StainGallons: [
    ["Total wood area (sq ft)", 50, 20000, 400, 10],
    [
      "Structure",
      [
        "Horizontal deck boards",
        "Vertical fence (both sides)",
        "Pergola or fascia beams",
      ],
    ],
    [
      "Wood condition",
      [
        "New or smooth cedar/redwood",
        "Weathered or dry boards",
        "Previously stained sound wood",
      ],
    ],
    ["Stain type", ["Penetrating semi-transparent", "Solid-color deck stain"]],
    coats,
  ],
  SheenSelector: [
    [
      "Room or surface",
      [
        "Bedroom or living room walls",
        "Hallway, family room or kids room",
        "Kitchen or bathroom walls",
        "Ceiling",
        "Baseboards, doors and window trim",
        "Kitchen or bath cabinets",
        "Commercial office or retail walls",
        "HOA exterior stucco or corridor",
        "Exterior stucco",
        "Exterior wood trim and fascia",
      ],
    ],
    [
      "Lighting & wall smoothness",
      [
        "Raking light or patched drywall",
        "Normal daylight",
        "Smooth Level 4/5 finish",
      ],
    ],
    [
      "Cleaning priority",
      [
        "Hide wall flaws first",
        "Balanced wipeability",
        "Frequent scrubbing & moisture",
      ],
    ],
  ],
  PrimerSelector: [
    [
      "Stucco condition",
      [
        "New or freshly patched raw stucco (< 30 days / high pH)",
        "Chalky, dusty or sun-oxidized old paint",
        "Hairline shrinkage cracks (< 1/16 in)",
        "Previously painted sound stucco (color change)",
      ],
    ],
    [
      "North County exposure",
      [
        "Coastal marine layer & salt air (West of I-5)",
        "Inland high UV & thermal swing (Vista / Escondido / Poway)",
      ],
    ],
    [
      "Topcoat plan",
      [
        "100% acrylic low-VOC finish",
        "High-build / breathable elastomeric system",
      ],
    ],
  ],
  HoaPlanner: [
    ["Number of buildings", 1, 150, 6, 1],
    [
      "Typical building height",
      ["1–2 stories", "3 stories", "4+ stories / lift access"],
    ],
    [
      "Primary exterior substrate",
      ["Stucco + wood trim", "Stucco + metal rails", "Mixed siding + stucco"],
    ],
    ["Years since last full repaint", 1, 30, 8, 1],
    [
      "SB-326 balcony or wood repairs needed",
      [
        "None expected",
        "Spot fascia / trim repair",
        "Coordinate with SB-326 / waterproofing",
      ],
    ],
  ],
  LrvChecker: [
    ["Reference palette swatch", Object.keys(lrvSwatches)],
    [
      "Exterior substrate",
      ["Stucco / masonry", "Wood trim / fascia", "Vinyl / composite siding"],
    ],
    [
      "Sun exposure",
      ["Coastal mild / north-facing", "Inland south or west full sun"],
    ],
  ],
  ...Object.fromEntries(
    Object.entries(scenes).map(([s, names]) => [
      s + " colors",
      names.map((n) => [n, ["Original", ...Object.keys(colors)]]),
    ]),
  ),
};
const MAX_INPUT_KEYS = 12;
export function calculate(kind: string, v: Inputs, book?: Book) {
  if (typeof kind !== "string" || !Object.hasOwn(models, kind))
    throw Error("Choose a project type.");
  if (!v || typeof v !== "object" || Array.isArray(v))
    throw Error("Check the selected options.");
  const model = models[kind];
  const keys = Object.keys(v);
  if (keys.length > MAX_INPUT_KEYS || keys.length !== model.length)
    throw Error("Check the selected options.");
  for (const f of model) {
    if (!Object.hasOwn(v, f[0]))
      throw Error("Check " + f[0].toLowerCase() + ".");
    const val = v[f[0]];
    if (
      typeof val !== "string" ||
      val.length > 120 ||
      (f.length === 2
        ? !f[1].includes(val)
        : !/^\d+(\.\d+)?$/.test(val) ||
          !Number.isFinite(+val) ||
          +val < f[1] ||
          +val > f[2] ||
          Math.abs(+val / f[4] - Math.round(+val / f[4])) > 1e-7)
    )
      throw Error("Check " + f[0].toLowerCase() + ".");
  }
  const summary = [kind, ...model.map(([key]) => key + " · " + v[key])].join(
    " / ",
  );
  if (!model.length)
    return {
      summary,
      result: "Individual review",
      note: "Share building counts, working hours and access restrictions for a written proposal.",
    };
  if (kind.endsWith(" colors"))
    return {
      summary,
      result: kind,
      note: "Compare physical samples before deciding.",
    };
  if (kind === "HouseGallons") {
    const floor = +v["Home floor area (sq ft)"];
    const h = +v["Ceiling height (ft)"];
    const mult =
      v.Layout === "Open floor plan"
        ? 2.6
        : v.Layout === "Many partitions"
          ? 3.4
          : 3.0;
    const netWalls = floor * mult * (h / 9) * 0.85;
    const ceil = v["Include ceilings"] === "Walls + ceilings" ? floor : 0;
    const c = +v.Coats;
    const cov = +v["Coverage (sq ft per gallon)"];
    const count = Math.ceil(((netWalls + ceil) * c) / cov - 1e-10);
    return {
      summary,
      result: count + " gallon" + (count === 1 ? "" : "s"),
      note:
        Math.round(netWalls) +
        " est. net wall sq ft" +
        (ceil ? " + " + ceil + " sq ft ceiling" : "") +
        " · " +
        c +
        " coats at " +
        cov +
        " sq ft/gal. Add separate primer for bare patches or dark color changes.",
    };
  }
  if (kind === "ExteriorGallons") {
    const gross = +v["Exterior wall area (sq ft)"];
    const ded = +v["Window & door deductions (sq ft)"];
    if (ded >= gross) throw Error("Deductions exceed exterior wall area.");
    const net = gross - ded;
    const cov = v["Substrate texture"].startsWith("Heavy")
      ? 220
      : v["Substrate texture"].startsWith("Medium")
        ? 275
        : 350;
    const c = +v.Coats;
    const count = Math.ceil((net * c) / cov - 1e-10);
    return {
      summary,
      result: count + " gallon" + (count === 1 ? "" : "s"),
      note:
        net +
        " net exterior sq ft · " +
        c +
        " coats at " +
        cov +
        " sq ft/gal (" +
        v["Substrate texture"] +
        "). Plan separate alkali-resistant masonry primer for raw stucco or patched cracks.",
    };
  }
  if (kind === "StainGallons") {
    const area = +v["Total wood area (sq ft)"];
    const c = +v.Coats;
    const baseCov = v["Wood condition"].startsWith("Weathered")
      ? 160
      : v["Wood condition"].startsWith("New")
        ? 250
        : 280;
    const cov = v["Stain type"].startsWith("Solid")
      ? Math.round(baseCov * 1.15)
      : baseCov;
    const count = Math.ceil((area * c) / cov - 1e-10);
    return {
      summary,
      result: count + " gallon" + (count === 1 ? "" : "s"),
      note:
        area +
        " wood sq ft (" +
        v.Structure +
        ") · " +
        c +
        " coat(s) at ~" +
        cov +
        " sq ft/gal using California SDAPCD low-VOC wood stain. Always test wood moisture below 15% before staining.",
    };
  }
  if (kind === "SheenSelector") {
    const surf = v["Room or surface"];
    const light = v["Lighting & wall smoothness"];
    const clean = v["Cleaning priority"];
    const raking = /raking/i.test(light);
    const smooth = light.startsWith("Smooth");
    const highClean = clean.startsWith("Frequent");
    const hideFirst = clean.startsWith("Hide");
    let rec = "Eggshell (MPI G2–G3)";
    let note =
      "Balances subtle washability with low glare across interior walls.";
    if (surf === "Ceiling") {
      rec = highClean
        ? "Moisture-Resistant Matte (MPI G2)"
        : "Dead Flat (MPI G1)";
      note = highClean
        ? "Resists kitchen and bath steam while suppressing lap marks better than eggshell."
        : "Eliminates lap marks and hides drywall seams under overhead and window raking light.";
    } else if (surf.includes("Cabinets") || surf.includes("cabinets")) {
      rec = highClean
        ? "Semi-Gloss 2K Poly or Urethane Enamel (MPI G5)"
        : "Satin 2K Poly or Urethane Enamel (MPI G4)";
      note = smooth
        ? "Level-smooth grain-filled doors hold crisp sheen uniformly with maximum grease and chemical resistance."
        : "Fine-finish sprayed satin softens subtle wood grain while resisting kitchen fingerprints and moisture.";
    } else if (surf.includes("Baseboards")) {
      rec = hideFirst
        ? "Satin Waterborne Urethane Enamel (MPI G4)"
        : "Semi-Gloss Waterborne Enamel (MPI G5)";
      note = smooth
        ? "Accentuates crisp milled profiles with hard blocking resistance against scuffs and vacuum bumps."
        : "Reduces visible nail-fill or brush imperfections while maintaining scrubbable trim durability.";
    } else if (surf === "Exterior stucco") {
      rec =
        raking || hideFirst
          ? "Flat 100% Acrylic (MPI G1)"
          : "Low-Sheen / Velvet 100% Acrylic (MPI G2)";
      note = highClean
        ? "Breathable low-sheen sheds coastal dust and rinses clean while staying vapor-permeable."
        : "Breathable flat acrylic hides stucco patch transitions and minimizes bright Southern California glare.";
    } else if (surf.includes("Exterior wood")) {
      rec = highClean
        ? "Semi-Gloss Exterior Acrylic Trim (MPI G5)"
        : "Satin / Low-Luster Exterior Acrylic (MPI G3–G4)";
      note =
        "Sheds moisture and resists UV chalking on fascia boards, eaves, and wood trim.";
    } else if (surf.includes("Kitchen or bathroom")) {
      rec = highClean
        ? "Satin Bath & Spa Acrylic (MPI G4)"
        : "Moisture-Resistant Eggshell (MPI G3)";
      note = raking
        ? "Pair with Level 4/5 drywall prep so side-lit moisture-resistant satin never highlights seam wave."
        : "Resists steam, mildew, and repeated wiping cleanly under daily kitchen and bath use.";
    } else if (surf.includes("Commercial office")) {
      rec = highClean
        ? "Scuff-Resistant Eggshell / Satin (MPI G3–G4)"
        : hideFirst
          ? "Zero-VOC Washable Matte (MPI G2)"
          : "Commercial Low-VOC Eggshell (MPI G3)";
      note =
        "Pair SDAPCD Rule 67.0.1 zero-VOC scuff-resistant acrylic with off-hours curing so offices and retail spaces reopen odor-free.";
    } else if (surf.includes("HOA exterior")) {
      rec = highClean
        ? "Low-Sheen / Satin 100% Acrylic (MPI G2–G4)"
        : "Flat / Velvet Breathable 100% Acrylic (MPI G1–G2)";
      note =
        "Confirm CC&R sheen limits under Davis-Stirling Civil Code § 4360 and verify breathable perm ratings on coastal stucco corridors.";
    } else if (surf.includes("Hallway")) {
      rec = highClean
        ? "Scrubbable Satin Acrylic (MPI G4)"
        : hideFirst
          ? "Scrubbable Matte Acrylic (MPI G2)"
          : "Washable Eggshell (MPI G3)";
      note =
        "High-traffic North County hallways need scrubbable resin balanced with wall-flaw tolerance.";
    } else {
      rec = highClean
        ? "Washable Eggshell or Satin (MPI G3–G4)"
        : raking || hideFirst
          ? "Washable Matte (MPI G2)"
          : smooth
            ? "Eggshell (MPI G3)"
            : "Velvet / Low-Sheen Eggshell (MPI G2–G3)";
      note = smooth
        ? "Level 4/5 smooth walls support rich eggshell or satin washability cleanly without exposing drywall joints."
        : "Softens coastal raking light over orange-peel or patched drywall while allowing gentle spot cleaning.";
    }
    return { summary, result: rec, note };
  }
  if (kind === "PrimerSelector") {
    const cond = v["Stucco condition"];
    const coastal = v["North County exposure"].startsWith("Coastal");
    const elast = v["Topcoat plan"].startsWith("High-build");
    let rec = "High-pH Alkali-Resistant Masonry Primer";
    let note =
      "Rated up to pH 13 to stop efflorescence and alkali burn on new or patched cementitious stucco.";
    if (cond.startsWith("Chalky")) {
      rec = "Penetrating Masonry Surface Conditioner / Sealer";
      note =
        "Binds chalky oxidized pigment after thorough washing so finish coats do not peel off powdery residue.";
    } else if (cond.startsWith("Hairline")) {
      rec = "Elastomeric Patch + Breathable Masonry Primer";
      note =
        "Fill active hairline cracks with textured elastomeric knife-grade filler, seal with masonry primer, then topcoat.";
    } else if (cond.startsWith("Previously painted")) {
      rec = "Spot Alkali Primer on Repairs + 100% Acrylic Bonding Coat";
      note =
        "Sound clean stucco needs spot priming over patches and bare substrates rather than an unnecessary full seal.";
    }
    note += elast
      ? " Because you selected a high-build elastomeric topcoat, verify moisture <15% and use a breathable high-perm (>=10 perms) system to avoid vapor blistering."
      : " Pair with two back-rolled coats of SDAPCD-compliant 100% acrylic low-VOC finish.";
    note += coastal
      ? " West of I-5, wash off marine salt crystals first and schedule priming between 10 am and 3 pm once morning dew clears."
      : " In inland North County heat, avoid priming stucco above 95°F surface temperature to prevent flash-drying.";
    return { summary, result: rec, note };
  }
  if (kind === "HoaPlanner") {
    const bldgs = +v["Number of buildings"];
    const years = +v["Years since last full repaint"];
    const substrate = v["Primary exterior substrate"];
    const phases = Math.max(1, Math.min(6, Math.ceil(bldgs / 4)));
    const sb =
      v["SB-326 balcony or wood repairs needed"].startsWith("Coordinate");
    const lift = v["Typical building height"].startsWith("4+")
      ? "boom/swing-stage lift access plan"
      : v["Typical building height"].startsWith("3")
        ? "32–40 ft ladder & boom lift clearance"
        : "standard 1–2 story staging";
    const subNote = substrate.includes("metal")
      ? " Include rust-inhibitive DTM priming for exterior metal railings and stair stringers."
      : substrate.includes("Mixed")
        ? " Separate masonry alkali-resistant priming from wood/siding stain-blocking specs in the RFP."
        : " Separate stucco crack-patching allowances from wood fascia/trim replacement unit rates.";
    const ageNote =
      years >= 10
        ? ` At ${years} years since the last full repaint, budget for chalk-binding masonry conditioner and higher wood-trim prep hours.`
        : ` At ${years} years since the last repaint, spot-priming sound stucco and renewing sun-exposed trim keeps reserve costs predictable.`;
    return {
      summary,
      result: `${phases}-phase board scope (${bldgs} building${bldgs === 1 ? "" : "s"})`,
      note: `Plan ${phases} rolling resident-notice phases with ${lift}, 3 comparable line-item bids, color mock-up boards for ARC sign-off, and Davis-Stirling notice windows.${subNote}${ageNote}${sb ? " Complete SB-326 structural/waterproofing repairs before priming so new paint is not cut open." : ""} Request an on-site board walkthrough for written pricing.`,
    };
  }
  if (kind === "LrvChecker") {
    const sw = lrvSwatches[v["Reference palette swatch"]];
    const [hex, lrv] = sw;
    const inland = v["Sun exposure"].startsWith("Inland");
    const stucco = v["Exterior substrate"].startsWith("Stucco");
    const risk =
      lrv < 30 && inland
        ? "High heat absorption — restrict to shaded doors/trim"
        : lrv < 45 && stucco && inland
          ? "Moderate thermal stress — verify HOA LRV minimum & use UV-stable exterior acrylic"
          : lrv >= 75
            ? "High reflectance — cool stucco temperatures; test against bright midday glare"
            : "Balanced Southern California reflectance";
    return {
      summary,
      result: `LRV ${lrv} · ${hex}`,
      note: `${risk}. Many North County HOAs require stucco body colors at LRV 45–80 to limit thermal hairline cracking and preserve neighborhood palette harmony. Always verify physical brush-out boards outdoors.`,
    };
  }
  if (kind === "CeilingQuantity") {
    const cl = +v["Length (ft)"],
      cw = +v["Width (ft)"],
      cc = +v.Coats,
      cov = +v["Coverage (sq ft per gallon)"];
    const area = cl * cw;
    const count = Math.ceil((area * cc) / cov - 1e-10);
    return {
      summary,
      result: count + " gallon" + (count === 1 ? "" : "s"),
      note:
        Math.round(area) +
        " sq ft ceiling · " +
        cc +
        " coat(s) at " +
        cov +
        " sq ft/gal (dead-flat MPI G1 ceiling paint). Add 10–15% for skimmed or newly primed gypsum.",
    };
  }
  const l = +v["Length (ft)"],
    w = +v["Width (ft)"],
    height = +v["Wall height (ft)"];
  const perimeter = 2 * (l + w),
    wall = perimeter * height - Number(v["Wall openings (sq ft)"]);
  if (wall < 0) throw Error("Openings exceed the wall area.");
  const coats = +v.Coats;
  if (kind === "Quantity") {
    const walls = v.Surface === "Ceiling" ? 0 : wall,
      ceiling = v.Surface === "Walls" ? 0 : l * w;
    const gallons =
      ((walls + ceiling) * coats) / +v["Coverage (sq ft per gallon)"];
    if (!gallons) throw Error("Include some paintable area.");
    const count = Math.ceil(gallons - 1e-10);
    return {
      summary,
      result: count + " gallon" + (count === 1 ? "" : "s"),
      note:
        wallText(walls, ceiling) +
        " · " +
        coats +
        " coat(s) at " +
        v["Coverage (sq ft per gallon)"] +
        " sq ft per gallon. Rounded up for one product. Allow separately for waste and primer.",
    };
  }
  if (kind === "Interior" && wall <= 0) throw Error("Include some wall area.");
  if (kind === "Cabinets" && !(+v.Doors + +v.Drawers))
    throw Error("Include at least one door or drawer.");
  const ceiling = v.Surfaces?.includes("ceiling") ? l * w : 0;
  const trim = v.Surfaces?.includes("baseboards") ? perimeter : 0;
  const area = +v["Paintable area (sq ft)"];
  const basis =
    kind === "Interior"
      ? wallText(wall, ceiling) +
        (trim ? " + " + trim.toFixed(1) + " ft baseboards" : "")
      : kind === "Exterior"
        ? area.toLocaleString("en-US") + " sq ft exterior"
        : +v.Doors + +v.Drawers + " cabinet fronts";
  if (!book) {
    const assumptions =
      kind === "Interior"
        ? `${coats} coat${coats === 1 ? "" : "s"} · ${v.Preparation} prep · ${v.Access} access`
        : kind === "Exterior"
          ? `${v.Surface} · ${v["Stories / access"]} · ${coats} coat${coats === 1 ? "" : "s"} · ${v.Preparation} prep`
          : `${v.Doors} doors, ${v.Drawers} drawers · ${v.Finish} finish · ${v.Profile} profile · ${v.Preparation} prep`;
    return {
      summary,
      result: basis,
      note: `${assumptions}. Online rates are unavailable — request a written quote with these measurements after a walkthrough.`,
    };
  }
  if (typeof book !== "object" || !book.rates || !book.multipliers)
    throw Error("Rates unavailable.");
  const m = book.multipliers,
    r = book.rates;
  function total(i: number) {
    let cost = 0;
    if (kind === "Interior")
      cost =
        (wall * r.walls[i] + ceiling * r.ceiling[i] + trim * r.trim[i]) *
        coats *
        (v.Access === "Difficult" ? m.access : 1);
    if (kind === "Exterior")
      cost =
        area *
        r.exterior[i] *
        coats *
        (v.Surface === "Stucco" ? m.stucco : 1) *
        (v["Stories / access"] === "One story" ? 1 : m.access);
    if (kind === "Cabinets")
      cost =
        (+v.Doors * r.doors[i] + +v.Drawers * r.drawers[i]) *
        (v.Finish === "Spray" ? m.spray : 1) *
        (v.Profile === "Detailed" ? m.detail : 1);
    const charge =
      cost * (v.Preparation === "Light" ? 1 : m.prep) + book!.fixed;
    return (
      Math.ceil(Math.max(book!.minimum, charge) / book!.roundTo) * book!.roundTo
    );
  }
  const low = total(0),
    high = total(1);
  if (
    !Number.isSafeInteger(high) ||
    !Number.isSafeInteger(low) ||
    low < 1 ||
    high < low
  )
    throw Error("Rates unavailable.");
  const dollars = (n: number) => "$" + n.toLocaleString("en-US");
  return {
    summary,
    version: book.version,
    low,
    high,
    result:
      low === high
        ? "From " + dollars(low)
        : dollars(low) + " – " + dollars(high),
    note:
      basis +
      ". " +
      book.includes +
      " " +
      book.excludes +
      " A walkthrough is required for a written quote.",
  };
}
function wallText(w: number, c: number) {
  return [
    w ? w.toFixed(1) + " sq ft walls" : "",
    c ? c.toFixed(1) + " sq ft ceiling" : "",
  ]
    .filter(Boolean)
    .join(" + ");
}
