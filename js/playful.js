// Playful touches: the paw trail switch (a small card on My profile) and loading js/pawtrail.js when it is on.
// PAW_TRAIL is the default. The user's choice is saved as "ap-trail" (on / off).
// ?trail=on or ?trail=off overrides both for this visit (read once, not saved) until the user flips the switch.
// Desktop with a mouse only, and never with reduced motion.
import { h } from "./dom.js";
import { icon } from "./views.js";

export const PAW_TRAIL = true;
const KEY = "ap-trail";
const PAW = "M12 12.5c3 0 5 2.3 5 4.3 0 1.5-1.1 2.4-2.4 2.4-1 0-1.6-.5-2.6-.5s-1.6.5-2.6.5C8.1 19.2 7 18.3 7 16.8c0-2 2-4.3 5-4.3z"
  + "M4.6 11a1.5 1.9 0 1 0 3 0 1.5 1.9 0 1 0-3 0M8.2 7a1.5 1.9 0 1 0 3 0 1.5 1.9 0 1 0-3 0"
  + "M12.8 7a1.5 1.9 0 1 0 3 0 1.5 1.9 0 1 0-3 0M16.4 11a1.5 1.9 0 1 0 3 0 1.5 1.9 0 1 0-3 0";

let override = { on: true, off: false }[new URLSearchParams(location.search).get("trail")] ?? null;
const fine = matchMedia("(hover: hover) and (pointer: fine)");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const saved = () => ({ on: true, off: false }[localStorage.getItem(KEY)] ?? PAW_TRAIL);
export const trailOn = () => override ?? saved();

let mod = null;
export async function applyTrail() {
  if (trailOn() && fine.matches && !still.matches) {
    mod = mod || await import("./pawtrail.js");
    mod.start();
  } else if (mod) mod.stop();
}
fine.addEventListener("change", applyTrail);
still.addEventListener("change", applyTrail);

// the card: one row with a label, a hint and a real switch button. Self-contained, easy to move.
export function playfulCard() {
  const sw = h("button", {
    type: "button", role: "switch", id: "pf-trail", class: "pf-switch",
    "aria-checked": String(trailOn()), "aria-describedby": "pf-trail-hint",
  }, h("span", { class: "pf-knob", "aria-hidden": "true" }));
  sw.addEventListener("click", () => {
    const on = sw.getAttribute("aria-checked") !== "true";
    sw.setAttribute("aria-checked", String(on));
    localStorage.setItem(KEY, on ? "on" : "off");
    override = null;
    applyTrail();
  });
  return h("section", { class: "card pf-play", "aria-labelledby": "pf-play-title" },
    h("div", { class: "pf-card-head" },
      h("span", { class: "tile t3", "aria-hidden": "true" }, icon(PAW, "fill-icon")),
      h("h3", { id: "pf-play-title" }, "Playful touches")),
    h("div", { class: "pf-toggle" },
      h("div", { class: "pf-toggle-text" },
        h("label", { for: "pf-trail", class: "pf-toggle-label" }, "Paw trail"),
        h("p", { id: "pf-trail-hint", class: "card-sub" }, "Little paw prints follow your mouse. On a computer only.")),
      sw));
}
