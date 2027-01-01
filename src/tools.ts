import { models, calculate, type Inputs, type Book } from "./math.js";
import { studio } from "./studio.js";
import { track } from "./events.js";
const get = (id: string) => document.getElementById(id)!;
const select = (name: string) =>
  document.querySelector<HTMLSelectElement>('[name="' + name + '"]')!;
const form = get("planner") as HTMLFormElement;
const link = get("transfer") as HTMLAnchorElement;
function attach(
  kind: string,
  inputs: Inputs,
  version?: string,
  zip?: string,
  city?: string,
) {
  link.href = "/free-estimate/?from=planner";
  link.onclick = () => {
    const property =
      kind === "Commercial"
        ? "office"
        : kind === "HOA" || kind === "HoaPlanner"
          ? "community"
          : "home";
    const work = kind.split(" ")[0];
    const mapped = ["Interior", "Exterior", "Cabinets"].includes(work)
      ? work
      : kind === "Quantity" ||
          kind === "CeilingQuantity" ||
          kind === "HouseGallons"
        ? "Interior"
        : kind === "ExteriorGallons" ||
            kind === "PrimerSelector" ||
            kind === "LrvChecker"
          ? "Exterior"
          : kind === "StainGallons"
            ? "Staining"
            : "Other or unsure";
    const data = {
      until: Date.now() + 3600000,
      property: zip ? "" : property,
      services: zip ? [] : [mapped],
      zip,
      city,
      plan: zip ? undefined : { kind, inputs, version },
    };
    try {
      sessionStorage.setItem("wp-selection", JSON.stringify(data));
    } catch {
      link.href = "/free-estimate/";
    }
  };
}
if (get("gallery")) {
  get("filters").hidden = get("comparison").hidden = false;
  get("filters").onchange = () => {
    let visible = 0;
    const filter = select("filter").value.toLowerCase();
    const verifiedOnly = select("location").selectedIndex === 1;
    document
      .querySelectorAll<HTMLAnchorElement>("#gallery .visual-links a")
      .forEach((a) => {
        a.hidden =
          verifiedOnly ||
          (filter !== "all" &&
            !(a.textContent || "").toLowerCase().includes(filter));
        if (!a.hidden) visible++;
      });
    get("empty").hidden = !!visible;
    const countEl = document.getElementById("galleryCount");
    if (countEl)
      countEl.textContent = visible
        ? `Showing ${visible} project ${visible === 1 ? "study" : "studies"}`
        : "";
  };
  studio(true, attach);
} else if (get("studio")) {
  get("studio").hidden = false;
  studio(false, attach);
} else if (form) {
  form.hidden = false;
  const project = select("kind");
  const zip = select("zip");
  const fixedModel = form.dataset.model || "";
  const needsPricing = !!project || form.dataset.pricing === "1";
  let presets: Record<string, string> = {};
  try {
    if (form.dataset.preset) presets = JSON.parse(form.dataset.preset);
  } catch {}
  const panel = form.querySelector<HTMLElement>(".result")!;
  const alert = form.querySelector<HTMLElement>("[role=alert]")!;
  const fields = get("fields");
  const kind = () => project?.value || fixedModel || "Quantity";
  const submit = form.querySelector("button")!;
  let revision = 0;
  function clear() {
    revision++;
    get("use").hidden = true;
    get("answer").textContent =
      get("note").textContent =
      alert.textContent =
        "";
  }
  function update() {
    fields.replaceChildren();
    for (const spec of models[kind()]) {
      const label = document.createElement("label");
      label.textContent = spec[0];
      const presetVal = presets[spec[0]];
      if (spec.length === 2) {
        const input = document.createElement("select");
        input.name = spec[0];
        for (const v of spec[1]) input.add(new Option(v, v));
        if (presetVal && spec[1].includes(presetVal)) input.value = presetVal;
        label.append(input);
      } else {
        const input = document.createElement("input");
        input.name = spec[0];
        input.type = "number";
        input.inputMode = spec[4] === 1 ? "numeric" : "decimal";
        input.required = true;
        input.min = String(spec[1]);
        input.max = String(spec[2]);
        input.step = String(spec[4]);
        input.value = presetVal ?? String(spec[3]);
        label.append(input);
      }
      fields.append(label);
    }
    if (project)
      submit.textContent = fields.childElementCount
        ? "Show my range"
        : "Review my project";
  }
  if (project) {
    const s = new URLSearchParams(location.search).get("service") || "";
    project.value = /^hoa|multifamily/.test(s)
      ? "HOA"
      : /office|retail|warehouse|commercial/.test(s)
        ? "Commercial"
        : s.includes("cabinet")
          ? "Cabinets"
          : /exterior|stucco|stain/.test(s)
            ? "Exterior"
            : "Interior";
    project.onchange = update;
  }
  if (!zip) update();
  const instantTool = !!fixedModel && !needsPricing && !zip;
  function computeInstant() {
    try {
      const v = Object.fromEntries(new FormData(form)) as Inputs;
      delete v.kind;
      const result = calculate(kind(), v);
      alert.textContent = "";
      get("answer").textContent = result.result;
      get("note").textContent = result.note;
      attach(kind(), v);
      get("use").hidden = false;
    } catch (err) {
      get("use").hidden = true;
      get("answer").textContent = "";
      get("note").textContent = "";
      alert.textContent = (err as Error).message;
    }
  }
  if (instantTool) computeInstant();
  let inputTimer: ReturnType<typeof setTimeout> | undefined;
  form.oninput = () => {
    if (instantTool) {
      clearTimeout(inputTimer);
      inputTimer = setTimeout(computeInstant, 200);
      return;
    }
    clear();
    get("note").textContent =
      "Submit your updated details to see a new result.";
  };
  form.onchange = () => {
    if (instantTool) {
      clearTimeout(inputTimer);
      computeInstant();
    }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    clear();
    const request = revision;
    get("note").textContent = "Checking…";
    submit.disabled = true;
    try {
      if (zip) {
        const resp = await fetch(
          "/api/coverage?zip=" + encodeURIComponent(zip.value),
          { signal: AbortSignal.timeout(7000) },
        );
        if (!resp.ok) throw Error();
        const result = await resp.json();
        if (request !== revision) return;
        get("answer").textContent = result.city || "Address check";
        get("note").textContent = result.message;
        attach("", {}, undefined, zip.value, result.city);
      } else {
        let book: Book | undefined;
        if (needsPricing && fields.childElementCount) {
          try {
            const res = await fetch("/api/pricing", {
              signal: AbortSignal.timeout(7000),
            });
            const data = await res.json();
            if (data.rates) book = data;
          } catch {}
        }
        if (request !== revision) return;
        const v = Object.fromEntries(new FormData(form)) as Inputs;
        delete v.kind;
        const result = calculate(kind(), v, book);
        get("answer").textContent = result.result;
        get("note").textContent = result.note;
        attach(kind(), v, book?.version);
      }
      get("use").hidden = false;
      track(zip ? "coverage_checked" : "estimator_completed");
    } catch (e) {
      if (request !== revision) return;
      get("note").textContent = "";
      alert.textContent = zip
        ? "Coverage unavailable. Please call or retry."
        : (e as Error).message;
    } finally {
      submit.disabled = false;
      if (request === revision) panel.focus();
    }
  };
}
