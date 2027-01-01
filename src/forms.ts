import { esc, phone, icon } from "./layout.js";

const hosted = process.argv.includes("--hosted");
const mode = hosted ? "online" : "local";

export const field = (name: string, label: string, options = "") =>
  `<label>${esc(label)}<input name="${esc(name)}" ${options}></label>`;

export function select(name: string, label: string, options: string[]) {
  return `<label>${esc(label)}<select name="${esc(name)}">${options.map((x) => `<option>${esc(x)}</option>`).join("")}</select></label>`;
}

const workChoices = [
  "Interior",
  "Exterior",
  "Cabinets",
  "Staining",
  "Repairs",
  "Other / not sure",
]
  .map(
    (label) =>
      `<label><input type="checkbox" name="work" value="${esc(label)}"><span>${esc(label)}</span></label>`,
  )
  .join("");

const honeypot =
  '<label hidden>Leave blank<input tabindex="-1" name="website" autocomplete="off"></label>';

export const loader =
  '<script type="module" src="/form.js"></script><noscript><p class="noscript-note">JavaScript is needed to submit online. Call <a href="tel:+17604213216">(760) 421-3216</a> or email <a href="mailto:info@wppaint.com">info@wppaint.com</a> instead.</p></noscript>';

export const quick = `<section class="quick">
<h2>Request a callback</h2>
<p class="form-intro">Leave your number and we’ll call you back to discuss your project.</p>
<form class="entry" id="inquiry" method="post" data-mode="${mode}" data-quick="yes" novalidate>
<div class="field-group">${field("name", "Your name", 'autocomplete="name" required maxlength="100"')}</div>
<div class="field-group">${field("phone", "Phone number", 'type="tel" autocomplete="tel" required maxlength="35"')}</div>
<div class="field-group"><label>Notes (optional)<textarea name="notes" rows="3" maxlength="2000" placeholder="Best time to call or anything we should know."></textarea></label><p id="notes-count" class="field-hint" role="status" hidden></p></div>
${honeypot}
<div class="consent-block">
<label class="agree"><input type="checkbox" name="consent" required><span>You may contact me about this callback request.</span></label>
<p class="privacy-note">${hosted ? "We use these details only to return your call." : "Private preview. Use test information only."} <a href="/privacy-policy/" target="_blank" rel="noopener">Privacy policy</a></p>
</div>
<p id="problem" class="form-problem" role="alert" tabindex="-1"></p>
<p id="notice" class="form-status" role="status"></p>
<div class="buttons form-actions">
<button class="cta" id="submit" type="submit"><span class="cta-label">Request a callback</span> ${icon("arrow")}</button>
<div class="direct-alt"><span>Prefer email?</span> <a href="mailto:info@wppaint.com">info@wppaint.com</a></div>
</div>
</form>
${loader}
</section>`;

export const estimate = `<div class="wrap form-layout">
<div class="form-column">
<h1>Get a free painting estimate</h1>
<p class="form-intro">Tell us what needs painting and how to reach you. We’ll follow up to discuss your project.</p>
<div id="context-bar" class="context-bar" hidden>
<div class="context-copy"><span class="context-label">Included from your page</span><p id="context"></p></div>
<button type="button" id="clear-context" class="context-remove">Remove</button>
</div>
<form id="inquiry" class="entry" method="post" data-mode="${mode}" novalidate>
<fieldset class="service-group"><legend>What needs painting?</legend><div class="choices">${workChoices}</div></fieldset>
<div class="field-group">${field("name", "Your name", 'autocomplete="name" required maxlength="100"')}</div>
<fieldset class="reach-group"><legend>How should we reach you?</legend><div class="choices reach-choices"><label><input type="radio" name="contactMethod" value="phone" checked><span>Phone</span></label><label><input type="radio" name="contactMethod" value="email"><span>Email</span></label></div></fieldset>
<div class="field-group contact-input">
<label data-contact="phone">Phone number<input name="phone" type="tel" autocomplete="tel" required maxlength="35"></label>
<label data-contact="email" hidden>Email address<input name="email" type="email" autocomplete="email" maxlength="254"></label>
</div>
<div class="field-group location-field">${field("location", "City or ZIP (optional)", 'autocomplete="postal-code" maxlength="120"')}<p id="coverage" class="field-status" role="status"></p></div>
<div class="field-group"><label>Project notes (optional)<textarea name="notes" rows="3" maxlength="2000" placeholder="Rooms, timing or anything we should know."></textarea></label><p id="notes-count" class="field-hint" role="status" hidden></p></div>
${honeypot}
<div class="consent-block">
<label class="agree"><input type="checkbox" name="consent" required><span>You may contact me about this estimate request.</span></label>
<p class="privacy-note">${hosted ? "We use your details only to respond to this estimate request." : "Private preview. Use test information only."} <a href="/privacy-policy/" target="_blank" rel="noopener">Privacy policy</a></p>
</div>
<p id="problem" class="form-problem" role="alert" tabindex="-1"></p>
<p id="notice" class="form-status" role="status"></p>
<div class="buttons form-actions">
<button class="cta" id="submit" type="submit"><span class="cta-label">Request my free estimate</span> ${icon("arrow")}</button>
<div class="direct-alt"><span>Or call</span> ${phone}</div>
</div>
</form>
${loader}
</div>
<aside class="form-aside" aria-label="What happens next">
<h2>What happens next?</h2>
<p>We review what you want painted and follow up to talk through surfaces, prep work, and timing.</p>
<p>When a walkthrough makes sense, we arrange a visit separately before preparing a written scope.</p>
<div class="aside-contact"><p class="aside-label">Prefer to talk now?</p>${phone}</div>
<p class="aside-proof">CSLB #1134028 · Licensed in Vista &amp; North County San Diego</p>
</aside>
</div>`;
