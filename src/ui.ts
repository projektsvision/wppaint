import "./events.js";
const find = (selector: string) =>
  document.querySelector<HTMLElement>(selector)!;
const menu = find("#menu");
for (const image of document.querySelectorAll<HTMLImageElement>("main img")) {
  const fallback = () => {
    const message = document.createElement("span");
    message.className = "missing";
    message.textContent = "Photo unavailable";
    const container = image.closest("picture") || image;
    container.replaceWith(message);
  };
  if (image.complete && !image.naturalWidth) fallback();
  else image.addEventListener("error", fallback, { once: true });
}
if (menu) {
  const nav = find("nav");
  const tools = find("#tools") as HTMLDetailsElement;
  const open = () => menu.getAttribute("aria-expanded") === "true";
  const close = () => {
    menu.setAttribute("aria-expanded", "false");
    tools.open = false;
  };
  menu.onclick = () =>
    open() ? close() : menu.setAttribute("aria-expanded", "true");
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (tools.open) {
      tools.open = false;
      tools.querySelector("summary")!.focus();
    } else if (open()) {
      close();
      menu.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (!tools.contains(event.target as Node)) tools.open = false;
    if (
      !nav.contains(event.target as Node) &&
      !menu.contains(event.target as Node)
    )
      close();
  });
  document.addEventListener("focusin", (event) => {
    const target = event.target as Node | null;
    if (!target || !tools.contains(target)) tools.open = false;
    if (!(event.target as Element)?.closest?.("header")) close();
  });
  nav.querySelectorAll("a").forEach((a) => (a.onclick = close));
  function reveal() {
    const section = document.getElementById(location.hash.slice(1));
    if (section?.matches(".planning details")) {
      (section as HTMLDetailsElement).open = true;
      section.querySelector("summary")!.focus();
      section.scrollIntoView();
    }
  }
  window.addEventListener("hashchange", reveal);
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((link) =>
    link.addEventListener("click", () => {
      if (link.hash === location.hash) reveal();
    }),
  );
  reveal();
  const buttons = document.querySelectorAll<HTMLButtonElement>("[data-scene]");
  const scenes = document.querySelectorAll<HTMLElement>(".scene");
  const estimateLinks = document.querySelectorAll<HTMLAnchorElement>(
    'a[href="/free-estimate/"]:not(.service-list a)',
  );
  const specific = document.querySelector<HTMLAnchorElement>(
    '.lead a[href^="/free-estimate/?"]',
  );
  if (specific) estimateLinks.forEach((a) => (a.href = specific.href));
  buttons.forEach(
    (button) =>
      (button.onclick = () => {
        const type = ["", "office", "community"][Number(button.dataset.scene)];
        estimateLinks.forEach((a) => {
          a.href = "/free-estimate/" + (type ? "?type=" + type : "");
        });
        buttons.forEach((item, i) => {
          item.setAttribute("aria-pressed", String(item === button));
          scenes[i].hidden = item !== button;
        });
      }),
  );
  const dock = find(".dock");
  const anchor =
    find(".actions") ||
    find(".lead .cta") ||
    find(".tool-head") ||
    find(".prose h1") ||
    find("h1");
  if (dock && anchor)
    new IntersectionObserver(
      ([e]) => {
        dock.hidden = e.isIntersecting || e.boundingClientRect.top > 0;
      },
      { threshold: 0 },
    ).observe(anchor);
  const filterBars =
    document.querySelectorAll<HTMLElement>("[data-hub-filter]");
  for (const bar of filterBars) {
    const scope = bar.closest("section") || document;
    const pills = bar.querySelectorAll<HTMLButtonElement>("button[data-cat]");
    const items = scope.querySelectorAll<HTMLElement>("[data-item-cat]");
    const status = scope.querySelector<HTMLElement>("[data-filter-count]");
    const singular = bar.dataset.unitSingular || "guide";
    const plural = bar.dataset.unitPlural || "guides";
    for (const pill of pills) {
      pill.onclick = () => {
        const cat = pill.dataset.cat || "all";
        let shown = 0;
        for (const p of pills)
          p.setAttribute("aria-pressed", String(p === pill));
        for (const item of items) {
          const match = cat === "all" || item.dataset.itemCat === cat;
          item.hidden = !match;
          if (match) shown++;
        }
        if (status)
          status.textContent = `Showing ${shown} ${shown === 1 ? singular : plural}`;
      };
    }
  }
}
