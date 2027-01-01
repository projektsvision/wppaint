import { colors, scenes, type Inputs } from "./math.js";

const get = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;

const masks: Record<string, string[]> = {
  Interior: [
    "M0 27 L600 26 V665 L0 674 Z M172 222 H295 V394 H172 Z M136 501 H374 V511 H136 Z M177 487 H250 V509 H177 Z M193 464 H239 V488 H193 Z M294 440 H319 L315 501 H292 Z M303 352 H310 V440 H303 Z M141 566 H269 V654 H141 Z M514 633 H600 V667 H514 Z M50 608 H72 V633 H50 Z",
    "M0 674 L514 666 V676 L0 681 Z",
  ],
  Exterior: [
    "M0 88 L32 121 L411 169 L414 161 L345 118 L398 102 L493 123 Q502 213 528 249 L548 359 L528 363 L527 284 Q516 245 505 282 L505 361 L458 364 V263 Q448 197 421 251 V356 L354 360 L342 312 L343 215 L126 200 L124 321 L0 333 Z M28 40 L58 24 L364 90 V110 L344 117 L301 95 Z",
    "M120 200 L343 215 V345 L330 344 V226 L304 225 V324 H280 V226 L198 220 L198 319 L178 322 V215 L137 213 V330 H120 Z",
  ],
  Cabinets: [
    "M0 0 H135 L161 36 V132 L199 158 V209 L88 187 V450 H0 Z",
    "M334 297 L377 362 H600 V450 H354 Z",
  ],
};

const files: Record<string, string> = {
  Interior: "room",
  Exterior: "home-760",
  Cabinets: "kitchen",
};

const CANVAS_W = 600;
const sceneHeights: Record<string, number> = {
  Interior: 900,
  Exterior: 400,
  Cabinets: 450,
};

const luts = new Map<number, Float32Array>();
function gammaLut(base: number) {
  let lut = luts.get(base);
  if (!lut) {
    lut = new Float32Array(256);
    for (let b = 0; b < 256; b++) lut[b] = Math.pow(b / base, 0.82);
    luts.set(base, lut);
  }
  return lut;
}

function matchKey(map: Record<string, unknown>, raw: string | null) {
  if (!raw) return "";
  const needle = raw.trim().toLowerCase();
  return Object.keys(map).find((k) => k.toLowerCase() === needle) || "";
}

export function studio(
  gallery: boolean,
  transfer: (kind: string, v: Inputs) => void,
) {
  const canvas = get<HTMLCanvasElement>("view"),
    ctx = canvas.getContext("2d")!;
  const state = get("sceneState"),
    slider = get<HTMLInputElement>("split");
  const splitButtons =
    document.querySelectorAll<HTMLButtonElement>("[data-split]");
  const selector = document.querySelector<HTMLSelectElement>("[name=scene]");
  const surface = get<HTMLSelectElement>("surface");
  const buttons = document.querySelectorAll<HTMLButtonElement>("[data-color]");
  const undo = get<HTMLButtonElement>("undo"),
    save = get<HTMLButtonElement>("save");

  const origCanvas = document.createElement("canvas");
  const tintedCanvas = document.createElement("canvas");
  const maskCanvas = document.createElement("canvas");
  const oCtx = origCanvas.getContext("2d", { willReadFrequently: true })!;
  const tCtx = tintedCanvas.getContext("2d", { willReadFrequently: true })!;
  const mCtx = maskCanvas.getContext("2d", { willReadFrequently: true })!;
  const rootStyle = getComputedStyle(document.documentElement);
  const dividerColor =
    rootStyle.getPropertyValue("--white").trim() ||
    rootStyle.getPropertyValue("--surface").trim() ||
    "Canvas";

  let pendingColor = "";
  if (!gallery && selector) {
    const params = new URLSearchParams(location.search);
    const initialScene = matchKey(scenes, params.get("scene"));
    if (initialScene) selector.value = initialScene;
    pendingColor = matchKey(colors, params.get("color"));
  }

  let scene = "",
    chosen: Inputs = {},
    history: Inputs[] = [],
    loaded = false,
    original: ImageData | undefined,
    tintedData: ImageData | undefined,
    regionPixels: Int32Array[] = [],
    loadId = 0;

  function syncSplit() {
    const val = String(Math.round(Number(slider.value)));
    splitButtons.forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.split === val)),
    );
    slider.setAttribute("aria-valuetext", val + "% color preview");
  }

  function composite() {
    syncSplit();
    if (!loaded) return;
    const w = canvas.width,
      h = canvas.height;
    const edge = Math.round(w * (1 - Number(slider.value) / 100));
    ctx.drawImage(origCanvas, 0, 0);
    if (edge < w) {
      ctx.drawImage(tintedCanvas, edge, 0, w - edge, h, edge, 0, w - edge, h);
    }
    if (edge && edge < w) {
      ctx.fillStyle = dividerColor;
      ctx.fillRect(edge - 1, 0, 3, h);
    }
  }

  function syncButtons() {
    if (gallery) return;
    undo.disabled = !history.length;
    buttons.forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        String(chosen[surface.value] === b.dataset.color),
      ),
    );
  }

  function ensureRegions() {
    if (original && regionPixels.length) return;
    const w = origCanvas.width,
      h = origCanvas.height;
    original = oCtx.getImageData(0, 0, w, h);
    if (!tintedData || tintedData.width !== w || tintedData.height !== h) {
      tintedData = tCtx.createImageData(w, h);
    }
    const totalPixels = w * h;
    const pixels = original.data;
    regionPixels = masks[scene].map((path, i) => {
      mCtx.clearRect(0, 0, w, h);
      mCtx.fill(new Path2D(path), "evenodd");
      const mask = mCtx.getImageData(0, 0, w, h).data;
      const trim = scene === "Exterior" && i === 1;
      const satMax = scene === "Cabinets" ? 55 : 29;
      const gMin = scene === "Cabinets" ? 70 : scene === "Exterior" ? 89 : 112;
      const buf = new Int32Array(totalPixels);
      let count = 0;
      for (let p = 0; p < totalPixels; p++) {
        const idx = p * 4;
        if (mask[idx + 3] < 128) continue;
        const r = pixels[idx],
          g = pixels[idx + 1],
          b = pixels[idx + 2];
        const max = r > g ? (r > b ? r : b) : g > b ? g : b;
        const min = r < g ? (r < b ? r : b) : g < b ? g : b;
        if (trim ? g - r > 16 && b - r > 7 : max - min < satMax && g > gMin)
          buf[count++] = idx;
      }
      return buf.subarray(0, count);
    });
  }

  function render() {
    if (!loaded) return;
    const hasTint = scenes[scene].some((n) => Boolean(colors[chosen[n]]));
    if (!hasTint) {
      tCtx.drawImage(origCanvas, 0, 0);
    } else {
      ensureRegions();
      const data = original!.data;
      const out = tintedData!.data;
      out.set(data);
      const rgb = scenes[scene].map((n) =>
        colors[chosen[n]]
          ?.slice(1)
          .match(/../g)
          ?.map((v) => parseInt(v, 16)),
      );
      const lutDefault = gammaLut(scene === "Cabinets" ? 208 : 221);
      const lutTrim = gammaLut(122);
      const baseDefault = scene === "Cabinets" ? 208 : 221;
      for (let r = 0; r < regionPixels.length; r++) {
        const target = rgb[r];
        if (!target) continue;
        const list = regionPixels[r];
        const isTrim = scene === "Exterior" && r === 1;
        const lut = isTrim ? lutTrim : lutDefault;
        const base = isTrim ? 122 : baseDefault;
        const tr = target[0],
          tg = target[1],
          tb = target[2];
        for (let k = 0; k < list.length; k++) {
          const i = list[k];
          const bInt = (data[i] + (data[i + 1] << 1) + data[i + 2]) >> 2;
          const factor = lut[bInt];
          const highlight = bInt > base ? (bInt - base) * 0.27 : 0;
          out[i] = tr * factor + highlight;
          out[i + 1] = tg * factor + highlight;
          out[i + 2] = tb * factor + highlight;
        }
      }
      tCtx.putImageData(tintedData!, 0, 0);
    }
    composite();
    state.textContent = scenes[scene]
      .map((k) => k + " · " + chosen[k])
      .join(" / ");
    canvas.setAttribute(
      "aria-label",
      scene + " color preview. " + state.textContent,
    );
    if (gallery) return;
    syncButtons();
    transfer(scene + " colors", chosen);
  }

  async function load() {
    scene = selector?.value || "Exterior";
    const id = ++loadId;
    const img = new Image();
    loaded = false;
    original = undefined;
    regionPixels = [];
    const expectedH = sceneHeights[scene] || 400;
    if (canvas.width !== CANVAS_W || canvas.height !== expectedH) {
      canvas.width = CANVAS_W;
      canvas.height = expectedH;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    state.textContent = "Loading photograph…";
    if (!gallery) {
      get("transfer").hidden = true;
      save.disabled = true;
      get<HTMLButtonElement>("resetScene").disabled = true;
      buttons.forEach((b) => (b.disabled = true));
      undo.disabled = true;
    }
    img.src = "/assets/" + files[scene] + ".webp";
    try {
      await img.decode();
    } catch {
      if (id === loadId)
        state.textContent = "Photo unavailable. Try another scene or reload.";
      return;
    }
    if (id !== loadId) return;
    const w = CANVAS_W;
    const h = Math.round((CANVAS_W * img.height) / img.width);
    canvas.width = origCanvas.width = tintedCanvas.width = maskCanvas.width = w;
    canvas.height =
      origCanvas.height =
      tintedCanvas.height =
      maskCanvas.height =
        h;
    oCtx.drawImage(img, 0, 0, w, h);
    loaded = true;
    chosen = Object.fromEntries(scenes[scene].map((n) => [n, "Original"]));
    history = [];
    slider.value = gallery ? "50" : "100";
    if (gallery) chosen["Window trim"] = "Clay";
    else {
      if (pendingColor) {
        chosen[scenes[scene][0]] = pendingColor;
        pendingColor = "";
      }
      surface.replaceChildren(...scenes[scene].map((n) => new Option(n, n)));
      buttons.forEach((b) => (b.disabled = false));
      get("transfer").hidden = false;
      get<HTMLButtonElement>("resetScene").disabled = false;
      save.disabled = false;
    }
    render();
  }

  slider.oninput = composite;
  splitButtons.forEach((b) => {
    b.onclick = () => {
      slider.value = b.dataset.split || "100";
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    };
  });
  if (!gallery) {
    selector!.onchange = () => {
      pendingColor = "";
      void load();
    };
    surface.onchange = syncButtons;
    buttons.forEach((b) => {
      b.querySelector("i")!.style.backgroundColor = b.dataset.hex!;
      b.onclick = () => {
        if (chosen[surface.value] === b.dataset.color!) return;
        history.push({ ...chosen });
        chosen[surface.value] = b.dataset.color!;
        slider.value = "100";
        render();
      };
    });
    undo.onclick = () => {
      chosen = history.pop() || chosen;
      render();
    };
    get("resetScene").onclick = () => {
      if (Object.values(chosen).every((v) => v === "Original")) return;
      history.push({ ...chosen });
      for (const k in chosen) chosen[k] = "Original";
      surface.selectedIndex = 0;
      slider.value = "100";
      render();
    };
    save.onclick = () => {
      const filename =
        "West Pacific " +
        scene +
        " " +
        Object.values(chosen).join(" ") +
        ".png";
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.download = filename;
        a.href = url;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }, "image/png");
    };
  }
  syncSplit();
  void load();
}
