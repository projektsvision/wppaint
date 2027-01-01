import { calculate, type Inputs } from "./math.js";
import { track } from "./events.js";
const form = document.querySelector<HTMLFormElement>("#inquiry")!;
let plan: { kind: string; inputs: Inputs; version?: string } | undefined;
let summary = "";
const quick = !!form.dataset.quick;
const emailOnly = form.dataset.mode === "email";
const steps = [...form.querySelectorAll("section")];
const get = (id: string) => document.getElementById(id)!;
const control = (name: string) =>
  form.elements.namedItem(name) as HTMLInputElement;
const field = (name: string) =>
  form.querySelector<HTMLInputElement>('[name="' + name + '"]')!;
const value = (name: string) =>
  String(new FormData(form).get(name) || "").trim();
const choices = () => new FormData(form).getAll("work").map(String);
const next = get("next") as HTMLButtonElement;
const back = get("back") as HTMLButtonElement;
const params = new URLSearchParams(location.search);
const previous = document.referrer ? new URL(document.referrer) : null;
const source =
  previous?.origin === location.origin &&
  !quick &&
  previous.pathname !== location.pathname
    ? previous.pathname
    : location.pathname;
const service = params.get("service") || "";
const cache = "wp-selection";
const uploads = new Map<HTMLElement, string>();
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
let step = 0,
  sending = false,
  key = newUuid();
const hints: Record<string, string> = {
  home: "Which rooms or exterior surfaces need work?",
  condo: "Which surfaces belong to your unit?",
  office: "Which areas must stay open during painting?",
  community: "How many buildings and shared spaces are involved?",
};
function message(text = "") {
  const box = get("problem");
  box.textContent = text;
  if (text) box.focus();
}
function warn(name: string, text: string) {
  track("estimate_validation_error", step + 1);
  const input = field(name);
  const box = document.createElement("p");
  box.className = "invalid";
  box.role = "alert";
  box.id = name + "-warning";
  box.textContent = text;
  const fieldset = input.closest("fieldset");
  const holder = fieldset || input.closest("label")!;
  holder.before(box);
  if (fieldset) {
    fieldset.setAttribute("aria-invalid", "true");
    fieldset.setAttribute("aria-describedby", box.id);
  }
  input.setAttribute("aria-invalid", "true");
  input.setAttribute("aria-describedby", box.id);
  input.focus({ preventScroll: true });
  box.scrollIntoView({ block: "center" });
  return false;
}
function clearErrors() {
  form.querySelectorAll(".invalid").forEach((p) => p.remove());
  form.querySelectorAll("[aria-invalid]").forEach((el) => {
    el.removeAttribute("aria-invalid");
    el.removeAttribute("aria-describedby");
  });
  message();
}
function validate() {
  clearErrors();
  if (!quick && step === 0 && !value("type"))
    return warn("type", "Choose a property type.");
  if (step === 0 && !choices().length)
    return warn("work", "Choose a surface or “Other or unsure”.");
  if (!quick && step === 1) {
    if (!value("scope"))
      return warn(
        "scope",
        "Describe the work, even if the size is approximate.",
      );
    if ([...uploads.values()].some((v) => !v)) {
      message("Wait for photos to finish or remove failed uploads.");
      return false;
    }
  }
  if (step === 2) {
    if (!value("city")) return warn("city", "Enter the city.");
    if (!/^\d{5}$/.test(value("zip")))
      return warn("zip", "Enter a five-digit ZIP code.");
  }
  if (quick || step === 3) {
    if (value("request") === "visit" && !value("street"))
      return warn("street", "Enter a street address or choose a callback.");
    if (!value("name")) return warn("name", "Enter your name.");
    const phone = value("phone");
    if (
      (phone || value("preference") === "phone") &&
      (!/^1?\d{10}$/.test(phone.replace(/\D/g, "")) ||
        !/^[\d ()+.-]+$/.test(phone))
    )
      return warn("phone", "Enter a ten-digit US phone number.");
    if (
      (value("email") || value("preference") === "email") &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value("email"))
    )
      return warn("email", "Enter a valid email address.");
    if (!field("consent").checked)
      return warn(
        "consent",
        "Confirm that we can contact you about this request.",
      );
  }
  return true;
}
function payload() {
  return {
    plan,
    idempotencyKey: key,
    name: value("name"),
    phone: value("phone"),
    email: value("email"),
    property: value("type") || "unsure",
    preference: value("preference"),
    services: choices(),
    scope: value("scope"),
    notes: value("notes"),
    city: value("city"),
    zip: value("zip"),
    street: value("street"),
    timeline: value("timeline"),
    preferredTime: value("preferredTime"),
    request: value("request") || "callback",
    photos: [...uploads.values()],
    source,
    website: value("website"),
    service,
    consent: field("consent").checked,
    quick,
  };
}
function update() {
  const phone = value("preference") === "phone";
  for (const name of ["phone", "email"]) {
    const required = (name === "phone") === phone;
    field(name).required = required;
    field(name).closest("label")!.firstChild!.textContent =
      (name === "phone" ? "Phone number" : "Email address") +
      (required ? " (required)" : " (optional)");
  }
  if (quick) return;
  const hint = hints[value("type")] || "";
  get("advice").textContent = hint;
  get("scopePrompt").textContent =
    (hint || "Rooms, size and surface condition") + " (required)";
  const visit = value("request") === "visit";
  field("street").closest("label")!.hidden = !visit;
  if (!visit) field("street").value = "";
}
function show(focus = true) {
  clearErrors();
  steps.forEach((s, i) => (s.hidden = i !== step));
  back.hidden = !step;
  next.textContent =
    emailOnly && (quick || step === 4)
      ? "Open email app"
      : quick
        ? "Request a callback"
        : step === 4
          ? "Send request"
          : "Continue";
  if (quick) return;
  get("current").textContent = "Step " + (step + 1) + " of 5";
  form.querySelector("progress")!.value = step + 1;
  if (step === 4) {
    const data = payload();
    const lines = [
      [
        "Property",
        field("type").closest("fieldset")!.querySelector("input:checked")!
          .parentNode!.textContent,
      ],
      ["Work", data.services.join(", ")],
      ["Scope", data.scope],
      ["Timing", data.timeline],
      ["Notes", data.notes],
      ["Photos", String(data.photos.length)],
      [
        "Location",
        [data.street, data.city, data.zip].filter(Boolean).join(", "),
      ],
      [
        "Request",
        data.request === "coverage"
          ? "Check coverage"
          : data.request === "visit"
            ? "Visit request"
            : "Callback",
      ],
      ["Preferred time", data.preferredTime],
      ["Contact", data.name + " · " + data.preference],
      ["Phone", data.phone],
      ["Email", data.email],
    ];
    get("review").replaceChildren();
    if (plan) lines.splice(3, 0, ["Planner", summary]);
    for (const [label, text] of lines)
      if (text) {
        const p = document.createElement("p");
        const strong = document.createElement("strong");
        strong.textContent = label + " · ";
        p.append(strong, text);
        get("review").append(p);
      }
  }
  if (focus) {
    steps[step].tabIndex = -1;
    steps[step].focus({ preventScroll: true });
    form.scrollIntoView();
  }
}
function upload(file: File) {
  if (uploads.size >= 8) {
    message("Remove a photo before adding another.");
    return;
  }
  const row = document.createElement("div"),
    status = document.createElement("span"),
    remove = document.createElement("button"),
    retry = document.createElement("button");
  const progress = document.createElement("progress");
  progress.setAttribute("aria-label", "Uploading photo");
  status.role = "status";
  uploads.set(row, "");
  remove.type = retry.type = "button";
  remove.textContent = "Cancel";
  retry.textContent = "Retry";
  retry.hidden = true;
  row.append(status, progress, remove, retry);
  get("uploads").append(row);
  const xhr = new XMLHttpRequest();
  const fail = (text: string) => {
    status.textContent = file.name + " · " + text;
    progress.hidden = true;
    remove.textContent = "Remove";
    retry.hidden = false;
  };
  remove.onclick = () => {
    xhr.abort();
    const photoId = uploads.get(row);
    if (photoId)
      void fetch("/api/photos", {
        method: "DELETE",
        keepalive: true,
        headers: { "Content-Type": "application/json", "X-WP-Form": "1" },
        body: JSON.stringify({ photoId }),
      }).catch(() => {});
    uploads.delete(row);
    row.remove();
    get("photos")?.focus();
    message();
  };
  retry.onclick = () => {
    remove.click();
    upload(file);
  };
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 4194304 ||
    !file.size
  ) {
    fail("Use a JPEG, PNG or WebP up to 4 MB.");
    retry.hidden = true;
    return;
  }
  status.textContent = file.name;
  xhr.open("POST", "/api/photos");
  xhr.setRequestHeader("X-WP-Form", "1");
  xhr.responseType = "json";
  xhr.timeout = 90000;
  xhr.upload.onprogress = (e) => {
    if (e.lengthComputable) {
      progress.max = e.total;
      progress.value = e.loaded;
    }
  };
  xhr.onload = () => {
    if (!xhr.response?.photoId)
      return fail(xhr.response?.error || "Upload failed.");
    uploads.set(row, xhr.response.photoId);
    progress.hidden = true;
    status.textContent = file.name + " · Attached";
    remove.textContent = "Remove";
  };
  xhr.onerror = xhr.ontimeout = () => fail("Upload interrupted.");
  xhr.send(file);
}
control("preference").value = "phone";
if (!quick) {
  control("request").value = "callback";
  let saved: {
    property?: string;
    services?: string[];
    until?: number;
    plan?: typeof plan;
    city?: string;
    zip?: string;
  } = {};
  try {
    saved = JSON.parse(sessionStorage.getItem(cache) || "{}");
    if (!saved.until || saved.until < Date.now()) {
      saved = {};
      sessionStorage.removeItem(cache);
    }
  } catch {
    saved = {};
  }
  const fresh =
    params.has("type") || params.has("service") || params.has("area");
  control("type").value =
    params.get("type") || (fresh ? "" : saved.property || "");
  const work = service.includes("cabinet")
    ? "Cabinets"
    : service.includes("interior")
      ? "Interior"
      : service.includes("exterior") || service.includes("stucco")
        ? "Exterior"
        : service.includes("staining")
          ? "Staining"
          : service.includes("drywall")
            ? "Repairs"
            : "";
  for (const input of form.querySelectorAll<HTMLInputElement>("[name=work]"))
    input.checked = fresh
      ? input.value === work
      : !!saved.services?.includes(input.value);
  field("city").value = (params.get("area") || "")
    .replaceAll("-", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  get("context").textContent = service
    ? "Selected service · " + service.replaceAll("-", " ")
    : "";
  if (!fresh && params.get("from") === "planner") {
    if (saved.plan)
      try {
        summary = calculate(saved.plan.kind, saved.plan.inputs).summary;
        plan = saved.plan;
        get("context").textContent = summary;
        field("scope").value = plan.kind + " · see attached selections";
      } catch {}
    if (saved.zip) {
      field("city").value = saved.city || "";
      field("zip").value = saved.zip;
      control("request").value = "coverage";
    }
  }
  const photos = get("photos") as HTMLInputElement;
  if (photos)
    photos.onchange = () => {
      for (const file of photos.files || []) upload(file);
      photos.value = "";
    };
  field("zip").oninput = async () => {
    const zip = value("zip");
    get("coverage").textContent = "";
    if (!/^\d{5}$/.test(zip)) return;
    get("coverage").textContent = "Checking ZIP…";
    try {
      const data = await (
        await fetch("/api/coverage?zip=" + zip, {
          signal: AbortSignal.timeout(7000),
        })
      ).json();
      if (value("zip") === zip)
        get("coverage").textContent =
          data.message || "We’ll check the address before confirming a visit.";
    } catch {
      if (value("zip") === zip)
        get("coverage").textContent = "We can check coverage by phone.";
    }
  };
  get("reset").onclick = () => {
    if (sending) return;
    for (const row of uploads.keys()) row.querySelector("button")?.click();
    try {
      sessionStorage.removeItem(cache);
    } catch {}
    location.replace("/free-estimate/");
  };
}
form.onchange = (e) => {
  if (
    !quick &&
    ["type", "work"].includes((e.target as HTMLInputElement).name)
  ) {
    if ((e.target as HTMLInputElement).name === "type") {
      field("scope").value = "";
      field("notes").value = "";
    }
    if (plan) {
      plan = undefined;
      get("context").textContent = "";
      if (field("scope").value.endsWith("see attached selections"))
        field("scope").value = "";
    }
  }
  clearErrors();
  update();
  if (!quick)
    try {
      const prev = JSON.parse(sessionStorage.getItem(cache) || "{}");
      sessionStorage.setItem(
        cache,
        JSON.stringify({
          ...prev,
          plan,
          property: value("type"),
          services: choices(),
          until: Date.now() + 3600000,
        }),
      );
    } catch {}
};
back.onclick = () => {
  if (!sending && step > 0) {
    step--;
    show();
  }
};
form.onsubmit = async (event) => {
  event.preventDefault();
  if (sending || !validate()) return;
  if (step < 4 && !quick) {
    step++;
    track("estimate_step_completed", step);
    show();
    return;
  }
  const data = payload();
  if (emailOnly) {
    if (data.website) return;
    const body = [
      "I would like to request " +
        (quick ? "a callback." : "a painting estimate."),
      "Name: " + data.name,
      "Contact by: " + data.preference,
      data.phone,
      data.email,
      "Property: " + data.property,
      "Painting: " + data.services.join(", "),
      data.service,
      data.scope,
      summary,
      data.notes,
      [data.street, data.city, data.zip].filter(Boolean).join(", "),
      data.timeline,
      "Request: " + data.request,
      data.preferredTime,
      "You may contact me about this request.",
    ]
      .filter(Boolean)
      .join("\r\n");
    const note = get("notice");
    const fallback = document.createElement("textarea");
    fallback.readOnly = true;
    fallback.rows = 6;
    fallback.setAttribute("aria-label", "Copy your request");
    fallback.value = body;
    note.replaceChildren(
      "Send the message in your email app. If it did not open, copy this request into an email to info@wppaint.com or call (760) 421-3216.",
      fallback,
    );
    const suffix = "\r\n… (copy full details from the box on the page)";
    let mailBody = body;
    let encoded = "";
    try {
      encoded = encodeURIComponent(mailBody);
      if (encoded.length > 1800) {
        const chars = Array.from(body);
        let hi = chars.length;
        while (hi > 0) {
          const cand = chars.slice(0, hi).join("") + suffix;
          const enc = encodeURIComponent(cand);
          if (enc.length <= 1800) {
            encoded = enc;
            break;
          }
          hi = Math.max(
            0,
            hi - Math.max(20, Math.floor((enc.length - 1800) / 3)),
          );
        }
      }
    } catch {
      encoded = encodeURIComponent(
        "Painting inquiry from " + data.name + suffix,
      );
    }
    location.href =
      "mailto:info@wppaint.com?subject=Painting%20" +
      (quick ? "callback" : "estimate") +
      "&body=" +
      encoded;
    return;
  }
  sending = true;
  next.disabled = back.disabled = true;
  form.setAttribute("aria-busy", "true");
  next.textContent = "Sending…";
  try {
    const res = await fetch("/api/estimates", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-WP-Form": "1" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(20000),
    });
    const result = await res.json();
    if (!res.ok || !result.leadId) {
      message(result.error || "Could not confirm the request. Try again.");
      return;
    }
    if (!quick)
      try {
        sessionStorage.removeItem(cache);
      } catch {}
    const done = document.createElement("section");
    done.tabIndex = -1;
    const title = document.createElement("h2"),
      note = document.createElement("p");
    title.textContent = "Request saved";
    note.textContent =
      (form.dataset.mode === "online"
        ? "Your reference is "
        : "Local preview reference ") +
      result.leadId +
      (form.dataset.mode === "online"
        ? ". We will review your request. A visit requires separate confirmation."
        : ". No appointment is booked. No messages were sent.");
    done.append(title, note);
    form.replaceWith(done);
    done.focus();
  } catch {
    message(
      "Unable to confirm receipt. Keep your answers here and retry or call (760) 421-3216.",
    );
  } finally {
    sending = false;
    form.removeAttribute("aria-busy");
    next.disabled = back.disabled = false;
    next.textContent = quick ? "Request a callback" : "Send request";
  }
};
form.hidden = false;
update();
show(false);
