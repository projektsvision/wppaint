import { models, calculate, type Inputs, type Book } from "./math.js";
import { studio } from "./studio.js";
import { track } from "./events.js";

const get = (id: string) => document.getElementById(id)!;
const form = document.getElementById("planner") as HTMLFormElement | null;
const link = document.getElementById("transfer") as HTMLAnchorElement | null;

function mapTransfer(kind: string, inputs: Inputs, zip?: string) {
  if (zip) return { property: "", services: [] as string[] };
  if (kind === "Commercial")
    return { property: "office", services: [] as string[] };
  if (kind === "HOA" || kind === "HoaPlanner")
    return { property: "community", services: [] as string[] };
  if (kind === "SheenSelector") {
    const surface = inputs["Room or surface"] || "";
    if (surface === "Commercial office or retail walls")
      return { property: "office", services: [] as string[] };
    if (surface === "HOA exterior stucco or corridor")
      return { property: "community", services: [] as string[] };
    if (surface.toLowerCase().includes("cabinet"))
      return { property: "home", services: ["Cabinets"] };
    if (surface.startsWith("Exterior"))
      return { property: "home", services: ["Exterior"] };
    return { property: "home", services: ["Interior"] };
  }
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
          : "Other / not sure";
  return { property: "home", services: [mapped] };
}

function attach(
  kind: string,
  inputs: Inputs,
  version?: string,
  zip?: string,
  city?: string,
) {
  if (!link) return;
  const cleanZip = zip?.trim() || undefined;
  const cleanCity = city?.trim() || undefined;
  const saveSelection = () => {
    const { property, services } = mapTransfer(kind, inputs, cleanZip);
    const data = {
      until: Date.now() + 3600000,
      property,
      services,
      zip: cleanZip,
      city: cleanCity,
      plan: cleanZip ? undefined : { kind, inputs, version },
    };
    try {
      sessionStorage.setItem("wp-selection", JSON.stringify(data));
    } catch {
      link.href = "/free-estimate/";
    }
  };
  link.href = "/free-estimate/?from=planner";
  saveSelection();
  link.onclick = saveSelection;
}

if (document.getElementById("gallery")) {
  const filtersEl = get("filters");
  filtersEl.hidden = get("comparison").hidden = false;
  const filterBtns = [
    ...filtersEl.querySelectorAll<HTMLButtonElement>("[data-gallery-filter]"),
  ];
  const resetFilterBtn = document.getElementById(
    "resetFilter",
  ) as HTMLButtonElement | null;
  const cards = [
    ...document.querySelectorAll<HTMLAnchorElement>("#gallery .visual-links a"),
  ];
  const countEl = document.getElementById("galleryCount");
  const emptyEl = get("empty");
  const filterKey = "wp-gallery-filter";
  const matchers: Record<string, RegExp> = {
    exterior: /exterior/,
    interior: /interior/,
    cabinets: /cabinet/,
    hoa: /\bhoa\b|community/,
    commercial: /commercial/,
    wood: /wood|stain/,
  };
  const labels = new Map(
    filterBtns.map((b) => [
      b.dataset.galleryFilter || "all",
      b.textContent?.trim() || "All",
    ]),
  );

  function normalizeCategory(raw: string | null) {
    const val = (raw || "").trim().toLowerCase();
    return labels.has(val) ? val : "all";
  }

  function readInitialCategory() {
    const fromUrl = new URLSearchParams(location.search).get("category");
    if (fromUrl) return normalizeCategory(fromUrl);
    const nav = performance.getEntriesByType("navigation")[0] as
      PerformanceNavigationTiming | undefined;
    const fromProject = document.referrer.startsWith(
      location.origin + "/projects/",
    );
    if (nav?.type === "back_forward" || fromProject) {
      try {
        return normalizeCategory(sessionStorage.getItem(filterKey));
      } catch {}
    }
    return "all";
  }

  function applyFilter(
    raw: string,
    opts: { syncUrl?: boolean; announceReset?: boolean } = {},
  ) {
    const cat = normalizeCategory(raw);
    const pattern = matchers[cat];
    let visible = 0;
    for (const btn of filterBtns) {
      btn.setAttribute(
        "aria-pressed",
        String((btn.dataset.galleryFilter || "all") === cat),
      );
    }
    for (const a of cards) {
      const hay = (
        (a.textContent || "") +
        " " +
        (a.getAttribute("href") || "")
      ).toLowerCase();
      a.hidden = Boolean(pattern && !pattern.test(hay));
      if (!a.hidden) visible++;
    }
    emptyEl.hidden = visible > 0;
    if (countEl) {
      if (!visible) {
        countEl.textContent = "No project guides match this category.";
      } else if (cat === "all") {
        countEl.textContent =
          (opts.announceReset ? "Filter reset. " : "") +
          `Showing all ${visible} project ${visible === 1 ? "type" : "types"}`;
      } else {
        countEl.textContent = `Showing ${visible} project ${visible === 1 ? "type" : "types"} for ${labels.get(cat) || cat}`;
      }
    }
    if (opts.syncUrl !== false) {
      try {
        if (cat === "all") sessionStorage.removeItem(filterKey);
        else sessionStorage.setItem(filterKey, cat);
      } catch {}
      try {
        const url = new URL(location.href);
        if (cat === "all") url.searchParams.delete("category");
        else url.searchParams.set("category", cat);
        history.replaceState(
          { galleryFilter: cat },
          "",
          url.pathname + url.search + url.hash,
        );
      } catch {}
    }
  }

  for (const btn of filterBtns) {
    btn.onclick = () => applyFilter(btn.dataset.galleryFilter || "all");
  }
  if (resetFilterBtn) {
    resetFilterBtn.onclick = () =>
      applyFilter("all", { syncUrl: true, announceReset: true });
  }
  window.addEventListener("popstate", () =>
    applyFilter(readInitialCategory(), { syncUrl: false }),
  );
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) applyFilter(readInitialCategory(), { syncUrl: false });
  });
  applyFilter(readInitialCategory(), { syncUrl: false });
  studio(true, attach);
} else if (document.getElementById("studio")) {
  get("studio").hidden = false;
  studio(false, attach);
} else if (form) {
  form.hidden = false;
  const project = form.querySelector<HTMLSelectElement>('[name="kind"]');
  const zip = form.querySelector<HTMLInputElement>('[name="zip"]');
  const fixedModel = form.dataset.model || "";
  const needsPricing = !!project || form.dataset.pricing === "1";
  let presets: Record<string, string> = {};
  try {
    if (form.dataset.preset) presets = JSON.parse(form.dataset.preset);
  } catch {}
  const panel = form.querySelector<HTMLElement>(".result")!;
  const alertEl = form.querySelector<HTMLElement>("[role=alert]")!;
  const headingEl = document.getElementById("resultHeading");
  const toolStatus = document.getElementById("toolStatus");
  const fields = get("fields");
  const kind = () => project?.value || fixedModel || "Quantity";
  const submit = form.querySelector<HTMLButtonElement>(
    'button[type="submit"]',
  )!;
  const resetBtn = document.getElementById(
    "resetTool",
  ) as HTMLButtonElement | null;

  const defaultHeading = headingEl?.textContent?.trim() || "Planning range";
  const scopeHeading = /planning range/i.test(defaultHeading)
    ? defaultHeading.replace(/planning range/i, (m) =>
        m[0] === "P" ? "Scope summary" : "scope summary",
      )
    : defaultHeading;
  const defaultNote = get("note").textContent || "";

  let revision = 0;
  let cachedBook: Book | undefined;
  let pricingLoaded = false;

  function syncHeading(book?: Book) {
    if (!headingEl) return;
    headingEl.textContent = needsPricing
      ? book && fields.childElementCount > 0
        ? defaultHeading
        : scopeHeading
      : defaultHeading;
  }

  function syncSubmitLabel() {
    if (!project) return;
    submit.textContent = !fields.childElementCount
      ? "Review my project"
      : pricingLoaded && !cachedBook
        ? "Calculate scope"
        : "Show my range";
  }

  function clear() {
    revision++;
    get("use").hidden = true;
    delete panel.dataset.state;
    get("answer").textContent =
      get("note").textContent =
      alertEl.textContent =
        "";
    if (toolStatus) toolStatus.textContent = "";
    zip?.removeAttribute("aria-invalid");
  }

  function readInputs() {
    const v = Object.fromEntries(new FormData(form!)) as Inputs;
    delete v.kind;
    return v;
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
    syncSubmitLabel();
  }

  async function fetchPricing() {
    try {
      const res = await fetch("/api/pricing", {
        signal: AbortSignal.timeout(7000),
      });
      if (!res.ok) return undefined;
      const data = await res.json();
      return data && data.rates ? (data as Book) : undefined;
    } catch {
      return undefined;
    }
  }

  function renderCalculation(book?: Book) {
    try {
      const v = readInputs();
      const result = calculate(kind(), v, book);
      syncHeading(book);
      alertEl.textContent = "";
      get("answer").textContent = result.result;
      get("note").textContent = result.note;
      attach(kind(), v, book?.version);
      get("use").hidden = false;
      return true;
    } catch (err) {
      get("use").hidden = true;
      get("answer").textContent = "";
      get("note").textContent = "";
      alertEl.textContent = (err as Error).message;
      return false;
    }
  }

  let defaultProject = "Interior";
  if (project) {
    const s = new URLSearchParams(location.search).get("service") || "";
    defaultProject = /^hoa|multifamily/.test(s)
      ? "HOA"
      : /office|retail|warehouse|commercial/.test(s)
        ? "Commercial"
        : s.includes("cabinet")
          ? "Cabinets"
          : /exterior|stucco|stain/.test(s)
            ? "Exterior"
            : "Interior";
    project.value = defaultProject;
    project.onchange = () => {
      clear();
      update();
      syncHeading(cachedBook);
      if (pricingLoaded || !fields.childElementCount) {
        renderCalculation(cachedBook);
      } else {
        get("note").textContent =
          'Select "' + submit.textContent + '" to calculate this project.';
      }
    };
  }
  if (!zip) update();

  const instantTool = !!fixedModel && !needsPricing && !zip;
  if (instantTool) renderCalculation();

  if (needsPricing) {
    const initReq = revision;
    void fetchPricing().then((book) => {
      cachedBook = book;
      pricingLoaded = true;
      if (initReq !== revision) return;
      syncSubmitLabel();
      renderCalculation(book);
    });
  }

  async function runZipCheck(interactive: boolean) {
    if (!zip) return;
    clear();
    const request = revision;
    const code = zip.value.trim();
    zip.value = code;
    if (!/^\d{5}$/.test(code)) {
      zip.setAttribute("aria-invalid", "true");
      alertEl.textContent = "Enter a five-digit ZIP code (for example, 92081).";
      if (interactive) zip.focus();
      return;
    }
    get("note").textContent = "Checking…";
    submit.disabled = true;
    let focusPanel = interactive;
    try {
      const resp = await fetch(
        "/api/coverage?zip=" + encodeURIComponent(code),
        {
          signal: AbortSignal.timeout(7000),
        },
      );
      let data: {
        status?: string;
        city?: string;
        message?: string;
        error?: string;
      } | null = null;
      try {
        data = await resp.json();
      } catch {}
      if (request !== revision) return;
      if (resp.status === 400) {
        zip.setAttribute("aria-invalid", "true");
        get("note").textContent = "";
        alertEl.textContent =
          data?.error || "Enter a five-digit ZIP code (for example, 92081).";
        focusPanel = false;
        if (interactive) zip.focus();
        return;
      }
      if (resp.status === 429) {
        get("note").textContent = "";
        alertEl.textContent =
          data?.error ||
          "Too many checks. Wait one minute and try again, or call (760) 421-3216.";
        return;
      }
      if (!resp.ok || !data?.status) {
        throw Error(
          "Coverage check is unavailable right now. Retry in a moment or call (760) 421-3216 to confirm your address.",
        );
      }
      const headline =
        data.status === "covered"
          ? `${data.city} — covered`
          : data.status === "candidate"
            ? `${data.city} — on our area list`
            : data.status === "shared"
              ? "Shared ZIP — street check needed"
              : data.status === "review"
                ? "Address review needed"
                : data.status === "outside"
                  ? "Outside North County"
                  : data.city || "Address check";
      panel.dataset.state = data.status;
      get("answer").textContent = headline;
      get("note").textContent = data.message || "";
      attach("", {}, undefined, code, data.city || "");
      get("use").hidden = false;
      if (interactive) track("coverage_checked");
    } catch (err) {
      if (request !== revision) return;
      get("note").textContent = "";
      const msg = (err as Error).message;
      alertEl.textContent = msg.includes("(760)")
        ? msg
        : "Coverage check is unavailable right now. Retry in a moment or call (760) 421-3216 to confirm your address.";
    } finally {
      submit.disabled = false;
      if (focusPanel && request === revision) panel.focus();
    }
  }

  if (zip) {
    const qZip = new URLSearchParams(location.search).get("zip")?.trim();
    if (qZip) {
      zip.value = qZip;
      void runZipCheck(false);
    }
  }

  let inputTimer: ReturnType<typeof setTimeout> | undefined;
  form.oninput = (e) => {
    if (e.target === project) return;
    if (toolStatus) toolStatus.textContent = "";
    if (instantTool) {
      clearTimeout(inputTimer);
      inputTimer = setTimeout(() => renderCalculation(), 200);
      return;
    }
    clear();
    syncHeading(cachedBook);
    get("note").textContent = zip
      ? "Enter a 5-digit ZIP and select Check area."
      : 'Select "' + submit.textContent + '" to update your result.';
  };
  form.onchange = (e) => {
    if (e.target === project) return;
    if (instantTool) {
      clearTimeout(inputTimer);
      renderCalculation();
    }
  };
  if (resetBtn) {
    resetBtn.onclick = () => {
      clearTimeout(inputTimer);
      if (zip) {
        zip.value = "";
        clear();
        get("note").textContent = defaultNote;
      } else {
        if (project) project.value = defaultProject;
        update();
        clear();
        syncHeading(cachedBook);
        if (instantTool) {
          renderCalculation();
        } else if (
          needsPricing &&
          (pricingLoaded || !fields.childElementCount)
        ) {
          renderCalculation(cachedBook);
        } else {
          get("note").textContent = defaultNote;
        }
      }
      if (toolStatus) toolStatus.textContent = "Inputs reset to defaults.";
    };
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    clearTimeout(inputTimer);
    if (zip) {
      await runZipCheck(true);
      return;
    }
    clear();
    const request = revision;
    get("note").textContent = "Checking…";
    submit.disabled = true;
    try {
      let book: Book | undefined;
      if (needsPricing && fields.childElementCount) {
        book = await fetchPricing();
        cachedBook = book;
        pricingLoaded = true;
        syncSubmitLabel();
      }
      if (request !== revision) return;
      if (renderCalculation(book)) {
        track("estimator_completed");
      }
    } finally {
      submit.disabled = false;
      if (request === revision) panel.focus();
    }
  };
}
