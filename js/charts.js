// Home charts: the six petal progress "flower" and the dotted daily study grid. Pure SVG and spans, no images.
import { h, svg } from "./dom.js";

// ---- flower: six rounded glass petals around a heart, lit by a blurred colour glow.
// Each petal has a soft colour blob near the heart, coloured by its score; the blobs blur into their
// neighbours, so the colour flows across petals like one aurora.
const rad = (deg) => (deg * Math.PI) / 180;
const pt = (p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
const R = 150;      // tip of a petal (outer edge)
const S = 122;      // where two petals stop sharing an edge (the shoulder)
const ROUND = [5, 22, 32, 32, 22];   // corner rounding: heart, shoulder, outer, outer, shoulder

// One petal pointing up: the heart, a shoulder on each 30 degree line, and a flat outer edge.
// Neighbours share the line from the heart to the shoulder; past it a small notch opens.
function petalPoints() {
  const sx = S * Math.sin(rad(30)), sy = -S * Math.cos(rad(30));
  const tx = sx * 0.86;   // the outer edge is a little narrower, so the petal reads as a soft hexagon
  return [[0, 0], [-sx, sy], [-tx, -R], [tx, -R], [sx, sy]];
}

// polygon with each corner cut by a curve, r units from the corner along both edges
function rounded(pts, radii) {
  const n = pts.length;
  const toward = (a, b, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l]; };
  const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  // two curves on one short edge may not overlap (that leaves spikes), so shrink them to fit
  const fit = (i, j) => Math.min(1, len(pts[i], pts[j]) / (radii[i] + radii[j]));
  let d = "";
  pts.forEach((p, i) => {
    const ip = (i + n - 1) % n, inx = (i + 1) % n;
    const a = toward(p, pts[ip], radii[i] * fit(ip, i)), b = toward(p, pts[inx], radii[i] * fit(i, inx));
    d += `${i ? "L" : "M"}${pt(a)}Q${pt(p)} ${pt(b)}`;
  });
  return `${d}Z`;
}

// petals: [{label, value (0..1) or null for "soon"}], six of them, clockwise from the top
export function flower(petals) {
  const d = rounded(petalPoints(), ROUND);
  const angles = petals.map((_, i) => i * 60);     // 0 = top, clockwise
  const soon = (i) => (petals[i].value == null ? " soon" : "");
  const seam = S - ROUND[1] * 0.8;   // seams stop where the rounded shoulders part
  const shoulder = [-seam * Math.sin(rad(30)), -seam * Math.cos(rad(30))];
  return svg("svg", { class: "flower", viewBox: "-165 -165 330 330", "aria-hidden": "true" },
    svg("defs", {},
      svg("clipPath", { id: "fl-clip" }, angles.map((a) => svg("path", { d, transform: `rotate(${a})` }))),
      svg("filter", { id: "fl-blur", x: "-165", y: "-165", width: "330", height: "330", filterUnits: "userSpaceOnUse" },
        svg("feGaussianBlur", { stdDeviation: "20" })),
      svg("linearGradient", { id: "fl-glass", x1: "0", y1: "1", x2: "0", y2: "0" },
        svg("stop", { offset: "0", class: "g0" }), svg("stop", { offset: "1", class: "g1" }))),
    svg("g", { class: "fl-base" }, angles.map((a, i) => svg("path", { class: `petal${soon(i)}`, d, transform: `rotate(${a})` }))),
    svg("g", { "clip-path": "url(#fl-clip)" },
      svg("g", { class: "fl-glow", filter: "url(#fl-blur)" },
        angles.map((a, i) => svg("circle", { class: `b b${i}${soon(i)}`, "data-i": i, transform: `rotate(${a})`, cx: 0, cy: -R * 0.4, r: 40 })))),
    svg("g", { class: "fl-edge" }, angles.map((a) => svg("path", { d, transform: `rotate(${a})` }))),
    svg("g", { class: "fl-seams" }, angles.map((a) => svg("line", { x1: 0, y1: 0, x2: shoulder[0].toFixed(2), y2: shoulder[1].toFixed(2), transform: `rotate(${a})` }))),
    angles.map((a, i) => {
      const r = R * (i === 0 ? 0.74 : i === 3 ? 0.62 : 0.66);
      const x = r * Math.sin(rad(a)), y = -r * Math.cos(rad(a));
      return svg("g", { class: `petal-text${soon(i)}`, transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` },
        svg("text", { class: "pv", y: "-2", "data-i": i }, ""),
        svg("text", { class: "pl", y: "15" }, petals[i].label));
    }),
    svg("circle", { class: "heart-bg", r: "19" }),
    svg("path", { class: "heart", d: "M0 6.6C-5.3 3-7.9 0-7.9-3.2A4 4 0 0 1 0-5.3a4 4 0 0 1 7.9 2.1C7.9 0 5.3 3 0 6.6z" }));
}

// Glow colour is a score scale sampled at the petal's value: low is red or pink, high is green.
// One gradient per theme, the same stops as --grad in css/app.css, so the flower matches the course bar.
// Light: red, orange, yellow, green. Dark: pink, purple, blue, cyan, green.
export const SCALE = {
  l: [[0, "#ff7d7d"], [0.28, "#f9a86a"], [0.52, "#f3d46c"], [0.78, "#a9e07c"], [1, "#6cd67e"]],
  d: [[0, "#f27c8e"], [0.36, "#b79be2"], [0.56, "#68b6f6"], [0.72, "#4fd6c8"], [1, "#5ee28a"]],
};
const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
// colour at value v (0..1) on a theme's scale, interpolated between the two stops around it
export function colorAt(v, theme = "l") {
  const stops = SCALE[theme];
  v = Math.max(0, Math.min(1, v));
  let i = 1;
  while (i < stops.length - 1 && v > stops[i][0]) i++;
  const [o0, c0] = stops[i - 1], [o1, c1] = stops[i];
  const t = Math.max(0, Math.min(1, (v - o0) / (o1 - o0)));
  const a = rgb(c0), b = rgb(c1);
  return `rgb(${a.map((x, k) => Math.round(x + (b[k] - x) * t)).join(" ")})`;
}

// every petal glows in the colour of its value; more progress also makes the glow a little bigger; "soon" petals stay grey
export function updateFlower(el, petals) {
  petals.forEach((p, i) => {
    el.querySelector(`.pv[data-i="${i}"]`).textContent = p.value == null ? "Soon" : `${Math.round(p.value * 100)}%`;
    const v = p.value == null ? 0 : Math.max(0, Math.min(1, p.value));
    const b = el.querySelector(`.b[data-i="${i}"]`);
    b.style.setProperty("--c-l", colorAt(v, "l"));   // CSS picks the light or dark one for the theme
    b.style.setProperty("--c-d", colorAt(v, "d"));
    b.setAttribute("r", (R * (0.34 + 0.08 * v)).toFixed(1));
    b.setAttribute("cy", (-R * 0.4).toFixed(1));
    b.style.opacity = p.value == null ? "0.15" : "0.85";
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
