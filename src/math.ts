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
  ...Object.fromEntries(
    Object.entries(scenes).map(([s, names]) => [
      s + " colors",
      names.map((n) => [n, ["Original", ...Object.keys(colors)]]),
    ]),
  ),
};
export function calculate(kind: string, v: Inputs, book?: Book) {
  if (!Object.hasOwn(models, kind)) throw Error("Choose a project type.");
  const model = models[kind];
  if (Object.keys(v).length !== model.length)
    throw Error("Check the selected options.");
  for (const f of model) {
    const val = v[f[0]];
    if (
      typeof val !== "string" ||
      (f.length === 2
        ? !f[1].includes(val)
        : !/^\d+(\.\d+)?$/.test(val) ||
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
  if (!book)
    return {
      summary,
      result: "Request a written quote",
      note: "Rates are unavailable. Send these measurements with your request.",
    };
  const m = book.multipliers,
    r = book.rates;
  const ceiling = v.Surfaces?.includes("ceiling") ? l * w : 0;
  const trim = v.Surfaces?.includes("baseboards") ? perimeter : 0;
  const area = +v["Paintable area (sq ft)"];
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
  const basis =
    kind === "Interior"
      ? wallText(wall, ceiling) +
        (trim ? " + " + trim.toFixed(1) + " ft baseboards" : "")
      : kind === "Exterior"
        ? area + " sq ft exterior"
        : +v.Doors + +v.Drawers + " cabinet fronts";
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
