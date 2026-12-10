// Playful touches: the settings card on My profile (one switch per feature) and loading js/pawtrail.js when
// the trail is on. The settings live in js/fx.js; this file only shows them.
import { h } from "./dom.js";
import { icon } from "./views.js";
import { fx } from "./fx.js";

const PAW = "M12 12.5c3 0 5 2.3 5 4.3 0 1.5-1.1 2.4-2.4 2.4-1 0-1.6-.5-2.6-.5s-1.6.5-2.6.5C8.1 19.2 7 18.3 7 16.8c0-2 2-4.3 5-4.3z"
  + "M4.6 11a1.5 1.9 0 1 0 3 0 1.5 1.9 0 1 0-3 0M8.2 7a1.5 1.9 0 1 0 3 0 1.5 1.9 0 1 0-3 0"
  + "M12.8 7a1.5 1.9 0 1 0 3 0 1.5 1.9 0 1 0-3 0M16.4 11a1.5 1.9 0 1 0 3 0 1.5 1.9 0 1 0-3 0";

// ---- the paw trail: loaded only when it is on ----
let mod = null;
export async function applyTrail() {
  if (fx.get("trail")) {
    mod = mod || await import("./pawtrail.js");
    if (fx.get("trail")) mod.start();      // still on after the load
  } else if (mod) mod.stop();
}
fx.onChange((key) => { if (key === "trail" || key === null) applyTrail(); });

// ---- the card: a list of features, each with a label, a hint and a real switch ----
const FEATURES = [
  ["cat", "Cat friend", "A friendly cat peeks in with the greeting. Needs Greetings on."],
  ["greeting", "Greetings", "A short Arabic greeting once a day, and when you finish a unit or start a speech."],
  ["footPaw", "Footer paw", "A paw reaches out of the Made by box for your mouse."],
  ["footShine", "Footer shine", "A soft light sweeps over the footer now and then, until you open About."],
  ["trail", "Paw trail", "Little paw prints follow your mouse."],
];

export function playfulCard() {
  const row = ([key, label, hint]) => {
    const id = `fx-${key}`;
    const sw = h("button", { type: "button", role: "switch", id, class: "pf-switch", "data-fx": key, "aria-describedby": `${id}-hint` },
      h("span", { class: "pf-knob", "aria-hidden": "true" }));
    return h("li", { class: "pf-toggle" },
      h("div", { class: "pf-toggle-text" },
        h("label", { for: id, class: "pf-toggle-label" }, label),
        h("p", { id: `${id}-hint`, class: "card-sub" }, hint)),
      sw);
  };
  const list = h("ul", { class: "pf-fx-list" }, FEATURES.map(row));
  const reset = h("button", { type: "button", class: "pill ghost small pf-fx-reset" }, "Reset to defaults");
  const sync = () => list.querySelectorAll("[data-fx]").forEach((b) => b.setAttribute("aria-checked", String(fx.pref(b.dataset.fx))));
  sync();
  fx.onChange(sync);
  list.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fx]");
    if (b) fx.set(b.dataset.fx, b.getAttribute("aria-checked") !== "true");
  });
  reset.addEventListener("click", () => fx.reset());
  return h("section", { class: "card pf-play", "aria-labelledby": "pf-play-title" },
    h("div", { class: "pf-card-head" },
      h("span", { class: "tile t3", "aria-hidden": "true" }, icon(PAW, "fill-icon")),
      h("h3", { id: "pf-play-title" }, "Playful touches (desktop only)")),
    h("p", { class: "card-sub" }, "These are for computers with a mouse. They turn on or off at once."),
    list,
    h("div", { class: "pf-fx-foot" }, reset));
}
