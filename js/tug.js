// A playful tug in the sidebar footer band. When the mouse enters the band, a small hand slides in from
// the side of the band, grabs a drawn cursor (the real one is hidden for a moment, since a page cannot move it),
// pulls it to the name, lets go and slides back. About 1.4 s, once per entry, then a cooldown.
// Only with a fine pointer and motion allowed. A click, a key, leaving the band or a big mouse move ends it at once.
// The hand and the cursor are decoration: aria-hidden, no pointer events, clipped inside the band.
import { svg } from "./dom.js";

const rect = (x, y, w, hh, rx, cls) => svg("rect", { x, y, width: w, height: hh, rx, class: cls });
const parts = (k) => svg("g", { class: k ? "tug-fill" : "tug-line" },
  rect(6, 5, 4.2, 15, 2.1, "tug-finger"), rect(10.6, 1.5, 4.2, 18, 2.1, "tug-finger"),
  rect(15.2, 2.5, 4.2, 17, 2.1, "tug-finger"), rect(19.8, 6, 4, 14, 2, "tug-finger"),
  svg("rect", { x: 1.5, y: 15, width: 4.2, height: 11, rx: 2.1, transform: "rotate(-32 3.6 20.5)" }),
  rect(5.6, 14, 18.4, 22, 6.5));
const TIP = [14, 2];   // fingertips, in px of the 30 x 36 hand
const ARROW = "M1 1v15.5l4-3.8 2.6 5.8 2.6-1.2-2.5-5.6H13z";

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export function tug(band, nameEl) {
  const hand = svg("svg", { class: "tug-hand", viewBox: "0 0 28 34", width: 30, height: 36 }, parts(0), parts(1));
  const cur = svg("svg", { class: "tug-cur", viewBox: "0 0 14 20", width: 14, height: 20 }, svg("path", { d: ARROW }));
  const wrap = document.createElement("span");
  wrap.className = "tug-wrap";
  wrap.setAttribute("aria-hidden", "true");
  wrap.append(cur, hand);
  band.append(wrap);

  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let raf = 0, run = null, until = 0;

  const place = (el, p, off, rot = 0) => { el.style.transform = `translate(${(p[0] - off[0]).toFixed(1)}px, ${(p[1] - off[1]).toFixed(1)}px) rotate(${rot}deg)`; };
  // the hand waits just outside the band, on the side of the name the cursor is on, so it slides in sideways
  const home = (side = "left", y) => { const b = band.getBoundingClientRect(); return [side === "left" ? -46 : b.width + 46, y ?? b.height / 2]; };

  function stop() {
    cancelAnimationFrame(raf);
    raf = 0; run = null;
    band.classList.remove("tugging", "tug-grab", "tug-cur-on");
    place(hand, home(), TIP, 90);
    until = performance.now() + 3000;   // cooldown, so small moves in and out do not replay it
  }

  function frame(now) {
    const k = now - run.at;
    const { s, grip: g, c, t, rot } = run;
    const off = [t[0] - c[0], t[1] - c[1]];
    if (k < 450) {                                   // 1. slide out to the cursor
      place(hand, lerp(s, g, ease(k / 450)), TIP, rot);
    } else if (k < 650) {                            // 2. grab it
      band.classList.add("tug-grab");
      place(hand, g, TIP, rot);
    } else if (k < 1100) {                           // 3. pull it to the name
      const p = ease((k - 650) / 450);
      place(cur, [c[0] + off[0] * p, c[1] + off[1] * p], [1, 1]);
      place(hand, [g[0] + off[0] * p, g[1] + off[1] * p], TIP, rot);
    } else if (k < 1450) {                           // 4. let go: the real cursor is back, the hand slides away
      band.classList.remove("tug-grab", "tug-cur-on", "tugging");
      const from = [g[0] + off[0], g[1] + off[1]];
      place(hand, lerp(from, [s[0], from[1]], ease((k - 1100) / 350)), TIP, rot);
    } else { stop(); return; }
    raf = requestAnimationFrame(frame);
  }

  function play(e) {
    if (!fine.matches || still.matches || raf || performance.now() < until) return;
    const b = band.getBoundingClientRect();
    const n = nameEl.getBoundingClientRect();
    const c = [e.clientX - b.left, e.clientY - b.top];                   // where the cursor is
    const t = [n.right - b.left + 8, n.top - b.top + n.height / 2 - 8];   // just after the name
    const side = c[0] < n.left - b.left + n.width / 2 ? "left" : "right";
    const dir = side === "left" ? 1 : -1;                                  // the hand points toward the cursor
    const gy = Math.max(16, Math.min(b.height - 16, c[1] + 8));          // keep the whole hand inside the band
    const grip = [c[0] + dir * 10, gy];                                    // palm over the arrow, fingers past it
    run = { c, t, s: home(side, gy), grip, rot: dir * 90, at: performance.now(), x: e.clientX, y: e.clientY };
    band.classList.add("tugging", "tug-cur-on");
    place(cur, c, [1, 1]);
    raf = requestAnimationFrame(frame);
  }

  place(hand, home(), TIP, 90);
  band.addEventListener("pointerenter", play);
  band.addEventListener("pointerleave", () => raf && stop());
  band.addEventListener("pointerdown", () => raf && stop(), true);
  band.addEventListener("pointermove", (e) => { if (raf && run && Math.hypot(e.clientX - run.x, e.clientY - run.y) > 60) stop(); });
  addEventListener("keydown", () => raf && stop());
}
