// The reaching cat paw in the sidebar footer band (desktop with a mouse only, motion allowed).
// A straight, slightly tapered arm grows out of the "Made by" block toward the mouse when it comes near the band,
// and the round paw, pointing along the arm, reaches the cursor tip with its toes and holds it while it moves,
// also over the block itself (then the paw sits on the block, in front of its text).
// Everything eases: the arm grows and shrinks over about 280 ms, the layer and the block colours fade. When the mouse is over the
// Share button, or leaves the band and a small margin, the arm pulls back into the block.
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
  // The arm is clipped to the zone minus the inside of the block, so it seems to come out of the block.
  // The paw is clipped to the zone only, so it can sit on the block when the cursor is there.
  const armClip = NS("path", { "clip-rule": "evenodd" });
  const zoneClip = NS("path");
  const inArm = { "clip-path": "url(#tug-clip-arm)" }, inZone = { "clip-path": "url(#tug-clip-zone)" };
  const ring = NS("rect", { class: "tug-ring", ...inArm });
  const armLine = NS("path", { class: "tug-arm-line", ...inArm });
  const armFill = NS("path", { class: "tug-arm-fill", ...inArm });
  const handLine = NS("g", { class: "tug-hand-line", ...inZone }, NS("g", {}, pawShape()));
  const handFill = NS("g", { class: "tug-hand-fill", ...inZone }, NS("g", {}, pawShape()));
  const handBeans = NS("g", { class: "tug-beans", ...inZone }, NS("g", {}, beans()));
  const paws = [handLine, handFill, handBeans].map((g) => g.firstChild);
  const layer = NS("svg", { class: "tug-layer", "aria-hidden": "true", focusable: "false" },
    NS("defs", {}, NS("clipPath", { id: "tug-clip-arm" }, armClip), NS("clipPath", { id: "tug-clip-zone" }, zoneClip)),
    ring, armLine, handLine, armFill, handFill, handBeans);
  document.body.append(layer);

  // p: the smoothed cursor point. t: reach progress 0 to 1 (linear in time), shown through an easing curve.
  let raf = 0, p = null, mouse = null, want = false, t = 0, last = 0, ang = null, curve = easeOut;

  const geo = () => {
    const b = band.getBoundingClientRect(), k = block.getBoundingClientRect(), s = share.getBoundingClientRect();
    return { b, k, s, a: [k.left + k.width / 2, k.top + k.height / 2], r: parseFloat(getComputedStyle(block).borderTopLeftRadius) || 12 };
  };
  // a rounded rectangle as a path, used to cut the block out of the arm clip
  const hole = (q, r) => `M${q.left + r} ${q.top}h${q.width - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${q.height - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}`
    + `h${-(q.width - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(q.height - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
  const inRect = (r, x, y, m = 0) => x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m;

  function hide() {
    cancelAnimationFrame(raf); raf = 0; p = null; ang = null; t = 0;
    layer.classList.remove("on", "grab");
    layer.style.opacity = "0";
    band.classList.remove("tug-out");
    if (band.classList.contains("paw-active")) {      // fully back: the shine may run again
      band.classList.remove("paw-active");
      band.dispatchEvent(new Event("pawend"));
    }
  }

  // switch curves (ease-out to grow, ease-in-out to shrink) without a jump: keep the shown value
  function setWant(w) {
    if (w === want) return;
    const shown = curve(t);
    want = w;
    curve = w ? easeOut : easeInOut;
    t = invert(curve, shown);
    band.classList.toggle("tug-out", w);   // the block colours fade in and out with CSS transitions
    if (w) band.classList.add("paw-active"); // from the first reach until fully back (the shine pauses)
    if (w || p) wake();
  }

  function draw(now) {
    raf = 0;
    const dt = last ? Math.min(50, now - last) : 16;
    last = now;
    t = Math.max(0, Math.min(1, t + (want ? dt : -dt) / GROW));
    if (!want && t === 0) { hide(); return; }          // fully back: stop the loop
    const e = curve(t);
    const { b, k, a, r } = geo();
    p = p || (mouse ? mouse.slice() : a.slice());
    if (mouse && want) { p[0] += (mouse[0] - p[0]) * 0.35; p[1] += (mouse[1] - p[1]) * 0.35; }
    const tip = [a[0] + (p[0] - a[0]) * e, a[1] + (p[1] - a[1]) * e];   // the toes come out of the block

    // the direction, from the middle of the block to the cursor, turns smoothly
    const dx = p[0] - a[0], dy = p[1] - a[1];
    if (Math.hypot(dx, dy) > 4) {
      const goal = Math.atan2(dx, -dy);
      ang = ang == null ? goal : ang + wrap(goal - ang) * 0.3;
    } else if (ang == null) ang = Math.PI / 2;
    const u = [Math.sin(ang), -Math.cos(ang)], n = [-u[1], u[0]];

    layer.classList.add("on");
    layer.style.opacity = String(Math.min(1, e * 1.6));
    layer.classList.toggle("grab", want && e > 0.97 && !!mouse && Math.hypot(mouse[0] - p[0], mouse[1] - p[1]) < 4);

    // zone: the band, and above it only as high as the paw needs (the arm stays in the band while the cursor is in it)
    const top = Math.max(b.top - M, Math.min(b.top, tip[1] - 30));
    const sr = side.getBoundingClientRect();                  // never draw outside the sidebar
    const zl = Math.max(b.left - M, sr.left), zr = Math.min(b.right + M, sr.right);
    const z = { x: zl, y: top, w: zr - zl, h: b.bottom - top };
    Object.assign(layer.style, { left: `${z.x}px`, top: `${z.y}px`, width: `${z.w}px`, height: `${z.h}px` });
    layer.setAttribute("viewBox", `${z.x} ${z.y} ${z.w} ${z.h}`);
    const zone = `M${z.x} ${z.y}h${z.w}v${z.h}h${-z.w}z`;
    zoneClip.setAttribute("d", zone);
    armClip.setAttribute("d", zone + hole(k, r));
    Object.entries({ x: k.left, y: k.top, width: k.width, height: k.height, rx: r }).forEach(([nm, v]) => ring.setAttribute(nm, v));

    // a straight, slightly tapered arm from the middle of the block into the paw; the paw grows a little as it comes out
    const sc = S * (0.75 + 0.25 * e);
    const back = (WRIST - TIPS[1]) * sc;
    const wrist = [tip[0] - u[0] * back, tip[1] - u[1] * back];
    const f = (q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`;
    const off = (q, h, s) => [q[0] + n[0] * h * s, q[1] + n[1] * h * s];
    const dArm = `M${f(off(a, ARM[0], 1))}L${f(off(wrist, ARM[1], 1))}L${f(off(wrist, ARM[1], -1))}L${f(off(a, ARM[0], -1))}Z`;
    armLine.setAttribute("d", dArm);
    armFill.setAttribute("d", dArm);
    const tr = `translate(${f(tip)}) rotate(${((ang * 180) / Math.PI).toFixed(1)}) scale(${sc.toFixed(3)}) translate(${-TIPS[0]} ${-TIPS[1]})`;
    paws.forEach((g) => g.setAttribute("transform", tr));
    raf = requestAnimationFrame(draw);
  }

  const wake = () => { if (!raf) { last = 0; raf = requestAnimationFrame(draw); } };
  const now = () => { want = false; hide(); };       // gone at once (reduced motion switched on)

  const ac = new AbortController(), on = { signal: ac.signal };
  side.addEventListener("pointermove", (e) => {
    if (!fine.matches || still.matches || e.pointerType !== "mouse" || document.querySelector("dialog[open]")) { setWant(false); return; }
    const { b, s } = geo();
    mouse = [e.clientX, e.clientY];
    // over Share the user wants to click it: pull back. Over the block the paw keeps holding.
    setWant(!inRect(s, e.clientX, e.clientY) && inRect(b, e.clientX, e.clientY, M));
  }, { passive: true, ...on });
  side.addEventListener("pointerleave", () => setWant(false), on);
  block.addEventListener("click", () => setWant(false), on);   // the About dialog opens
  addEventListener("blur", () => setWant(false), on);
  addEventListener("keydown", (e) => { if (e.key === "Escape") setWant(false); }, on);
  still.addEventListener("change", now, on);
  // turn the paw off (the Footer paw switch): stop listening and remove the layer
  return () => { ac.abort(); now(); layer.remove(); };
}

const GROW = 280;   // ms for the arm to grow or shrink fully
function easeOut(x) { return 1 - (1 - x) ** 3; }
function easeInOut(x) { return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; }
// the time point where a rising curve shows the value v
function invert(fn, v) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; if (fn(mid) < v) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));   // an angle difference in -PI to PI
