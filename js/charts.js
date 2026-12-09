// Home charts: the six petal progress "flower" and the dotted daily study grid. Pure SVG and spans, no images.
import { h, svg } from "./dom.js";

// ---- flower: six equal rounded petals around a heart. A petal's colour gets stronger as its area fills up ----
const polar = (r, deg) => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)];
const pt = (p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
const R = 150;   // outer radius
const GAP = 7;   // even gap between petals
const RC = 26;   // outer corner rounding
const RA = 8;    // rounding at the centre tip

// One petal pointing right (angle 0). The others are the same path, rotated.
// Sides run parallel to the 30 degree rays, moved in by half the gap; the outer edge is an arc.
function petalPath() {
  const u = [Math.cos(Math.PI / 6), -Math.sin(Math.PI / 6)];       // upper side direction
  const n = [Math.sin(Math.PI / 6), Math.cos(Math.PI / 6)];        // its inward normal
  const side = (t, sign) => [t * u[0] + (GAP / 2) * n[0], sign * (t * u[1] + (GAP / 2) * n[1])];
  const tTip = (GAP / 2) / Math.tan(Math.PI / 6);                  // where the two sides meet
  const tOut = Math.sqrt(R * R - (GAP / 2) ** 2);                  // where a side meets the arc
  const tip = side(tTip, 1);
  const corner = side(tOut, 1);
  const cAng = Math.atan2(corner[1], corner[0]) + RC / R;          // arc point next to the corner
  const arcA = [R * Math.cos(cAng), R * Math.sin(cAng)];
  const arcB = [arcA[0], -arcA[1]];
  return `M${pt(side(tTip + RA, -1))}Q${pt(tip)} ${pt(side(tTip + RA, 1))}`
    + `L${pt(side(tOut - RC, 1))}Q${pt(corner)} ${pt(arcA)}`
    + `A${R} ${R} 0 0 1 ${pt(arcB)}`
    + `Q${pt([corner[0], -corner[1]])} ${pt(side(tOut - RC, -1))}Z`;
}

// petals: [{label, value (0..1) or null for "soon"}], six of them, clockwise from the top
export function flower(petals) {
  const d = petalPath();
  const angles = petals.map((_, i) => -90 + i * 60);
  return svg("svg", { class: "flower", viewBox: "-160 -160 320 320", "aria-hidden": "true" },
    svg("defs", {}, petals.map((p, i) => svg("radialGradient", { id: `petal-${i}`, gradientUnits: "userSpaceOnUse", cx: R * 0.6, cy: 0, r: R * 0.72 },
      [0, 0.6, 1].map((o) => svg("stop", { offset: o, class: `c${p.value == null ? "s" : i}` }))))),
    angles.map((a, i) => svg("g", { class: `petal${petals[i].value == null ? " soon" : ""}`, transform: `rotate(${a})` },
      svg("path", { class: "petal-base", d }),
      svg("path", { class: "petal-fill", d, fill: `url(#petal-${i})`, "data-i": i }))),
    angles.map((a, i) => {
      const [x, y] = polar(R * 0.6, a);
      return svg("g", { class: `petal-text${petals[i].value == null ? " soon" : ""}`, transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` },
        svg("text", { class: "pv", y: "0", "data-i": i }, ""),
        svg("text", { class: "pl", y: "19" }, petals[i].label));
    }),
    svg("circle", { class: "heart-bg", r: "21" }),
    svg("path", { class: "heart", d: "M0 7.5C-6 3.4-9 0-9-3.6A4.6 4.6 0 0 1 0-6a4.6 4.6 0 0 1 9 2.4C9 0 6 3.4 0 7.5z" }));
}

// stronger colour for more progress; "soon" petals stay calm and dim
export function updateFlower(el, petals) {
  petals.forEach((p, i) => {
    el.querySelector(`.pv[data-i="${i}"]`).textContent = p.value == null ? "Soon" : `${Math.round(p.value * 100)}%`;
    const strength = p.value == null ? 0.22 : 0.45 + 0.55 * p.value;
    [1, 0.6, 0.25].forEach((k, j) => {
      el.querySelectorAll(`#petal-${i} stop`)[j].setAttribute("stop-opacity", (strength * k).toFixed(2));
    });
  });
}

// ---- daily study activity: three months of dots, Monday first ----
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function activity(days) {
  const today = new Date();
  const months = [2, 1, 0].map((back) => new Date(today.getFullYear(), today.getMonth() - back, 1));
  let count = 0;
  const blocks = months.map((first) => {
    const y = first.getFullYear(), m = first.getMonth();
    const len = new Date(y, m + 1, 0).getDate();
    const pad = (first.getDay() + 6) % 7;   // Monday = 0
    const dots = [];
    for (let i = 0; i < pad; i++) dots.push(h("span", { class: "dot pad" }));
    for (let d = 1; d <= len; d++) {
      const date = new Date(y, m, d);
      const on = days.has(dayKey(date));
      if (on) count++;
      dots.push(h("span", { class: `dot${on ? " on" : ""}${date > today ? " future" : ""}` }));
    }
    return h("div", { class: "month" }, h("p", { class: "month-name" }, MONTHS[m]), h("div", { class: "dots", "aria-hidden": "true" }, dots));
  });
  return { el: h("div", { class: "months" }, blocks), count };
}

// days in a row, ending today (or yesterday, so the streak is not lost before you study today)
export function streak(days) {
  const d = new Date();
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
