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
      kind === "Commercial" ? "office" : kind === "HOA" ? "community" : "home";
    const work = kind.split(" ")[0];
    const data = {
      until: Date.now() + 3600000,
      property: zip ? "" : property,
      services: zip
        ? []
        : [
            ["Interior", "Exterior", "Cabinets"].includes(work)
              ? work
              : kind === "Quantity"
                ? "Interior"
                : "Other or unsure",
          ],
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
    document
      .querySelectorAll<HTMLAnchorElement>("#gallery .linklist a")
      .forEach((a) => {
        const filter = select("filter").value;
        a.hidden =
          select("location").selectedIndex === 1 ||
          (filter !== "All" &&
            !a.textContent.toLowerCase().includes(filter.toLowerCase()));
        if (!a.hidden) visible++;
      });
    get("empty").hidden = !!visible;
  };
  studio(true, attach);
} else if (get("studio")) {
  get("studio").hidden = false;
  studio(false, attach);
} else if (form) {
  form.hidden = false;
  const project = select("kind");
  const zip = select("zip");
  const panel = form.querySelector<HTMLElement>(".result")!;
  const alert = form.querySelector<HTMLElement>("[role=alert]")!;
  const fields = get("fields");
  const kind = () => project?.value || "Quantity";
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
      if (spec.length === 2) {
        const input = document.createElement("select");
        input.name = spec[0];
        for (const v of spec[1]) input.add(new Option(v, v));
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
        input.value = String(spec[3]);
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
          : /exterior|stucco/.test(s)
            ? "Exterior"
            : "Interior";
    project.onchange = update;
  }
  if (!zip) update();
  form.oninput = () => {
    clear();
    get("note").textContent =
      "Submit your updated details to see a new result.";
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
        if (project && fields.childElementCount) {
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
