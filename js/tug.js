// The reaching cat paw in the sidebar footer band (desktop with a mouse only, motion allowed).
// A straight, slightly tapered arm grows out of the "Made by" block toward the mouse when it comes near the band,
// and the round paw, pointing along the arm, reaches the cursor tip with its toes and holds it while it moves. When the mouse is over the
// block or the Share button, or leaves the band and a small margin, the arm pulls back into the block.
// The arm may pass over Share on its way. The block, arm and paw share one outline and one fill,
// so they read as one shape. Decoration only: aria-hidden, no pointer events.
import { svg } from "./dom.js";
import { PAD, BEANS, BEAN_R } from "./pawshape.js";

const M = 50;          // the zone: the band plus this margin on the top, left and right
const S = 1.1;         // paw scale. The paw is drawn toes up in a 40 x 38 box (about 44px wide on screen)
const TIPS = [20, -3]; // a point just in front of the toes: it sits on the cursor tip, so the cursor stays visible
const WRIST = 30;      // where the arm ends inside the paw (y in the paw box)
const ARM = [11, 9];   // arm half widths in px: at the block, at the wrist (a slight taper toward the paw)
const NS = svg;

// four toe lobes (spread while reaching, a little closer while holding): x, y, r
const TOES = [[6.5, 14, 6.3], [15, 8, 6.8], [25, 8, 6.8], [33.5, 14, 6.3]];
// the paw silhouette: a round pad with a scalloped top made by the four toe lobes
const pawShape = () => NS("g", { class: "tug-squish" },
  NS("ellipse", { cx: 20, cy: 24, rx: 17, ry: 14 }),
  TOES.map(([x, y, r], i) => NS("circle", { class: `tug-toe t${i}`, cx: x, cy: y, r })));
// the beans: four oval toe beans in an arc and one trefoil main pad
const beans = () => NS("g", { class: "tug-squish" },
  NS("path", { d: PAD }),
  BEANS.map(([x, y, a], i) => NS("g", { class: `tug-toe t${i}` },
    NS("ellipse", { cx: x, cy: y, rx: BEAN_R[0], ry: BEAN_R[1], transform: `rotate(${a} ${x} ${y})` }))));

export function tug(band, block, share) {
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const side = band.closest("#sidebar") || band;

  // one fixed layer over the zone: outlines first, fills on top, so the shapes merge with no seams.
  // It is clipped to the zone minus the inside of the block, so the arm seems to come from behind the block.
  const clipPath = NS("path", { "clip-rule": "evenodd" });
  const ring = NS("rect", { class: "tug-ring" });
  const armLine = NS("path", { class: "tug-arm-line" });
  const armFill = NS("path", { class: "tug-arm-fill" });
  const handLine = NS("g", { class: "tug-hand-line" }, pawShape());
  const handFill = NS("g", { class: "tug-hand-fill" }, pawShape());
  const handBeans = NS("g", { class: "tug-beans" }, beans());
  const layer = NS("svg", { class: "tug-layer", "aria-hidden": "true", focusable: "false" },
    NS("defs", {}, NS("clipPath", { id: "tug-clip" }, clipPath)),
    NS("g", { class: "tug-shift", "clip-path": "url(#tug-clip)" }, ring, armLine, handLine, armFill, handFill, handBeans));
  document.body.append(layer);

  let raf = 0, p = null, mouse = null, want = false;

  const geo = () => {
    const b = band.getBoundingClientRect(), k = block.getBoundingClientRect(), s = share.getBoundingClientRect();
    return { b, k, s, a: [k.left + k.width / 2, k.top + k.height / 2], r: parseFloat(getComputedStyle(block).borderTopLeftRadius) || 12 };
  };
  // a rounded rectangle as a path, used to cut the block out of the clip
  const hole = (q, r) => `M${q.left + r} ${q.top}h${q.width - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${q.height - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}`
    + `h${-(q.width - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(q.height - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
  const inRect = (r, x, y, m = 0) => x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m;

  function hide() {
    cancelAnimationFrame(raf); raf = 0; p = null;
    layer.classList.remove("on", "grab");
    band.classList.remove("tug-out");
  }

  function draw() {
    raf = 0;
    const { b, k, a, r } = geo();
    const target = want && mouse ? mouse : a;          // the toe tips reach the cursor tip
    p = p || a.slice();
    p[0] += (target[0] - p[0]) * 0.24;
    p[1] += (target[1] - p[1]) * 0.24;
    const d = Math.hypot(p[0] - a[0], p[1] - a[1]);
    if (!want && d < 1) { hide(); return; }          // fully back: stop the loop
    const out = d > 8;
    layer.classList.toggle("on", out);
    band.classList.toggle("tug-out", out);
    layer.classList.toggle("grab", want && !!mouse && Math.hypot(target[0] - p[0], target[1] - p[1]) < 4);

    // zone: the band, and above it only as high as the paw needs (the arm stays in the band while the cursor is in it)
    const top = Math.max(b.top - M, Math.min(b.top, p[1] - 30));
    const sr = side.getBoundingClientRect();                  // never draw outside the sidebar
    const zl = Math.max(b.left - M, sr.left), zr = Math.min(b.right + M, sr.right);
    const z = { x: zl, y: top, w: zr - zl, h: b.bottom - top };
    Object.assign(layer.style, { left: `${z.x}px`, top: `${z.y}px`, width: `${z.w}px`, height: `${z.h}px` });
    layer.setAttribute("viewBox", `${z.x} ${z.y} ${z.w} ${z.h}`);
    // cut out the block, so the arm seems to come straight out of it. The arm may pass over Share.
    clipPath.setAttribute("d", `M${z.x} ${z.y}h${z.w}v${z.h}h${-z.w}z` + hole(k, r));
    Object.entries({ x: k.left, y: k.top, width: k.width, height: k.height, rx: r }).forEach(([n, v]) => ring.setAttribute(n, v));

    // a straight, slightly tapered arm from the middle of the block (it shows from the block edge on) into the
    // paw; the paw points along the arm, the cursor tip just in front of its toes
    const dx = p[0] - a[0], dy = p[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const u = [dx / len, dy / len], n = [-u[1], u[0]];
    const ang = (Math.atan2(u[0], -u[1]) * 180) / Math.PI;   // 0 = toes up
    const back = (WRIST - TIPS[1]) * S;
    const wrist = [p[0] - u[0] * back, p[1] - u[1] * back];
    const f = (q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
    const off = (q, h, k) => [q[0] + n[0] * h * k, q[1] + n[1] * h * k];
    const dArm = `M${f(off(a, ARM[0], 1))}L${f(off(wrist, ARM[1], 1))}L${f(off(wrist, ARM[1], -1))}L${f(off(a, ARM[0], -1))}Z`;
    armLine.setAttribute("d", dArm);
    armFill.setAttribute("d", dArm);
    const t = `translate(${f(p)}) rotate(${ang.toFixed(1)}) scale(${S}) translate(${-TIPS[0]} ${-TIPS[1]})`;
    [handLine, handFill, handBeans].forEach((g) => g.setAttribute("transform", t));
    raf = requestAnimationFrame(draw);
  }

  const wake = () => { if (!raf) raf = requestAnimationFrame(draw); };
  const now = () => { want = false; hide(); };       // pull back at once

  side.addEventListener("pointermove", (e) => {
    if (!fine.matches || still.matches || e.pointerType !== "mouse" || document.querySelector("dialog[open]")) { if (p) now(); return; }
    const { b, k, s } = geo();
    mouse = [e.clientX, e.clientY];
    // over the block or the Share button the user wants to click: pull back at once
    if (inRect(k, e.clientX, e.clientY) || inRect(s, e.clientX, e.clientY)) { if (p) now(); else want = false; return; }
    want = inRect(b, e.clientX, e.clientY, M);        // reach when the mouse is near the band
    if (want || p) wake();
  }, { passive: true });
  side.addEventListener("pointerleave", () => { want = false; if (p) wake(); });
  block.addEventListener("click", now);              // the About dialog opens
  addEventListener("blur", now);
  addEventListener("keydown", (e) => { if (e.key === "Escape") now(); });
  still.addEventListener("change", now);
}
