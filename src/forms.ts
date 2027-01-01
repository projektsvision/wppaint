import { esc, phone, icon } from "./layout.js";
const hosted = process.argv.includes("--hosted");
const emailOnly = hosted && !process.env.WP_DATABASE_URL;
const mode = emailOnly ? "email" : hosted ? "online" : "local";
export const field = (name: string, label: string, options = "") =>
  `<label>${esc(label)}<input name="${esc(name)}" ${options}></label>`;
export function select(name: string, label: string, options: string[]) {
  return `<label>${esc(label)}<select name="${esc(name)}">${options.map((x) => `<option>${esc(x)}</option>`).join("")}</select></label>`;
}
function group(name: string, label: string, items: string[], multi = false) {
  return `<fieldset><legend>${esc(label)}</legend><div class="choices">${items
    .map((v) => {
      const [text, value = text] = v.split("|");
      return `<label><input type="${multi ? "checkbox" : "radio"}" name="${esc(name)}" value="${esc(value)}">${esc(text)}</label>`;
    })
    .join("")}</div></fieldset>`;
}
const work = group(
  "work",
  "What needs painting? (required)",
  [
    "Interior",
    "Exterior",
    "Cabinets",
    "Staining",
    "Repairs",
    "Other or unsure",
  ],
  true,
);
const contact = `${field("name", "Your name (required)", 'autocomplete="name" required maxlength="100"')}
${group("preference", "How should we reach you?", ["Phone|phone", "Email|email"])}
${field("phone", "Phone number", 'type="tel" autocomplete="tel" maxlength="35"')}${field("email", "Email address", 'type="email" autocomplete="email" maxlength="254"')}
<label hidden>Leave blank<input tabindex="-1" name="website" autocomplete="off"></label>
<label class="agree"><input type="checkbox" name="consent" required>Contact me about this request.</label>
<p>${emailOnly ? "Your email app will open. Review and send the message there." : hosted ? "We use these details to respond to your request." : "Private preview. Use test information only."} <a href="/privacy-policy/" target="_blank" rel="noopener">Privacy details (opens in new tab)</a></p>`;
const end = `<p id="problem" role="alert" tabindex="-1"></p><div class="buttons"><button id="back" type="button" hidden>Back</button><button class="cta" id="next" type="submit">Continue ${icon("arrow")}</button></div>
<p id="notice" role="status"></p>`;
export const loader =
  '<script type="module" src="/form.js"></script><noscript>Please call (760) 421-3216 to request an estimate without JavaScript.</noscript>';
export const quick = `<section class="quick"><h2>Request a callback</h2><form class="entry" id="inquiry" data-mode="${mode}" data-quick="yes" hidden novalidate><section>${work}${contact}</section>${end}</form>${loader}</section>`;
export const estimate = `<div class="wrap form-layout"><div><h1>Get a free painting estimate</h1>
<form id="inquiry" class="entry" data-mode="${mode}" hidden novalidate>
<div class="steps"><span id="current" role="status"></span><progress max="5" value="1" aria-label="Estimate progress"></progress></div>
<section>${group("type", "What kind of property is it? (required)", ["House|home", "Condo|condo", "Business|office", "HOA community|community"])}
<p id="advice" role="status"></p>${work}<p>Choose all that apply. Both questions are required.</p></section>
<section hidden><h2>Describe the work</h2>
<label><span id="scopePrompt">Rooms, surfaces and condition (required)</span><input name="scope" required maxlength="250"></label>
${select("timeline", "Preferred timing", ["Flexible", "Within a month", "In one to three months", "Later this year"])}
<label>Notes and access details (optional)<textarea name="notes" maxlength="2000" rows="3"></textarea></label>
${emailOnly ? "<p>Attach any project photos in your email app after the review step.</p>" : '<label>Photos (optional)<input id="photos" type="file" multiple accept="image/jpeg,image/png,image/webp"></label><p>Up to 8 photos, 4 MB each. JPEG, PNG or WebP.</p><div id="uploads"></div>'}</section>
<section hidden><h2>Where is the property?</h2>${field("city", "City (required)", 'required autocomplete="address-level2" maxlength="100"')}${field("zip", "ZIP code (required)", 'inputmode="numeric" autocomplete="postal-code" required pattern="[0-9]{5}" maxlength="5"')}<p id="coverage" role="status"></p></section>
<section hidden><h2>Contact and next steps</h2>${group("request", "What would you prefer?", ["Callback|callback", "Request a visit|visit", "Check coverage|coverage"])}
${field("street", "Street address for the visit", 'autocomplete="street-address" maxlength="180"')}${field("preferredTime", "Preferred time, Pacific (optional)", 'maxlength="100"')}<p>Visits require confirmation. No time is reserved.</p>${contact}</section>
<section hidden><h2>Review your request</h2><div id="review"></div><p>Use Back to edit your answers. ${emailOnly ? "Open your email app, add any photos and send the message to info@wppaint.com." : hosted ? "Your visit will need a separate confirmation." : "Sending saves a local test request only."}</p></section>
${end}<button id="reset" type="button">Start over</button></form>${loader}</div>
<aside><h2>What happens next?</h2><p>We’ll review the surfaces, their condition and your timing. A walkthrough can be arranged separately.</p><p>Prefer to talk?</p>${phone}<p id="context"></p></aside></div>`;
