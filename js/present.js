// Presenting mode: one sentence at a time, big Arabic, a countdown timer, English hidden until you ask.
// For practising a speech out loud. Open it with presentButton(speech).
import { h } from "./dom.js";
import { icon } from "./views.js";

const PLAY = "M8 5v14l11-7z";
const PAUSE = "M7 5v14M17 5v14";
const fmt = (s) => `${Math.floor(Math.abs(s) / 60)}:${String(Math.abs(s) % 60).padStart(2, "0")}`;

let dlg = null;

function build() {
  const d = h("dialog", { class: "pr-dialog", "aria-label": "Presenting mode" });
  document.body.append(d);
  return d;
}

export function presentSpeech(sp) {
  dlg ||= build();
  const list = sp.sentences;
  let i = 0, secs = 180, minutes = 3, running = false, tick = null, showEn = false;

  const timer = h("p", { class: "pr-timer", role: "timer", "aria-label": "Time left" });
  const count = h("p", { class: "pr-count" });
  const ar = h("p", { class: "pr-ar", lang: "ar", dir: "rtl", "aria-live": "polite" });
  const en = h("p", { class: "pr-en" });
  const playBtn = h("button", { type: "button", class: "pill ghost pr-play" });
  const enBtn = h("button", { type: "button", class: "pill ghost", "aria-pressed": "false" }, "Show English");
  const mins = h("select", { "aria-label": "Minutes" }, ...[1, 2, 3, 4, 5, 6, 8, 10].map((m) => h("option", { value: m }, `${m} min`)));
  mins.value = "3";
  const prev = h("button", { type: "button", class: "pill ghost pr-nav", "aria-label": "Previous sentence" }, icon("m15 6-6 6 6 6"), "Back");
  const next = h("button", { type: "button", class: "pill pr-nav", "aria-label": "Next sentence" }, "Next", icon("m9 6 6 6-6 6"));
  const close = h("button", { type: "button", class: "icon-btn pr-close", "aria-label": "Close presenting mode" }, icon("M6 6l12 12M18 6 6 18"));

  function paint() {
    ar.textContent = list[i].ar;
    en.textContent = list[i].en;
    en.hidden = !showEn;
    count.textContent = `${i + 1} / ${list.length}`;
    prev.disabled = i === 0;
    next.disabled = i === list.length - 1;
    enBtn.textContent = showEn ? "Hide English" : "Show English";
    enBtn.setAttribute("aria-pressed", String(showEn));
    timer.textContent = secs >= 0 ? fmt(secs) : `+${fmt(secs)}`;
    timer.classList.toggle("over", secs < 0);
    playBtn.replaceChildren(icon(running ? PAUSE : PLAY), running ? "Pause" : secs === minutes * 60 ? "Start timer" : "Resume");
  }
  const go = (n) => { i = Math.max(0, Math.min(list.length - 1, i + n)); paint(); };
  const stopTimer = () => { running = false; clearInterval(tick); };
  function toggle() {
    if (running) { stopTimer(); } else { running = true; tick = setInterval(() => { secs -= 1; paint(); }, 1000); }
    paint();
  }
  function done() { stopTimer(); document.removeEventListener("keydown", keys); if (dlg.open) dlg.close(); }
  function keys(e) {
    if (!dlg.open || e.target.closest("select")) return;
    if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "PageDown") { e.preventDefault(); go(1); }
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp" || e.key === "PageUp") { e.preventDefault(); go(-1); }
    else if (e.key.toLowerCase() === "e") { showEn = !showEn; paint(); }
    else if (e.key.toLowerCase() === "t") { toggle(); }
  }

  prev.addEventListener("click", () => go(-1));
  next.addEventListener("click", () => go(1));
  enBtn.addEventListener("click", () => { showEn = !showEn; paint(); });
  playBtn.addEventListener("click", toggle);
  close.addEventListener("click", done);
  mins.addEventListener("change", () => { stopTimer(); minutes = Number(mins.value); secs = minutes * 60; paint(); });
  dlg.addEventListener("close", () => { stopTimer(); document.removeEventListener("keydown", keys); }, { once: true });

  dlg.replaceChildren(
    h("div", { class: "pr-bar" }, h("p", { class: "pr-title" }, sp.title), close),
    h("div", { class: "pr-tools" }, timer, playBtn, mins, enBtn, count),
    h("div", { class: "pr-stage" }, ar, en),
    h("div", { class: "pr-foot" }, prev, next),
    h("p", { class: "pr-hint" }, "Keys: arrows for the next and last sentence, T for the timer, E for English, Escape to close."));
  document.addEventListener("keydown", keys);
  paint();
  dlg.showModal();
  next.focus();
  document.dispatchEvent(new CustomEvent("catevent", { detail: "speech_done" }));   // the cat cheers (after this closes)
}

// the button in a speech section
export function presentButton(sp) {
  return h("button", { type: "button", class: "pill ghost present-btn", onclick: () => presentSpeech(sp) },
    icon("M4 5h16v11H4zM8 20h8M12 16v4"), "Present");
}
