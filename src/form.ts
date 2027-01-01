import { calculate, type Inputs } from "./math.js";
import { track } from "./events.js";
import type { SubmitErrorCode } from "./metrics-adapter.js";

const form = document.querySelector<HTMLFormElement>("#inquiry");

if (form) {
  const quick = form.dataset.quick === "yes";
  const isOnline = form.dataset.mode === "online";
  const cache = "wp-selection";
  const params = new URLSearchParams(location.search);

  const validServices = new Set([
    "residential-painting",
    "interior-painting",
    "exterior-painting",
    "cabinet-refinishing",
    "commercial-painting",
    "commercial-hoa-painting",
    "office-painting",
    "retail-painting",
    "warehouse-painting",
    "hoa-painting",
    "condominium-painting",
    "multifamily-painting",
    "drywall-repair",
    "popcorn-ceiling-removal",
    "stucco-painting",
    "wood-staining",
    "deck-fence-staining",
    "trim-door-painting",
  ]);

  const propertyLabels: Record<string, string> = {
    office: "Commercial property",
    community: "HOA / multifamily community",
    condo: "Condominium",
  };

  const areaSpecials: Record<string, string> = {
    "cardiff-by-the-sea": "Cardiff-by-the-Sea",
    "rancho-penasquitos": "Rancho Peñasquitos",
    "rancho-santa-fe": "Rancho Santa Fe",
    "rancho-bernardo": "Rancho Bernardo",
    "lake-san-marcos": "Lake San Marcos",
    "san-marcos": "San Marcos",
    "solana-beach": "Solana Beach",
    "del-mar": "Del Mar",
    "carmel-valley": "Carmel Valley",
    "valley-center": "Valley Center",
  };

  const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
    document.getElementById(id) as T | null;

  const field = (name: string) =>
    form.querySelector<HTMLInputElement | HTMLTextAreaElement>(
      `[name="${name}"]`,
    );

  const value = (name: string) => {
    const el = field(name);
    return el ? el.value.trim() : "";
  };

  const choices = () =>
    [
      ...form.querySelectorAll<HTMLInputElement>('input[name="work"]:checked'),
    ].map((i) => i.value);

  const activeContactMethod = (): "phone" | "email" => {
    if (quick) return "phone";
    const checked = form.querySelector<HTMLInputElement>(
      'input[name="contactMethod"]:checked',
    );
    return checked?.value === "email" ? "email" : "phone";
  };

  const newUuid = () =>
    typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
          (
            Number(c) ^
            (crypto.getRandomValues(new Uint8Array(1))[0] &
              (15 >> (Number(c) / 4)))
          ).toString(16),
        );

  const formatArea = (slug: string) =>
    areaSpecials[slug] ||
    slug.replaceAll("-", " ").replace(/\b\w/g, (c) => c.toUpperCase());

  const formatServiceName = (slug: string) =>
    slug
      .replaceAll("-", " ")
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .replace(/\bHoa\b/g, "HOA");

  let source = location.pathname;
  try {
    const prev = document.referrer ? new URL(document.referrer) : null;
    if (
      prev &&
      prev.origin === location.origin &&
      !quick &&
      prev.pathname !== location.pathname &&
      /^\/(?:[a-z0-9-]+\/)*$/.test(prev.pathname)
    ) {
      source = prev.pathname;
    }
  } catch {}

  const rawService = (params.get("service") || "").trim();
  let serviceSlug = validServices.has(rawService) ? rawService : "";
  let property: "home" | "condo" | "office" | "community" | "unsure" = "unsure";
  let plan: { kind: string; inputs: Inputs; version?: string } | undefined;
  let planSummary = "";

  const submitBtn = byId<HTMLButtonElement>("submit")!;
  const submitLabel = submitBtn.querySelector<HTMLElement>(".cta-label");
  const defaultBtnText = quick
    ? "Request a callback"
    : "Request my free estimate";
  const problemBox = byId("problem")!;
  const noticeBox = byId("notice")!;
  const contextBar = byId("context-bar");
  const contextText = byId("context");
  const clearContextBtn = byId<HTMLButtonElement>("clear-context");
  const coverageBox = byId("coverage");
  const notesCount = byId("notes-count");

  const contactMemory: Record<"phone" | "email", string> = {
    phone: field("phone")?.value || "",
    email: field("email")?.value || "",
  };

  const dirty = new Set<string>();
  let sending = false;
  let accepted = false;
  let needsFreshKeyOnEdit = false;
  let key = newUuid();
  let joinRefForKey: Promise<string | undefined> | undefined;
  let coverageSeq = 0;
  let coverageTimer: ReturnType<typeof setTimeout> | undefined;

  const UUID_RE =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  function rotateKey() {
    key = newUuid();
    joinRefForKey = undefined;
  }

  function resolveJoinRef(): Promise<string | undefined> {
    if (joinRefForKey) return joinRefForKey;
    const adapter = window.westPacificMetrics as
      | {
          consent?: boolean;
          getJoinRef?: () => Promise<string | null>;
        }
      | undefined;
    if (!adapter?.consent || typeof adapter.getJoinRef !== "function") {
      joinRefForKey = Promise.resolve(undefined);
      return joinRefForKey;
    }
    joinRefForKey = new Promise<string | undefined>((resolve) => {
      const timer = setTimeout(() => resolve(undefined), 1500);
      Promise.resolve()
        .then(() => adapter.getJoinRef!())
        .then(
          (ref) => {
            clearTimeout(timer);
            resolve(
              typeof ref === "string" && UUID_RE.test(ref) ? ref : undefined,
            );
          },
          () => {
            clearTimeout(timer);
            resolve(undefined);
          },
        );
    });
    return joinRefForKey;
  }

  function reportSubmitFailure(code: SubmitErrorCode) {
    const adapter = window.westPacificMetrics as
      | {
          trackFormFailure?: (
            formType: "estimate" | "callback",
            errorCode: SubmitErrorCode,
            step?: number,
          ) => void;
        }
      | undefined;
    adapter?.trackFormFailure?.(quick ? "callback" : "estimate", code, 1);
  }

  function renderContext() {
    if (quick || !contextBar || !contextText) return;
    const parts: string[] = [];
    if (propertyLabels[property]) parts.push(propertyLabels[property]);
    if (planSummary) parts.push(planSummary);
    else if (serviceSlug && !propertyLabels[property]) {
      // Only show service context chip if it adds context beyond a prechecked box
      const mapped = mapServiceCheckbox(serviceSlug);
      if (!mapped) parts.push(formatServiceName(serviceSlug));
    } else if (serviceSlug && propertyLabels[property]) {
      parts.push(formatServiceName(serviceSlug));
    }
    if (!parts.length) {
      contextText.textContent = "";
      contextBar.hidden = true;
      return;
    }
    contextText.textContent = parts.join(" · ");
    contextBar.hidden = false;
  }

  function mapServiceCheckbox(slug: string): string {
    if (!slug) return "";
    if (
      /^(commercial|office|retail|warehouse|hoa|condominium|multifamily|residential)/.test(
        slug,
      )
    )
      return "";
    if (slug.includes("cabinet")) return "Cabinets";
    if (slug.includes("interior")) return "Interior";
    if (slug.includes("exterior") || slug.includes("stucco")) return "Exterior";
    if (slug.includes("staining")) return "Staining";
    if (slug.includes("drywall") || slug.includes("popcorn")) return "Repairs";
    return "";
  }

  function normalizeServiceLabel(label: string): string {
    if (label === "Other or unsure") return "Other / not sure";
    return label;
  }

  function showProblem(text = "", includeAlternatives = false) {
    problemBox.replaceChildren();
    if (!text) return;
    problemBox.append(text);
    if (includeAlternatives) {
      const links = document.createElement("span");
      links.className = "problem-links";
      const tel = document.createElement("a");
      tel.href = "tel:+17604213216";
      tel.textContent = "Call (760) 421-3216";
      const sep = document.createTextNode(" · ");
      const mail = document.createElement("a");
      mail.href = "mailto:info@wppaint.com";
      mail.textContent = "Email info@wppaint.com";
      links.append(" ", tel, sep, mail);
      problemBox.append(links);
    }
    problemBox.focus();
  }

  function errorTarget(name: string): {
    holder: HTMLElement | null;
    controls: HTMLElement[];
  } {
    if (name === "work") {
      const fs = form!.querySelector<HTMLElement>("fieldset.service-group");
      const first = form!.querySelector<HTMLElement>('input[name="work"]');
      return {
        holder: fs,
        controls: [fs, first].filter(Boolean) as HTMLElement[],
      };
    }
    const el = field(name);
    if (!el) return { holder: null, controls: [] };
    const holder =
      el.closest<HTMLElement>(".field-group, .consent-block") ||
      el.closest<HTMLElement>("label");
    return { holder, controls: [el] };
  }

  function clearFieldError(name: string) {
    const id = `${name}-error`;
    const existing = document.getElementById(id);
    if (existing) existing.remove();
    const { controls } = errorTarget(name);
    for (const c of controls) {
      c.removeAttribute("aria-invalid");
      if (c.getAttribute("aria-describedby") === id) {
        c.removeAttribute("aria-describedby");
      }
    }
  }

  function setFieldError(name: string, text: string) {
    clearFieldError(name);
    const { holder, controls } = errorTarget(name);
    if (!holder || !controls.length) return;
    const id = `${name}-error`;
    const p = document.createElement("p");
    p.className = "invalid";
    p.role = "alert";
    p.id = id;
    p.textContent = text;
    holder.append(p);
    for (const c of controls) {
      c.setAttribute("aria-invalid", "true");
      c.setAttribute("aria-describedby", id);
    }
  }

  function checkField(name: string): string {
    if (name === "work") {
      if (quick) return "";
      return choices().length
        ? ""
        : "Choose a service or select Other / not sure.";
    }
    if (name === "name") {
      return value("name") ? "" : "Enter your name.";
    }
    if (name === "phone") {
      if (!quick && activeContactMethod() !== "phone") return "";
      const raw = value("phone");
      if (!raw) return "Enter your phone number.";
      const digits = raw.replace(/\D/g, "");
      if (!/^1?\d{10}$/.test(digits) || !/^[+\d() .-]+$/.test(raw)) {
        return "Enter a 10-digit US phone number.";
      }
      return "";
    }
    if (name === "email") {
      if (quick || activeContactMethod() !== "email") return "";
      const raw = value("email");
      if (!raw) return "Enter your email address.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
        return "Enter a valid email address.";
      }
      return "";
    }
    if (name === "location") {
      return value("location").length > 120
        ? "Keep city or ZIP under 120 characters."
        : "";
    }
    if (name === "notes") {
      return value("notes").length > 2000
        ? "Keep notes under 2,000 characters."
        : "";
    }
    if (name === "consent") {
      const box = field("consent") as HTMLInputElement | null;
      return box?.checked
        ? ""
        : "Confirm that we may contact you about this request.";
    }
    return "";
  }

  function categoryForField(name: string) {
    return name === "work" ? "services" : name;
  }

  function validateFieldOnBlur(name: string) {
    const hasError = !!document.getElementById(`${name}-error`);
    if (!dirty.has(name) && !hasError) return;
    const err = checkField(name);
    if (err) setFieldError(name, err);
    else clearFieldError(name);
  }

  function validateAll(): boolean {
    showProblem();
    const order = quick
      ? ["name", "phone", "notes", "consent"]
      : ["work", "name", activeContactMethod(), "location", "notes", "consent"];

    let firstBadName = "";
    for (const name of order) {
      const err = checkField(name);
      if (err) {
        setFieldError(name, err);
        if (!firstBadName) firstBadName = name;
      } else {
        clearFieldError(name);
      }
    }

    if (!firstBadName) return true;
    track("estimate_validation_error", categoryForField(firstBadName));
    const focusEl =
      firstBadName === "work"
        ? form!.querySelector<HTMLElement>('input[name="work"]')
        : field(firstBadName);
    if (focusEl) {
      focusEl.focus({ preventScroll: true });
      focusEl.scrollIntoView({ block: "center" });
    }
    return false;
  }

  function syncContact(restore = true) {
    if (quick) return;
    const method = activeContactMethod();
    const hiddenMethod = method === "phone" ? "email" : "phone";
    const visibleLabel = form!.querySelector<HTMLElement>(
      `label[data-contact="${method}"]`,
    );
    const hiddenLabel = form!.querySelector<HTMLElement>(
      `label[data-contact="${hiddenMethod}"]`,
    );
    const visibleInput = field(method) as HTMLInputElement | null;
    const hiddenInput = field(hiddenMethod) as HTMLInputElement | null;

    if (hiddenInput) {
      if (hiddenInput.value) contactMemory[hiddenMethod] = hiddenInput.value;
      hiddenInput.required = false;
      clearFieldError(hiddenMethod);
    }
    if (hiddenLabel) hiddenLabel.hidden = true;
    if (visibleLabel) visibleLabel.hidden = false;
    if (visibleInput) {
      visibleInput.required = true;
      if (restore && !visibleInput.value && contactMemory[method]) {
        visibleInput.value = contactMemory[method];
      }
    }
  }

  function updateNotesCounter() {
    if (!notesCount) return;
    const len = (field("notes")?.value || "").length;
    if (len >= 1700) {
      notesCount.textContent = `${len.toLocaleString("en-US")} / 2,000 characters`;
      notesCount.hidden = false;
    } else {
      notesCount.textContent = "";
      notesCount.hidden = true;
    }
  }

  function extractZip(text: string): string {
    const trimmed = text.trim();
    const match = trimmed.match(/(?:^|[\s,])(\d{5})$/);
    return match ? match[1] : "";
  }

  async function lookupCoverage(zip: string) {
    if (!coverageBox) return;
    const seq = ++coverageSeq;
    coverageBox.textContent = "Checking ZIP…";
    try {
      const resp = await fetch("/api/coverage?zip=" + encodeURIComponent(zip), {
        signal: AbortSignal.timeout(7000),
      });
      if (seq !== coverageSeq) return;
      if (!resp.ok) {
        coverageBox.textContent = "We’ll confirm coverage when we follow up.";
        return;
      }
      const data = await resp.json();
      if (seq !== coverageSeq) return;
      coverageBox.textContent =
        data.message || "We’ll confirm coverage when we follow up.";
    } catch {
      if (seq === coverageSeq) {
        coverageBox.textContent = "We’ll confirm coverage when we follow up.";
      }
    }
  }

  function scheduleCoverageCheck(immediate = false) {
    if (quick || !coverageBox) return;
    clearTimeout(coverageTimer);
    coverageSeq++;
    const zip = extractZip(value("location"));
    if (!zip) {
      coverageBox.textContent = "";
      return;
    }
    if (immediate) {
      void lookupCoverage(zip);
    } else {
      coverageTimer = setTimeout(() => void lookupCoverage(zip), 250);
    }
  }

  function initContext() {
    if (quick) return;

    const urlType = (params.get("type") || "").trim();
    const hasExplicitUrl =
      params.has("type") || params.has("service") || params.has("area");
    const fromPlanner = params.get("from") === "planner";

    if (
      urlType === "home" ||
      urlType === "condo" ||
      urlType === "office" ||
      urlType === "community"
    ) {
      property = urlType;
    }

    // Prefill editable service checkbox only if user hasn't already chosen on Back nav
    if (serviceSlug && !choices().length) {
      const mapped = mapServiceCheckbox(serviceSlug);
      if (mapped) {
        const cb = form!.querySelector<HTMLInputElement>(
          `input[name="work"][value="${mapped}"]`,
        );
        if (cb) cb.checked = true;
      }
    }

    // Prefill editable location from ?area= only if user hasn't already entered one
    const areaSlug = (params.get("area") || "").trim().toLowerCase();
    const locInput = field("location");
    if (areaSlug && locInput && !locInput.value.trim()) {
      locInput.value = formatArea(areaSlug);
    }

    // Load planner / visualizer / ZIP checker handoff safely
    if (fromPlanner && !hasExplicitUrl) {
      let saved: {
        property?: string;
        services?: unknown;
        until?: number;
        plan?: { kind?: unknown; inputs?: unknown; version?: unknown };
        city?: string;
        zip?: string;
      } | null = null;
      try {
        const raw = sessionStorage.getItem(cache);
        if (raw) saved = JSON.parse(raw);
      } catch {
        saved = null;
        try {
          sessionStorage.removeItem(cache);
        } catch {}
      }

      if (
        saved &&
        typeof saved.until === "number" &&
        saved.until >= Date.now()
      ) {
        if (
          saved.property === "home" ||
          saved.property === "condo" ||
          saved.property === "office" ||
          saved.property === "community"
        ) {
          property = saved.property;
        }

        if (
          saved.plan &&
          typeof saved.plan.kind === "string" &&
          saved.plan.inputs &&
          typeof saved.plan.inputs === "object" &&
          !Array.isArray(saved.plan.inputs)
        ) {
          try {
            const inputs = saved.plan.inputs as Inputs;
            const calc = calculate(saved.plan.kind, inputs);
            plan = {
              kind: saved.plan.kind,
              inputs,
              ...(typeof saved.plan.version === "string" && saved.plan.version
                ? { version: saved.plan.version }
                : {}),
            };
            planSummary = calc.summary;
          } catch {
            plan = undefined;
            planSummary = "";
          }
        }

        // Preselect services from planner ONLY when not Commercial/HOA (never guess Interior/Exterior)
        const isCommOrHoa = property === "office" || property === "community";
        if (
          !isCommOrHoa &&
          Array.isArray(saved.services) &&
          !choices().length
        ) {
          for (const rawItem of saved.services) {
            if (typeof rawItem !== "string") continue;
            const normalized = normalizeServiceLabel(rawItem);
            const cb = form!.querySelector<HTMLInputElement>(
              `input[name="work"][value="${normalized}"]`,
            );
            if (cb) cb.checked = true;
          }
        }

        // Prefill location from ZIP checker handoff
        if (
          locInput &&
          !locInput.value.trim() &&
          typeof saved.zip === "string" &&
          /^\d{5}$/.test(saved.zip)
        ) {
          const cityPart =
            typeof saved.city === "string" ? saved.city.trim() : "";
          locInput.value = [cityPart, saved.zip].filter(Boolean).join(" ");
          scheduleCoverageCheck(true);
        }
      } else if (saved) {
        try {
          sessionStorage.removeItem(cache);
        } catch {}
      }
    }

    renderContext();
  }

  function buildPayload() {
    const method = activeContactMethod();
    const base: Record<string, unknown> = {
      idempotencyKey: key,
      kind: quick ? "callback" : "estimate",
      name: value("name"),
      contactMethod: method,
      notes: value("notes"),
      source,
      website: value("website"),
      consent: (field("consent") as HTMLInputElement).checked,
    };

    // Exclude inactive contact method completely from submission
    if (method === "phone") {
      base.phone = value("phone");
    } else {
      base.email = value("email");
    }

    if (!quick) {
      base.services = choices();
      base.property = property;
      const loc = value("location");
      if (loc) base.location = loc;
      if (serviceSlug) base.service = serviceSlug;
      if (plan) base.plan = plan;
    }

    return base;
  }

  function wipeSensitiveState() {
    contactMemory.phone = "";
    contactMemory.email = "";
    plan = undefined;
    planSummary = "";
    property = "unsure";
    serviceSlug = "";
    for (const name of ["name", "phone", "email", "location", "notes"]) {
      const el = field(name);
      if (el) el.value = "";
    }
    form!.reset();
    if (contextBar) contextBar.hidden = true;
    try {
      sessionStorage.removeItem(cache);
    } catch {}
  }

  function showConfirmation(leadId: string) {
    wipeSensitiveState();
    const done = document.createElement("section");
    done.className = "form-confirmed";
    done.setAttribute("aria-labelledby", "confirmed-heading");

    const heading = document.createElement("h2");
    heading.id = "confirmed-heading";
    heading.tabIndex = -1;
    heading.textContent = "Thanks, we received your request.";

    const copy = document.createElement("p");
    copy.textContent = isOnline
      ? quick
        ? "We received your callback request and will follow up by phone to talk through your project."
        : "We received your estimate request and will follow up using the contact method you selected to discuss your project and any walkthrough details."
      : "Local preview only — saved to local test storage. No messages were sent and no visit is booked.";

    const ref = document.createElement("p");
    ref.className = "confirmed-ref";
    const code = document.createElement("code");
    code.textContent = leadId;
    ref.append("Reference ID: ", code);

    const alt = document.createElement("p");
    alt.className = "confirmed-alt";
    const tel = document.createElement("a");
    tel.href = "tel:+17604213216";
    tel.textContent = "(760) 421-3216";
    alt.append("Need to add something right away? Call ", tel, ".");

    done.append(heading, copy, ref, alt);
    form!.replaceWith(done);
    heading.focus();
    done.scrollIntoView({ block: "nearest" });
  }

  clearContextBtn?.addEventListener("click", () => {
    property = "unsure";
    plan = undefined;
    planSummary = "";
    serviceSlug = "";
    try {
      sessionStorage.removeItem(cache);
    } catch {}
    renderContext();
    noticeBox.textContent = "Included project context removed.";
    const firstInput =
      form.querySelector<HTMLElement>('input[name="work"]') || field("name");
    firstInput?.focus();
  });

  form.addEventListener("input", (e) => {
    const target = e.target as HTMLInputElement | HTMLTextAreaElement | null;
    if (!target?.name) return;
    if (needsFreshKeyOnEdit) {
      rotateKey();
      needsFreshKeyOnEdit = false;
    }
    dirty.add(target.name);
    if (target.name === "phone") contactMemory.phone = target.value;
    if (target.name === "email") contactMemory.email = target.value;
    if (target.name === "notes") updateNotesCounter();
    if (target.name === "location") scheduleCoverageCheck(false);
    if (
      document.getElementById(`${target.name}-error`) &&
      !checkField(target.name)
    ) {
      clearFieldError(target.name);
    }
  });

  form.addEventListener("change", (e) => {
    const target = e.target as HTMLInputElement | null;
    if (!target?.name) return;
    if (needsFreshKeyOnEdit) {
      rotateKey();
      needsFreshKeyOnEdit = false;
    }
    if (target.name === "contactMethod") {
      syncContact(true);
      return;
    }
    dirty.add(target.name);
    if (target.name === "work" && choices().length) {
      clearFieldError("work");
    }
    if (target.name === "consent" && target.checked) {
      clearFieldError("consent");
    }
  });

  form.addEventListener(
    "blur",
    (e) => {
      const target = e.target as HTMLInputElement | HTMLTextAreaElement | null;
      if (!target?.name) return;
      if (
        ["name", "phone", "email", "location", "notes"].includes(target.name)
      ) {
        validateFieldOnBlur(target.name);
      }
    },
    true,
  );

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending || accepted) return;
    if (!validateAll()) return;

    const data = buildPayload();
    if (data.website) return;

    sending = true;
    submitBtn.disabled = true;
    form.setAttribute("aria-busy", "true");
    if (submitLabel) submitLabel.textContent = "Sending…";
    noticeBox.textContent = "Sending…";
    showProblem();

    let confirmed = false;
    try {
      const measurementJoinRef = await resolveJoinRef();
      const body = measurementJoinRef ? { ...data, measurementJoinRef } : data;
      const res = await fetch("/api/estimates", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-WP-Form": "1" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20000),
      });
      const result = await res.json().catch(() => ({}));

      if (res.ok && typeof result?.leadId === "string" && result.leadId) {
        confirmed = true;
        if (!accepted) {
          accepted = true;
          track(quick ? "callback_accepted" : "estimate_accepted");
        }
        rotateKey();
        showConfirmation(result.leadId);
        return;
      }

      if (res.status === 429) {
        reportSubmitFailure("rate_limited");
        const retryAfter = Number(res.headers.get("Retry-After"));
        const waitText =
          Number.isFinite(retryAfter) && retryAfter > 0
            ? `Wait ${Math.ceil(retryAfter)} seconds and try again, or call (760) 421-3216.`
            : "Wait a moment and try again, or call (760) 421-3216.";
        showProblem("Too many attempts. " + waitText, true);
        return;
      }

      if (res.status === 409) {
        reportSubmitFailure("idempotency_conflict");
        needsFreshKeyOnEdit = true;
        showProblem(
          result?.error ||
            "A different request with this reference was already saved. Edit your request to submit a new one, or call (760) 421-3216.",
          true,
        );
        return;
      }

      if (res.status === 400 && typeof result?.error === "string") {
        reportSubmitFailure(
          /attachment expired/i.test(result.error)
            ? "photo_expired"
            : "validation_rejected",
        );
        showProblem(result.error, false);
        return;
      }

      reportSubmitFailure(
        res.status === 503 ? "service_unavailable" : "unknown_submit_error",
      );
      showProblem(
        "We couldn't confirm your request. Try again or call (760) 421-3216.",
        true,
      );
    } catch {
      reportSubmitFailure("network_timeout");
      showProblem(
        "We couldn't confirm your request. Try again or call (760) 421-3216.",
        true,
      );
    } finally {
      sending = false;
      if (!confirmed) {
        form.removeAttribute("aria-busy");
        submitBtn.disabled = false;
        if (submitLabel) submitLabel.textContent = defaultBtnText;
        noticeBox.textContent = "";
      }
    }
  });

  window.addEventListener("pageshow", () => {
    // Resync contact toggle without clobbering user edits restored via BFcache
    syncContact(false);
    updateNotesCounter();
  });

  initContext();
  syncContact(false);
  updateNotesCounter();
  form.dataset.ready = "1";
}
