// Paw trail: soft pink paw prints follow the mouse, left and right in turn, facing the way it moves,
// and fade away. Desktop mouse only. One canvas over the page, no pointer events.
// The frame loop runs only while prints are alive (0 frames when the mouse rests).
// Turned on and off by js/playful.js.
import { PAD, BEANS, BEAN_R } from "./pawshape.js";

const STEP = 44;      // px of mouse travel between two prints
const SIDE = 9;       // px to the left or right of the path
const SIZE = 0.52;    // the paw box is 40 wide: a print is about 16px across its beans
const LIFE = 1300;    // ms until a print is gone
const ALPHA = 0.6;    // start opacity (the --trail-alpha token can change it: stronger on dark)
const MAX = 24;       // live prints at most
const QUIET = "input, textarea, select, [contenteditable], [contenteditable] *";

const still = matchMedia("(prefers-reduced-motion: reduce)");
const pad = new Path2D(PAD);
let canvas = null, ctx = null, raf = 0, prints = [], from = null, walked = 0, left = true;

function fit() {
  const r = devicePixelRatio || 1;
  canvas.width = Math.round(innerWidth * r);
  canvas.height = Math.round(innerHeight * r);
  ctx.setTransform(r, 0, 0, r, 0, 0);
}

// one print: x, y on screen, ang in radians (0 = toes up)
function paw(p, k) {
  const grow = SIZE * (1 - 0.25 * k);
  ctx.save();
  ctx.globalAlpha = p.alpha * (1 - k) * (1 - k * 0.3);
  ctx.fillStyle = p.color;
  ctx.translate(p.x, p.y);
  ctx.rotate(p.ang);
  ctx.scale(grow, grow);
  ctx.translate(-20, -21);
  ctx.fill(pad);
  for (const [x, y, a] of BEANS) {
    ctx.beginPath();
    ctx.ellipse(x, y, BEAN_R[0], BEAN_R[1], (a * Math.PI) / 180, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function frame(t) {
  raf = 0;
  ctx.clearRect(0, 0, innerWidth, innerHeight);
  prints = prints.filter((p) => t - p.born < LIFE);
  for (const p of prints) paw(p, Math.max(0, t - p.born) / LIFE);
  if (prints.length) raf = requestAnimationFrame(frame);   // nothing alive: the loop stops
}

// no prints over text fields, in a dialog, or where the footer paw is out
function quiet(e) {
  if (e.buttons || document.querySelector("dialog[open]")) return true;
  if (e.target instanceof Element && e.target.closest(QUIET)) return true;
  const tug = document.querySelector(".tug-layer.on");
  if (tug) {
    const r = tug.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return true;
  }
  return false;
}

// the print colour and opacity come from the theme tokens (css/about.css)
function look() {
  const css = getComputedStyle(document.documentElement);
  return { color: css.getPropertyValue("--tug-bean").trim() || "#f39a8d", alpha: parseFloat(css.getPropertyValue("--trail-alpha")) || ALPHA };
}

function move(e) {
  if (e.pointerType !== "mouse" || still.matches || document.hidden) return;
  const x = e.clientX, y = e.clientY;
  if (!from) { from = [x, y]; return; }
  walked = Math.hypot(x - from[0], y - from[1]);
  if (walked < STEP) return;
  const ux = (x - from[0]) / walked, uy = (y - from[1]) / walked;
  from = [x, y];
  if (quiet(e)) return;
  const s = left ? -SIDE : SIDE;                  // left and right of the path, in turn
  left = !left;
  prints.push({
    x: x - uy * s, y: y + ux * s,
    ang: Math.atan2(ux, -uy),                     // toes point the way the mouse moves
    born: performance.now(),
    ...look(),
  });
  if (prints.length > MAX) prints.shift();
  if (!raf) raf = requestAnimationFrame(frame);
}

function rest() {                                  // tab hidden or the mouse left the window
  cancelAnimationFrame(raf); raf = 0; prints = []; from = null;
  if (ctx) ctx.clearRect(0, 0, innerWidth, innerHeight);
}
const onHide = () => { if (document.hidden) rest(); };

export function start() {
  if (canvas) return;
  canvas = document.createElement("canvas");
  canvas.className = "paw-trail";
  canvas.setAttribute("aria-hidden", "true");
  ctx = canvas.getContext("2d");
  document.body.append(canvas);
  fit();
  addEventListener("resize", fit);
  addEventListener("pointermove", move, { passive: true });
  document.addEventListener("mouseleave", rest);
  document.addEventListener("visibilitychange", onHide);
}

export function stop() {
  if (!canvas) return;
  rest();
  removeEventListener("resize", fit);
  removeEventListener("pointermove", move);
  document.removeEventListener("mouseleave", rest);
  document.removeEventListener("visibilitychange", onHide);
  canvas.remove();
  canvas = ctx = null;
}
