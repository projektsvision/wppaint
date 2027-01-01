import "./metrics-adapter.js";
import { track } from "./events.js";

const q = <T extends HTMLElement = HTMLElement>(
  s: string,
  r: ParentNode = document,
) => r.querySelector<T>(s);
const qa = <T extends HTMLElement = HTMLElement>(
  s: string,
  r: ParentNode = document,
) => r.querySelectorAll<T>(s);
const aria = (el: Element | null, k: string, v: unknown) =>
  el?.setAttribute("aria-" + k, String(v));

const failImg = (img: HTMLImageElement, failed: boolean) => {
  img.hidden = failed;
  (img.closest("picture,figure") || img.parentElement)?.classList.toggle(
    "img-failed",
    failed,
  );
};

for (const img of qa<HTMLImageElement>("main img")) {
  if (img.complete && !img.naturalWidth) failImg(img, true);
  img.onerror = () => failImg(img, true);
  img.onload = () => {
    if (img.naturalWidth) failImg(img, false);
  };
}

const specific = q<HTMLAnchorElement>('main a.cta[href^="/free-estimate/?"]');
if (specific) {
  for (const a of qa<HTMLAnchorElement>(
    'header a[href="/free-estimate/"],.dock a[href="/free-estimate/"]',
  ))
    a.href = specific.href;
}

const fieldSel = "input,textarea,select,[contenteditable]";
const menu = q<HTMLButtonElement>("#menu");
const nav = q("#navigation") || q("header nav");
const toolsBtn = q<HTMLButtonElement>("#tools-btn");
const toolsPanel = q("#tools-panel");
const toolsDrop = toolsBtn?.closest<HTMLElement>(".nav-drop") || null;
const toolsDetails = q<HTMLDetailsElement>("details#tools");
const desktop = matchMedia("(min-width:1160px)");

const dock = q(".dock");
const dockOff = !!q("#inquiry,#studio,#planner,.quick");
let passed = false;
let typing = !!document.activeElement?.matches?.(fieldSel);

const isExpanded = (el: Element | null) =>
  el?.getAttribute("aria-expanded") === "true";
const toolsOpen = () =>
  !!(
    (toolsBtn && toolsPanel && isExpanded(toolsBtn) && !toolsPanel.hidden) ||
    toolsDetails?.open
  );
const syncDock = () => {
  if (dock) dock.hidden = dockOff || !passed || isExpanded(menu) || typing;
};

if (dock && dockOff) {
  dock.hidden = true;
} else if (dock) {
  const anchor =
    q(".hero .actions") || q(".actions") || q(".lead .cta") || q("h1");
  if (anchor) {
    new IntersectionObserver(
      ([e]) => {
        passed = !e.isIntersecting && e.boundingClientRect.top <= 0;
        syncDock();
      },
      { threshold: 0 },
    ).observe(anchor);
  }
}

const inTools = (n: Node | null) =>
  !!n &&
  [toolsDrop, toolsBtn, toolsPanel, toolsDetails].some((el) => el?.contains(n));

const setTools = (open: boolean, focus = false) => {
  if (toolsBtn && toolsPanel) {
    aria(toolsBtn, "expanded", open);
    toolsPanel.hidden = !open;
  }
  if (toolsDetails) toolsDetails.open = open;
  if (!open && focus)
    (toolsBtn || (toolsDetails && q("summary", toolsDetails)))?.focus();
};

const setMenu = (open: boolean, focus = false) => {
  const wasOpen = isExpanded(menu);
  aria(menu, "expanded", open);
  if (!open) setTools(false);
  const mobile = !desktop.matches;
  for (const el of qa("main,footer"))
    if ("inert" in el) el.inert = open && mobile;
  syncDock();
  if (open && mobile && nav) {
    q(
      'a[href],button:not(:disabled),summary,[tabindex]:not([tabindex="-1"])',
      nav,
    )?.focus({ preventScroll: true });
  } else if (!open && focus && wasOpen) {
    menu?.focus({ preventScroll: true });
  }
};

if (toolsBtn && toolsPanel) {
  toolsPanel.hidden = !isExpanded(toolsBtn);
  toolsBtn.onclick = () => setTools(!toolsOpen());
}
if (menu) menu.onclick = () => setMenu(!isExpanded(menu));
desktop.addEventListener("change", (e) => {
  if (e.matches && isExpanded(menu)) setMenu(false);
});

function reveal(): boolean {
  let id = location.hash.slice(1);
  if (!id) return false;
  try {
    id = decodeURIComponent(id);
  } catch {}
  const d = document.getElementById(id)?.closest<HTMLDetailsElement>("details");
  if (!d?.closest("main")) return false;
  if (isExpanded(menu)) setMenu(false);
  d.open = true;
  d.scrollIntoView({ block: "start" });
  q("summary", d)?.focus({ preventScroll: true });
  return true;
}
addEventListener("hashchange", reveal);
reveal();

const setTyping = (target: EventTarget | null) => {
  typing = !!(target as Element | null)?.matches?.(fieldSel);
  syncDock();
};

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (toolsOpen()) {
    e.preventDefault();
    setTools(false, true);
  } else if (isExpanded(menu)) {
    e.preventDefault();
    setMenu(false, true);
  }
});

document.addEventListener("click", (e) => {
  const el = e.target as Element | null;
  if (toolsOpen() && !inTools(el)) setTools(false);
  if (isExpanded(menu) && !nav?.contains(el) && !menu?.contains(el))
    setMenu(false);
  if (el?.closest?.("a") && (nav?.contains(el) || toolsPanel?.contains(el)))
    setMenu(false);
  const a = el?.closest?.<HTMLAnchorElement>('a[href*="#"]');
  if (
    a?.hash &&
    a.origin === location.origin &&
    a.pathname === location.pathname &&
    a.hash === location.hash &&
    reveal()
  )
    e.preventDefault();
});

document.addEventListener("focusin", (e) => {
  const el = e.target as Element | null;
  if (toolsOpen() && !inTools(el)) setTools(false);
  if (isExpanded(menu) && !(el?.closest?.("header") || nav?.contains(el)))
    setMenu(false);
  setTyping(el);
});

document.addEventListener("focusout", (e) => setTyping(e.relatedTarget));

const daylight = q("[data-daylight]");
if (daylight) {
  const pic = q("[data-daylight-picture]", daylight) || daylight;
  const avif = q<HTMLSourceElement>('source[type="image/avif"]', pic);
  const webp = q<HTMLSourceElement>('source[type="image/webp"]', pic);
  const img = q<HTMLImageElement>("img", pic);
  const swatches = qa<HTMLButtonElement>("[data-daylight-swatch]", daylight);
  const status = q("[data-daylight-status]", daylight);
  const link = q<HTMLAnchorElement>("[data-daylight-link]", daylight);
  const pair = (a?: string, b?: string) =>
    a && b ? `${a} 640w, ${b} 1024w` : "";

  for (const btn of swatches) {
    btn.onclick = () => {
      if (btn.getAttribute("aria-pressed") === "true") return;
      const {
        color = "Original",
        avif640,
        avif1024,
        webp640,
        webp1024,
        alt,
      } = btn.dataset;
      for (const s of swatches) aria(s, "pressed", s === btn);
      const aSet = pair(avif640, avif1024);
      const wSet = pair(webp640, webp1024);
      if (avif && aSet) avif.srcset = aSet;
      if (webp && wSet) webp.srcset = wSet;
      if (img && webp1024) {
        failImg(img, false);
        if (img.srcset && wSet) img.srcset = wSet;
        img.src = webp1024;
        if (alt) img.alt = alt;
      }
      if (status)
        status.textContent =
          color === "Original"
            ? "Showing Original warm white wall"
            : `Showing ${color} on living room wall`;
      if (link)
        link.href =
          "/tools/color-visualizer/?scene=Interior" +
          (color !== "Original" ? `&color=${encodeURIComponent(color)}` : "");
      track("color_visualizer_started");
    };
  }
}

for (const form of qa<HTMLFormElement>("form[data-zip-checker]")) {
  const input = q<HTMLInputElement>('input[name="zip"]', form);
  if (!input) continue;
  const status = q("[data-zip-status]", form);
  const alertEl = q("[data-zip-alert]", form);
  const link = q<HTMLAnchorElement>("[data-zip-link]", form);
  const submit = q<HTMLButtonElement>('button[type="submit"]', form);
  const down =
    "Coverage check is unavailable right now. Try again or call (760) 421-3216.";
  let seq = 0;
  let found: { zip: string; city: string } | null = null;

  const out = (msg = "", err = "") => {
    if (status) status.textContent = msg;
    if (alertEl) alertEl.textContent = err;
  };
  const failZip = (err = "Enter a five-digit ZIP code.") => {
    aria(input, "invalid", true);
    out("", err);
    input.focus();
  };
  const clear = () => {
    found = null;
    delete form.dataset.state;
    input.removeAttribute("aria-invalid");
    out();
    if (link) link.href = "/free-estimate/";
  };

  input.oninput = () => {
    seq++;
    clear();
    if (submit) submit.disabled = false;
  };

  if (link) {
    link.onclick = () => {
      if (!found) return;
      try {
        sessionStorage.setItem(
          "wp-selection",
          JSON.stringify({ until: Date.now() + 3600000, ...found }),
        );
      } catch {
        link.href = "/free-estimate/";
      }
    };
  }

  form.onsubmit = async (e) => {
    e.preventDefault();
    const req = ++seq;
    clear();
    const zip = (input.value = input.value.trim());
    if (!/^\d{5}$/.test(zip)) return failZip();
    out("Checking…");
    if (submit) submit.disabled = true;
    try {
      const res = await fetch(`/api/coverage?zip=${encodeURIComponent(zip)}`, {
        signal: AbortSignal.timeout(7000),
      });
      const data = (await res.json().catch(() => null)) as {
        status?: string;
        city?: string;
        message?: string;
        error?: string;
      } | null;
      if (req !== seq) return;
      if (res.status === 400) return failZip(data?.error);
      if (res.status === 429)
        return out("", data?.error || "Too many checks. Wait one minute.");
      if (!res.ok || !data?.status) return out("", down);
      const city = data.city || zip;
      const head: Record<string, string> = {
        covered: `${city} — covered.`,
        candidate: `${city} — area list.`,
        shared: "Shared ZIP.",
        review: "Review needed.",
        outside: "Outside North County.",
      };
      form.dataset.state = data.status;
      out([head[data.status], data.message].filter(Boolean).join(" "));
      found = { zip, city: data.city || "" };
      if (link) link.href = "/free-estimate/?from=planner";
      track("coverage_checked");
    } catch {
      if (req === seq) out("", down);
    } finally {
      if (submit && req === seq) submit.disabled = false;
    }
  };
}

const bars = qa("[data-hub-filter]");
for (const bar of bars) {
  const scope = bar.closest("section") || document;
  const pills = [...qa<HTMLButtonElement>("button[data-cat]", bar)];
  const items = [...qa("[data-item-cat]", scope)].map((el) => ({
    el,
    cat: el.dataset.itemCat || "",
    text: (el.textContent || "").toLowerCase(),
  }));
  const status = q("[data-filter-count]", scope);
  const search =
    q<HTMLInputElement>("#faq-search", scope) ||
    (bars.length === 1 ? q<HTMLInputElement>("#faq-search") : null);
  const singular = bar.dataset.unitSingular || "guide";
  const plural = bar.dataset.unitPlural || "guides";

  let empty = q("[data-filter-empty]", scope);
  if (!empty) {
    empty = document.createElement("div");
    empty.className = "filter-empty";
    empty.dataset.filterEmpty = "";
    empty.hidden = true;
    const p = document.createElement("p");
    p.textContent = `No ${plural} match.`;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "secondary-btn";
    b.textContent = "Reset filters";
    empty.append(p, b);
    const grid = items[0]?.el.parentElement;
    if (grid) grid.before(empty);
    else (status || bar).after(empty);
  }

  let cat = "all";
  const apply = (wasReset = false) => {
    const raw = (search?.value || "").trim();
    const terms = raw ? raw.toLowerCase().split(/\s+/) : [];
    let shown = 0;
    for (const p of pills) aria(p, "pressed", (p.dataset.cat || "all") === cat);
    for (const it of items) {
      const ok =
        (cat === "all" || it.cat === cat) &&
        terms.every((t) => it.text.includes(t));
      it.el.hidden = !ok;
      if (ok) shown++;
    }
    empty.hidden = shown > 0;
    if (status)
      status.textContent = !shown
        ? `No ${plural} match.`
        : `${wasReset ? "Filters reset. " : ""}Showing ${shown} ${shown === 1 ? singular : plural}`;
  };

  for (const p of pills) {
    p.onclick = () => {
      cat = p.dataset.cat || "all";
      apply();
    };
  }
  if (search) {
    search.form?.addEventListener("submit", (e) => e.preventDefault());
    search.oninput = () => apply();
    if (search.value.trim()) apply();
  }
  for (const b of qa<HTMLButtonElement>(
    "[data-filter-reset],[data-filter-empty] button",
    scope,
  )) {
    b.onclick = () => {
      cat = "all";
      if (search) search.value = "";
      apply(true);
      (search || pills[0])?.focus();
    };
  }
}
