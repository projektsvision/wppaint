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
export function studio(
  gallery: boolean,
  transfer: (kind: string, v: Inputs) => void,
) {
  const canvas = get<HTMLCanvasElement>("view"),
    ctx = canvas.getContext("2d")!;
  const state = get("sceneState"),
    slider = get<HTMLInputElement>("split");
  const selector = document.querySelector<HTMLSelectElement>("[name=scene]");
  const surface = get<HTMLSelectElement>("surface");
  const buttons = document.querySelectorAll<HTMLButtonElement>("[data-color]");
  const undo = get<HTMLButtonElement>("undo"),
    save = get<HTMLButtonElement>("save");
  let scene = "",
    chosen: Inputs = {},
    history: Inputs[] = [],
    original: ImageData | undefined,
    regions: Uint8Array;
  function render() {
    if (!original) return;
    const w = canvas.width,
      h = canvas.height,
      data = original.data;
    const result = ctx.createImageData(w, h);
    result.data.set(data);
    const rgb = scenes[scene].map((n) =>
      colors[chosen[n]]
        ?.slice(1)
        .match(/../g)
        ?.map((v) => parseInt(v, 16)),
    );
    const edge = Math.round(w * (1 - Number(slider.value) / 100));
    for (let p = 0; p < regions.length; p++) {
      const target = rgb[regions[p] - 1];
      if (!target || p % w < edge) continue;
      const i = p * 4,
        brightness = (data[i] + data[i + 1] * 2 + data[i + 2]) / 4;
      const base =
        scene === "Exterior" && regions[p] === 2
          ? 122
          : scene === "Cabinets"
            ? 208
            : 221;
      for (let channel = 0; channel < 3; channel++) {
        const c = target[channel];
        result.data[i + channel] =
          c * Math.pow(brightness / base, 0.82) +
          Math.max(0, brightness - base) * 0.27;
      }
    }
    ctx.putImageData(result, 0, 0);
    if (edge && edge < w) {
      ctx.fillStyle = "white";
      ctx.fillRect(edge - 1, 0, 3, h);
    }
    state.textContent = scenes[scene]
      .map((k) => k + " · " + chosen[k])
      .join(" / ");
    canvas.setAttribute(
      "aria-label",
      scene + " illustration. " + state.textContent,
    );
    slider.setAttribute("aria-valuetext", slider.value + "% color study");
    if (gallery) return;
    undo.disabled = !history.length;
    buttons.forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        String(chosen[surface.value] === b.dataset.color),
      ),
    );
    transfer(scene + " colors", chosen);
  }
  async function load() {
    scene = selector?.value || "Exterior";
    const current = scene;
    const img = new Image();
    original = undefined;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    state.textContent = "Loading photograph…";
    if (!gallery) {
      get("transfer").hidden = true;
      save.disabled = true;
      buttons.forEach((b) => (b.disabled = true));
      undo.disabled = true;
    }
    img.src = "/assets/" + files[scene] + ".webp";
    try {
      await img.decode();
    } catch {
      if (current === scene)
        state.textContent = "Photo unavailable. Try another scene or reload.";
      return;
    }
    if (current !== scene) return;
    canvas.width = 900;
    canvas.height = Math.round((900 * img.height) / img.width);
    const w = canvas.width,
      h = canvas.height;
    ctx.drawImage(img, 0, 0, w, h);
    original = ctx.getImageData(0, 0, w, h);
    regions = new Uint8Array(w * h);
    const pixels = original.data;
    masks[scene].forEach((path, i) => {
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.scale(1.5, 1.5);
      ctx.fill(new Path2D(path), "evenodd");
      ctx.restore();
      const mask = ctx.getImageData(0, 0, w, h).data;
      for (let p = 0; p < regions.length; p++) {
        if (mask[p * 4 + 3] < 128) continue;
        const [r, g, b] = [pixels[p * 4], pixels[p * 4 + 1], pixels[p * 4 + 2]];
        const trim = scene === "Exterior" && i === 1;
        const neutral =
          Math.max(r, g, b) - Math.min(r, g, b) <
          (scene === "Cabinets" ? 55 : 29);
        if (
          trim
            ? g - r > 16 && b - r > 7
            : neutral &&
              g > (scene === "Cabinets" ? 70 : scene === "Exterior" ? 89 : 112)
        )
          regions[p] = i + 1;
      }
    });
    chosen = Object.fromEntries(scenes[scene].map((n) => [n, "Original"]));
    history = [];
    slider.value = gallery ? "50" : "100";
    if (gallery) chosen["Window trim"] = "Clay";
    else {
      surface.replaceChildren(...scenes[scene].map((n) => new Option(n, n)));
      buttons.forEach((b) => (b.disabled = false));
      get("transfer").hidden = false;
      save.disabled = false;
    }
    render();
  }
  slider.oninput = render;
  if (!gallery) {
    selector!.onchange = load;
    surface.onchange = render;
    buttons.forEach((b) => {
      b.querySelector("i")!.style.backgroundColor = b.dataset.hex!;
      b.onclick = () => {
        history.push({ ...chosen });
        chosen[surface.value] = b.dataset.color!;
        slider.value = "100";
        render();
        if (innerWidth < 850) canvas.scrollIntoView({ block: "start" });
      };
    });
    undo.onclick = () => {
      chosen = history.pop() || chosen;
      render();
    };
    get("resetScene").onclick = () => {
      history.push({ ...chosen });
      for (const k in chosen) chosen[k] = "Original";
      surface.selectedIndex = 0;
      slider.value = "100";
      render();
    };
    save.onclick = () => {
      const a = document.createElement("a");
      a.download =
        "West Pacific " +
        scene +
        " " +
        Object.values(chosen).join(" ") +
        ".png";
      a.href = canvas.toDataURL();
      a.click();
    };
  }
  void load();
}
