export type EventName =
  | "service_selected"
  | "estimator_started"
  | "estimator_completed"
  | "color_visualizer_started"
  | "color_saved"
  | "coverage_checked"
  | "estimate_form_started"
  | "estimate_validation_error"
  | "estimate_accepted"
  | "callback_accepted"
  | "phone_clicked"
  | "email_clicked"
  | "tool_handoff"
  | "gallery_comparison_used";

export type MetricDetail = {
  event: EventName;
  path: string;
  category?: string;
};

declare global {
  interface Window {
    westPacificMetrics?: {
      consent: boolean;
      send: (detail: MetricDetail) => void;
    };
  }
}

// The host can supply an approved adapter. Nothing is loaded by default.
export function track(event: EventName, category?: string) {
  const adapter = window.westPacificMetrics;
  if (!adapter?.consent) return;
  const canonical = document.querySelector<HTMLLinkElement>(
    "link[rel=canonical]",
  );
  if (!canonical) return;
  try {
    const detail: MetricDetail = {
      event,
      path: new URL(canonical.href).pathname,
    };
    if (category && /^[a-z0-9_-]{1,40}$/i.test(category)) {
      detail.category = category;
    }
    adapter.send(detail);
  } catch {}
}

document.addEventListener("click", (e) => {
  const link = (e.target as Element)?.closest?.("a");
  const href = link?.getAttribute("href");
  if (!href) return;
  if (href.startsWith("tel:")) track("phone_clicked");
  if (href.startsWith("mailto:")) track("email_clicked");
  if (href.startsWith("/services/") && href !== "/services/")
    track("service_selected");
  if (link?.id === "transfer" || href === "/free-estimate/?from=planner")
    track("tool_handoff");
});

const inquiry = document.getElementById("inquiry");
if (inquiry) {
  let started = false;
  const onStart = () => {
    if (started) return;
    started = true;
    track("estimate_form_started");
  };
  inquiry.addEventListener("input", onStart, { once: true });
  inquiry.addEventListener("change", onStart, { once: true });
}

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
