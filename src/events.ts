type EventName =
  | "service_selected"
  | "estimator_started"
  | "estimator_completed"
  | "color_visualizer_started"
  | "color_saved"
  | "coverage_checked"
  | "estimate_form_started"
  | "estimate_step_completed"
  | "estimate_validation_error"
  | "phone_clicked"
  | "email_clicked"
  | "gallery_comparison_used";
declare global {
  interface Window {
    westPacificMetrics?: {
      consent: boolean;
      send: (detail: { event: EventName; path: string; step?: number }) => void;
    };
  }
}
// The host can supply an approved adapter. Nothing is loaded by default.
export function track(event: EventName, step?: number) {
  const adapter = window.westPacificMetrics;
  if (!adapter?.consent) return;
  const canonical = document.querySelector<HTMLLinkElement>(
    "link[rel=canonical]",
  );
  if (!canonical) return;
  try {
    adapter.send({ event, path: new URL(canonical.href).pathname, step });
  } catch {}
}
document.addEventListener("click", (e) => {
  const href = (e.target as Element)?.closest?.("a")?.getAttribute("href");
  if (href?.startsWith("tel:")) track("phone_clicked");
  if (href?.startsWith("mailto:")) track("email_clicked");
  if (href?.startsWith("/services/") && href !== "/services/")
    track("service_selected");
});
document
  .getElementById("inquiry")
  ?.addEventListener("input", () => track("estimate_form_started"), {
    once: true,
  });
document
  .getElementById("planner")
  ?.addEventListener("submit", () => track("estimator_started"), {
    once: true,
  });
document.getElementById("swatches")?.addEventListener("click", (e) => {
  if ((e.target as Element)?.closest?.("button:not(:disabled)"))
    track("color_visualizer_started");
});
document
  .getElementById("save")
  ?.addEventListener("click", () => track("color_saved"));
document
  .querySelector("#gallery #split")
  ?.addEventListener("input", () => track("gallery_comparison_used"), {
    once: true,
  });
