// Playful touches: one place for the on and off settings of the fun extras.
//
//   fx.get("cat")         true when the feature should run now (the setting, the device and reduced motion)
//   fx.pref("cat")        the setting alone (what the switch shows)
//   fx.set("cat", false)  save a setting; every listener hears it at once
//   fx.onChange(fn)       fn(key) runs after a change (key is null when the device or motion setting changed)
//   fx.reset()            back to the defaults
//
// Saved in localStorage as "ap-fx" (JSON). Desktop with a mouse only for the animated ones, never with reduced motion.
// The greeting text may show anywhere (on touch screens as a quiet line on Home).
// URL overrides for one visit (read once, not saved; flipping that switch ends the override):
//   ?foot=both | shine | paw | none     the footer shine and paw
//   ?trail=on | off                     the paw trail
const KEY = "ap-fx";
export const DEFAULTS = { cat: true, greeting: true, footPaw: true, footShine: true, trail: true };
const ANIMATED = new Set(["cat", "footPaw", "footShine", "trail"]);

const desktop = matchMedia("(hover: hover) and (pointer: fine)");
const still = matchMedia("(prefers-reduced-motion: reduce)");
export const isTouch = () => matchMedia("(hover: none) and (pointer: coarse)").matches;

// ---- the visit's URL overrides ----
const q = new URLSearchParams(location.search);
const override = {};
const foot = { both: [true, true], shine: [true, false], paw: [false, true], none: [false, false] }[q.get("foot")];
if (foot) [override.footShine, override.footPaw] = foot;
const trail = { on: true, off: false }[q.get("trail")];
if (trail !== undefined) override.trail = trail;

// ---- saved settings (the old "ap-trail" key moves in once) ----
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) || {};
    const old = localStorage.getItem("ap-trail");
    if (old !== null) {
      localStorage.removeItem("ap-trail");
      const moved = { trail: old === "on" };
      localStorage.setItem(KEY, JSON.stringify(moved));
      return moved;
    }
  } catch { /* broken JSON: use the defaults */ }
  return {};
}
let saved = load();
const listeners = new Set();
const tell = (key) => listeners.forEach((fn) => fn(key));

export const fx = {
  pref: (key) => override[key] ?? saved[key] ?? DEFAULTS[key],
  get(key) {
    if (ANIMATED.has(key) && (!desktop.matches || still.matches)) return false;
    return fx.pref(key);
  },
  set(key, on) {
    delete override[key];
    saved = { ...saved, [key]: !!on };
    localStorage.setItem(KEY, JSON.stringify(saved));
    tell(key);
  },
  reset() {
    Object.keys(override).forEach((k) => delete override[k]);
    saved = {};
    localStorage.removeItem(KEY);
    tell(null);
  },
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};
desktop.addEventListener("change", () => tell(null));
still.addEventListener("change", () => tell(null));
