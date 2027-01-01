import { field, select } from "./forms.js";
import { scenes, colors } from "./math.js";
const script = '<script type="module" src="/tools.js"></script>';
const compare = `<div class="compare"><canvas id="view" role="img" aria-label="Paint sample preview" width="900" height="600"></canvas>
<label><span class="endpoints"><span>Original</span><span>Color study</span></span>
<input type="range" aria-label="Amount of color study visible" id="split" min="0" max="100" value="100"></label><p role="status" id="sceneState"></p></div>`;
export function gallery(list: string) {
  return `<h2>Explore project types</h2><div class="tool" id="gallery">
<div hidden id="filters">${select("filter", "Work", ["All", "Interior", "Exterior", "Cabinet", "HOA", "Commercial", "Wood"])}${select("location", "Location", ["Any location", "Verified local jobs"])}</div>
<p role="status" id="empty" hidden>No verified jobs match. Choose any location to browse the planning guides.</p>${list}
<h2>Compare a window trim color</h2><p>Slide between the original photograph and a digital finish study. This illustrates a color choice.</p>
<div hidden id="comparison">${compare}</div><noscript><img src="/assets/home-760.webp" alt="Original turquoise trim"><img src="/assets/room.webp" alt="Another example of a light, neutral palette"></noscript></div>${script}`;
}
const transfer =
  '<a class="cta" id="transfer" href="/free-estimate/">Use in my estimate</a>';
const studio = `<section class="tool studio" id="studio" hidden>${compare.replace('height="600"', 'height="1350"')}
<div><div class="pair">${select("scene", "Photograph", Object.keys(scenes))}<label>Surface<select id="surface"></select></label></div>
<h2>Choose a color</h2><div id="swatches">${Object.entries(colors)
  .map(
    ([name, hex]) =>
      `<button data-hex="${hex}" data-color="${name}" aria-pressed="false"><i></i><span>${name}<small>${hex}</small></span></button>`,
  )
  .join("")}</div>
<div class="buttons"><button id="undo">Undo</button><button id="resetScene">Reset</button><button id="save">Save image</button></div>${transfer}</div></section>`;
export function toolPage(slug: string) {
  const quantity = slug === "paint-quantity-calculator",
    zip = slug === "service-area-checker";
  const form = `<form class="tool bench" id="planner" hidden><div>${zip ? field("zip", "Property ZIP code", 'inputmode="numeric" pattern="[0-9]{5}" maxlength="5" required') : quantity ? "" : select("kind", "Project", ["Interior", "Exterior", "Cabinets", "Commercial", "HOA"])}
<div class="pair" id="fields"></div><button class="cta">${zip ? "Check area" : quantity ? "Calculate gallons" : "Show my range"}</button></div>
<div class="result" tabindex="-1"><h2>${zip ? "Service area" : quantity ? "Paint needed" : "Planning range"}</h2><div role="status"><strong id="answer"></strong><p id="note">${zip ? "We’ll check the ZIP against our area list." : quantity ? "Use feet for dimensions. Enter the total area of doors and windows in square feet." : "Enter measured dimensions for one room, an exterior or a set of cabinets. No contact details needed."}</p></div><p role="alert"></p><div id="use" hidden>${transfer}</div></div></form>`;
  return (
    (slug === "color-visualizer" ? studio : form) +
    script +
    "<noscript>Call (760) 421-3216 for help with your project, or enable JavaScript for the interactive tools.</noscript>"
  );
}
