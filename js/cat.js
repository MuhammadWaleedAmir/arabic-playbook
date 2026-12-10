// The cat friend and the greeting on the Home header.
// The greeting (js/greetings.js) replaces the السَّلَامُ عَلَيْكُمْ line at the top right of Home. On a desktop with a mouse
// the cat peeks in from the right edge of the screen beside it, waves, idles, and tucks away after a while,
// leaving an ear tip that comes back on hover. A click makes it wiggle and say the next line.
// The art is in js/catart.js (two PNG layers); this file is only behaviour and motion.
//
// When: the cat greets once a day, 1.2 s after the app has rendered, and on events (a unit finished, presenting mode
// opened), at most once a minute; an event on another tab waits until Home is shown again.
// Settings (js/fx.js): "greeting" off keeps the original header line and no cat; "cat" off shows only the text.
// Reduced motion: the cat appears without motion. Touch screens: only the text, no cat.
// Preview for one visit (read once, not saved):
//   ?cat=show              greet now, even if already greeted today
//   ?cat=g_night_1         show that line (any id in data/greetings.json)
//   ?cat=event:unit_done   pretend that event happened (unit_done, speech_done, first_visit)
//   ?cat=part:night        pretend it is that time of day (dawn, morning, midday, afternoon, evening, night)
import { h } from "./dom.js";
import { loadProfile } from "./personal.js";
import { fx, isTouch } from "./fx.js";
import { ART, catArt } from "./catart.js";
import { loadGreetings, buildContext, pickGreeting, pickTap, greetingById, greetedToday, markGreeted, markVisit } from "./greetings.js";

const DELAY = 1200;        // ms after the app has rendered
const OUT_MS = 12000;      // ms the cat stays out before it tucks away (paused while the mouse is on it)
const EVENT_GAP = 60000;   // events at most once a minute
const SPILL = 40;          // px of room left of the picture, for the lean
const still = matchMedia("(prefers-reduced-motion: reduce)");

// ---- a damped spring (semi implicit Euler in small steps: smooth, no jitter) ----
class Spring {
  constructor(x, k, zeta) { Object.assign(this, { x, v: 0, to: x, k, c: 2 * zeta * Math.sqrt(k) }); }
  step(dt) {
    for (let t = 0; t < dt; t += 1 / 240) {
      const s = Math.min(1 / 240, dt - t);
      this.v += (this.k * (this.to - this.x) - this.c * this.v) * s;
      this.x += this.v * s;
    }
    return this.x;
  }
  get resting() { return Math.abs(this.v) < 0.05 && Math.abs(this.to - this.x) < 0.05; }
  jump(x) { this.x = this.to = x; this.v = 0; }
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---- a pausable timer ----
function timer(fn) {
  let left = 0, id = 0, at = 0;
  const run = () => { clearTimeout(id); at = performance.now(); id = setTimeout(() => { id = 0; left = 0; fn(); }, left); };
  return {
    start(ms) { left = ms; run(); },
    pause() { if (!id) return; clearTimeout(id); id = 0; left = Math.max(0, left - (performance.now() - at)); },
    resume() { if (!id && left > 0) run(); },
    stop() { clearTimeout(id); id = 0; left = 0; },
  };
}

export function setupCat(data) {
  const header = document.querySelector("#home .hello");
  const line = header?.querySelector(".hello-ar");
  if (!header || !line) return;
  const params = new URLSearchParams(location.search).get("cat");
  let lines = null;
  const ready = loadGreetings().then((d) => (lines = d));

  // ---- the greeting text: it replaces the header line, and fades between lines ----
  const original = line.textContent;
  const say = h("div", { class: "hello-say", role: "status", "aria-live": "polite" });
  line.replaceWith(say);
  say.append(line);
  let swapTimer = 0;

  function content(g) {
    if (!g) return [h("p", { class: "hello-ar", lang: "ar", dir: "rtl" }, original)];
    return [
      h("p", { class: "hello-ar", lang: "ar", dir: "rtl" }, g.ar),
      h("p", { class: "hello-en" }, g.en),
    ];
  }
  function setText(g) {
    clearTimeout(swapTimer);
    if (still.matches) { say.replaceChildren(...content(g)); return; }
    say.classList.add("swap");
    swapTimer = setTimeout(() => { say.replaceChildren(...content(g)); say.classList.remove("swap"); }, 220);
  }

  // ---- the cat (desktop with a mouse only) ----
  const art = catArt();
  const me = h("button", { type: "button", class: "cat-me", "aria-label": "The cat friend. Press for another line" }, art.el);
  const peek = h("div", { class: "cat-peek", hidden: true }, me);
  document.body.append(peek);
  let artOk = false;
  art.ready.then((ok) => { artOk = ok; });

  const W = ART.peek.width, H = (W * ART.base.h) / ART.base.w;
  const SHOW = W * ART.peek.show;                    // px of the picture inside the window when it is out
  const OFF = SHOW + SPILL + 30;                     // fully away
  const TUCK = SHOW - 22;                            // only an ear tip shows
  const [lo, hi] = ART.paw.range;
  peek.style.setProperty("--cat-w", `${W}px`);
  peek.style.setProperty("--cat-left", `${SPILL}px`);
  peek.style.width = `${SHOW + SPILL}px`;
  peek.style.height = `${Math.round(H * ART.peek.cut)}px`;
  peek.style.setProperty("--cat-top", `${ART.peek.top}px`);

  const x = new Spring(OFF, 110, 0.72);              // slide in with a gentle settle
  const wig = new Spring(0, 260, 0.28);               // the happy wiggle (degrees)
  const squash = new Spring(0, 300, 0.35);            // the happy squash on click
  const lean = new Spring(0, 30, 0.9);                // a tiny lean toward the mouse
  let raf = 0, last = 0, t0 = 0, waveAt = -1, state = "away", hover = false, mouse = null;
  const stay = timer(() => tuck());

  function place() {   // beside the header, at the right edge of the window
    const r = header.getBoundingClientRect();
    peek.style.top = `${Math.round(Math.max(0, r.top + scrollY + ART.peek.lift))}px`;
    room();
  }
  function room() {    // the header text moves left of the cat while it is out (eased in CSS)
    const r = header.getBoundingClientRect();
    const out = state === "out";
    const pad = parseFloat(getComputedStyle(header).paddingRight) || 0;
    const need = out ? Math.max(0, SHOW + 12 - (innerWidth - r.right + pad)) : 0;
    header.style.setProperty("--cat-room", `${Math.round(need)}px`);
  }

  function frame(now) {
    raf = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    const t = (now - t0) / 1000;
    const px = x.step(dt);

    // the wave: the paw swings around its joint in a slow eased sine, 2.5 swings, inside the safe range, then back to 0
    let paw = 0;
    if (waveAt >= 0) {
      const w = t - waveAt, dur = 2.6;
      if (w > 0 && w < dur) {
        const env = Math.sin((Math.PI * w) / dur) ** 2;
        paw = clamp(env * ((hi + lo) / 2 + ((hi - lo) / 2) * Math.sin((2 * Math.PI * w) / 1.0 - Math.PI / 2)), lo, hi);
      } else if (w >= dur) waveAt = -1;
    }
    // idle: a slow bob; a tiny lean toward the mouse
    if (mouse) {
      const r = peek.getBoundingClientRect();
      lean.to = clamp((r.left - mouse[0]) / 900, 0, 1) * -3 + clamp((mouse[1] - r.top - 60) / 500, -1, 1) * 1.5;
    }
    const out = state === "out";
    const bob = out ? 1.8 * Math.sin((2 * Math.PI * t) / 3.4) : 0;
    const turn = wig.step(dt) + lean.step(dt) + paw * 0.06;   // the body follows the paw a little
    const sq = squash.step(dt);
    me.style.transform = `translate(${px.toFixed(2)}px, ${bob.toFixed(2)}px) rotate(${(ART.peek.tilt + turn).toFixed(2)}deg)`
      + ` scale(${(1 + sq).toFixed(4)}, ${(1 - sq).toFixed(4)})`;
    art.paw.style.transform = `rotate(${paw.toFixed(2)}deg)`;

    if (state === "away" && x.resting) { peek.hidden = true; return; }
    const moving = waveAt >= 0 || out || !x.resting || !wig.resting || !squash.resting || !lean.resting;
    if (moving) raf = requestAnimationFrame(frame);     // tucked and still: the loop stops (0 frames)
  }
  const wake = () => { if (!raf && !document.hidden && !peek.hidden) { last = 0; raf = requestAnimationFrame(frame); } };
  const calm = () => still.matches;
  const paint = () => { cancelAnimationFrame(raf); raf = 0; last = 0; frame(performance.now()); cancelAnimationFrame(raf); raf = 0; };

  function come(wave) {   // slide in (from away or from the ear tip)
    if (!catOn() || !onHome()) return;
    peek.hidden = false;
    if (state === "away") { x.jump(OFF); t0 = performance.now(); }
    state = "out";
    place();
    x.to = 0;
    if (wave) waveAt = (performance.now() - t0) / 1000 + 0.55;
    stay.start(OUT_MS);
    if (hover) stay.pause();
    if (calm()) { x.jump(0); waveAt = -1; paint(); return; }
    wake();
  }
  function tuck() {
    if (state === "away") return;
    state = "tucked";
    x.to = TUCK;
    stay.stop();
    room();
    if (calm()) { x.jump(TUCK); paint(); return; }
    wake();
  }
  function away() {
    stay.stop();
    state = "away";
    x.to = OFF;
    room();
    if (calm() || peek.hidden) { x.jump(OFF); peek.hidden = true; cancelAnimationFrame(raf); raf = 0; return; }
    wake();
  }

  me.addEventListener("click", () => {
    const g = pickTap(lines, loadProfile());
    if (g) setText(g);
    if (!calm()) { wig.v = 70; squash.v = 1.2; }       // a happy wiggle and squash
    if (state !== "out") come(false); else { stay.start(OUT_MS); if (hover) stay.pause(); wake(); }
  });
  peek.addEventListener("pointerenter", () => { hover = true; stay.pause(); if (state === "tucked") come(false); });
  peek.addEventListener("pointerleave", () => { hover = false; stay.resume(); });
  addEventListener("pointermove", (e) => { if (state === "out") mouse = [e.clientX, e.clientY]; }, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { stay.pause(); cancelAnimationFrame(raf); raf = 0; } else { if (!hover) stay.resume(); wake(); }
  });
  addEventListener("resize", () => { if (!peek.hidden) place(); });

  // ---- only on Home ----
  let area = "home", pending = null;
  const onHome = () => area === "home";
  document.addEventListener("areachange", (e) => {
    area = e.detail;
    if (!onHome()) { peek.hidden = true; stay.pause(); cancelAnimationFrame(raf); raf = 0; return; }
    if (pending) { const g = pending; pending = null; greetNow(g); return; }
    if (state !== "away" && catOn()) { peek.hidden = false; place(); stay.resume(); paint(); wake(); }
  });

  // ---- settings: take effect at once ----
  const catOn = () => fx.get("cat") && !isTouch() && artOk;
  let shown = null;                                       // the greeting in the header now
  fx.onChange(() => {
    if (!fx.get("greeting")) { if (shown) setText(null); away(); return; }
    if (shown && !say.querySelector(".hello-en")) setText(shown);
    if (!catOn()) away();
    else if (state === "away" && shown) come(false);
  });

  // ---- what to say ----
  const greet = async (event = null, opts = {}) => {
    await ready;
    if (!lines) return null;
    const profile = loadProfile();
    const ctx = buildContext(profile, event);
    if (opts.part) { ctx.part = opts.part; ctx.event = null; }   // a time of day preview, not the first visit line
    return opts.id ? greetingById(lines, opts.id, profile) : pickGreeting(lines, ctx, { ignoreLast: !!opts.preview });
  };
  async function greetNow(g, wave = true) {
    if (!g) return;
    shown = g;
    setText(g);
    await art.ready;
    come(wave);
  }

  // ---- start: once a day with the cat; later the same day the line stays and the cat waits as an ear tip ----
  const preview = params && (() => {
    if (params === "show") return { preview: true };
    if (params.startsWith("event:")) return { preview: true, event: params.slice(6) };
    if (params.startsWith("part:")) return { preview: true, part: params.slice(5) };
    return { preview: true, id: params };
  })();
  setTimeout(async () => {
    if (!fx.get("greeting")) { markVisit(); return; }
    if (preview || !greetedToday()) {
      const g = await greet(preview?.event || null, preview || {});
      markVisit();
      if (!g) return;
      if (!preview) markGreeted(g);
      if (onHome()) greetNow(g); else pending = g;
      return;
    }
    markVisit();
    await ready;
    const g = lines && (greetingById(lines, localStorage.getItem("ap-greet-last"), loadProfile()) || await greet());
    if (!g) return;
    shown = g;
    setText(g);
    await art.ready;
    if (catOn() && onHome()) { peek.hidden = false; state = "tucked"; x.jump(TUCK); place(); paint(); }
  }, isTouch() ? 0 : DELAY);

  // ---- events: a unit finished, presenting mode opened (at most once a minute) ----
  let lastEvent = 0;
  async function onEvent(name) {
    if (!fx.get("greeting") || (lastEvent && performance.now() - lastEvent < EVENT_GAP)) return;
    lastEvent = performance.now();
    const g = await greet(name);
    if (!g) return;
    markGreeted(g);
    if (onHome() && !document.querySelector("dialog[open]")) greetNow(g); else pending = g;
  }
  document.addEventListener("catevent", (e) => onEvent(e.detail));

  // unit_done: the last topic of a unit was just opened (from the "progress" event of js/nav.js)
  const items = [...(data.index?.values() || [])];
  let before = new Set(JSON.parse(localStorage.getItem("ap-seen") || "[]"));
  document.addEventListener("progress", (e) => {
    const seen = e.detail?.seen;
    if (!seen) return;
    const fresh = [...seen].filter((id) => !before.has(id));
    before = new Set(seen);
    for (const id of fresh) {
      const unit = data.index.get(id)?.unit;
      if (unit != null && items.filter((it) => it.unit === unit).every((it) => seen.has(it.id))) { onEvent("unit_done"); break; }
    }
  });
}
