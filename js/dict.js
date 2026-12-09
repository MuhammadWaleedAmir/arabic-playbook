// Dictionary: tap or hover any Arabic word for a card (Arabic, how to say it, English, Urdu, unit, speak),
// and a Dictionary page with search by Arabic, English or Urdu. Works offline: it only reads data/words.json.
import { h } from "./dom.js";
import { icon, ICON, head } from "./views.js";

const $ = (sel, root = document) => root.querySelector(sel);
const LANG_KEY = "ap-lang";      // "en" | "ur" | "both"
const LOOK_KEY = "ap-looked";    // word ids the student looked up
const PAGE = 40;

export const getLang = () => localStorage.getItem(LANG_KEY) || "both";

// ---- text folding, so search ignores vowel marks and letter variants ----
const MARKS = /[ً-ْٰـ]/g;
export const foldAr = (s) => s.replace(MARKS, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
const foldUr = (s) => s.replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/[ۂۃہ]/g, "ہ");
const foldLat = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[ʿʾ'’-]/g, "").toLowerCase();
const hasArabic = (s) => /[؀-ۿ]/.test(s);

// ---- aligning a sentence with its word list, so each Arabic word can be tapped ----
// Returns [{text, id?}]. If the words do not line up with the sentence, the sentence stays plain text.
const TAIL = /[.،؟!:؛]+$/;
export function alignWords(ar, ids, wordById) {
  const toks = ar.split(/\s+/).filter(Boolean);
  const out = [];
  let i = 0;
  for (const id of ids) {
    const w = wordById.get(id);
    const n = w.ar.split(/\s+/).length;
    const part = toks.slice(i, i + n);
    if (part.length < n || foldAr(part.join(" ").replace(TAIL, "")) !== foldAr(w.ar)) return [{ text: ar }];
    const tail = part[n - 1].match(TAIL)?.[0] || "";
    const body = part.join(" ").slice(0, part.join(" ").length - tail.length);
    out.push({ text: body, id }, { text: tail + " " });
    i += n;
  }
  return i === toks.length ? out : [{ text: ar }];
}

// A tappable Arabic word. Keyboard: Tab to it, Enter or Space opens the card.
export const wordSpan = (id, text) => h("span", { class: "w", "data-w": id, tabindex: "0", role: "button" }, text);

// Arabic text with each word tappable (falls back to plain text)
export function tappable(ar, ids, wordById) {
  return alignWords(ar, ids, wordById).map((p) => (p.id ? wordSpan(p.id, p.text) : p.text));
}

// Speaking is switched OFF for now: on a Mac, Chrome plays the Arabic voice (Majed) as silence or "dot".
// Set SPEAK to true to bring every speaker button back. The code below is kept and was tested with a mock voice.
export const SPEAK = false;

// a small speaker button for any Arabic text (the click is handled in setupWordCard)
export const speakBtn = (text, label = "Speak") => !SPEAK ? null :
  h("button", { type: "button", class: "icon-btn speak-mini", "data-speak": text, "aria-label": label },
    icon("M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6"));

// ---- speak: browser speech. It needs an Arabic voice on the device. Without one we do NOT speak,
// because a different voice just reads the Arabic as "dot dot dot". Press the button again to stop. ----
export const NO_VOICE = "No Arabic voice on this device. Mac: System Settings, Accessibility, Spoken Content, System Voice, Manage Voices, Arabic. iPhone: Settings, Accessibility, Spoken Content, Voices, Arabic. Android: install Google Speech Services and Arabic.";
const STOP_ICON = "M7 7h10v10H7z";
let activeBtn = null;
let runId = 0;

function voicesReady() {   // voices load late in some browsers: wait a moment for them
  return new Promise((resolve) => {
    const have = speechSynthesis.getVoices();
    if (have.length) return resolve(have);
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1200);
  });
}
const arabicVoice = (voices) => voices.find((v) => v.lang.toLowerCase().replace("_", "-").startsWith("ar"));

function setButton(btn, speaking) {
  if (!btn) return;
  if (speaking) {
    btn.dataset.html = btn.innerHTML;
    btn.classList.add("speaking");
    btn.setAttribute("aria-pressed", "true");
    btn.setAttribute("aria-label", "Stop speaking");
    btn.replaceChildren(icon(STOP_ICON), ...(btn.classList.contains("wc-speak") ? ["Stop"] : []));
  } else if (btn.dataset.html) {
    btn.innerHTML = btn.dataset.html;
    delete btn.dataset.html;
    btn.classList.remove("speaking");
    btn.setAttribute("aria-pressed", "false");
    btn.setAttribute("aria-label", btn.dataset.label || "Speak");
  }
}

export function stopSpeaking() {
  runId++;
  if ("speechSynthesis" in window && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.cancel();
  setButton(activeBtn, false);
  activeBtn = null;
}

// Speaks the text one sentence at a time (long text stops early in Chrome otherwise).
// Returns "ok", "novoice", "unsupported" or "stopped" (the same button pressed again).
export async function speak(text, btn = null) {
  if (!("speechSynthesis" in window)) return "unsupported";
  if (btn && btn === activeBtn) { stopSpeaking(); return "stopped"; }
  const busy = speechSynthesis.speaking || speechSynthesis.pending;
  stopSpeaking();
  // Chrome on Mac drops a speak() that comes right after cancel(), so wait a moment (this was the "dot dot dot" silence)
  if (busy) await new Promise((r) => setTimeout(r, 200));
  const voice = arabicVoice(await voicesReady());
  if (!voice) return "novoice";
  const id = ++runId;
  const parts = text.split(/[.،؟!:؛\n]+/).map((t) => t.trim()).filter(Boolean);
  activeBtn = btn;
  if (btn) { btn.dataset.label = btn.getAttribute("aria-label") || "Speak"; setButton(btn, true); }
  parts.forEach((part, i) => {
    const u = new SpeechSynthesisUtterance(part);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 0.85;
    if (i === parts.length - 1) {
      u.onend = u.onerror = () => { if (id === runId) { setButton(btn, false); activeBtn = null; } };
    }
    speechSynthesis.speak(u);
  });
  return "ok";
}

// ---- looked-up words (feeds the Home chart) ----
const looked = () => new Set(JSON.parse(localStorage.getItem(LOOK_KEY) || "[]"));
export const lookedCount = () => looked().size;
function noteLookup(id) {
  const set = looked();
  if (set.has(id)) return;
  set.add(id);
  localStorage.setItem(LOOK_KEY, JSON.stringify([...set]));
  document.dispatchEvent(new CustomEvent("lookup"));
}

// ---- language setting: English, Urdu or both ----
function langControl() {
  const seg = h("div", { class: "seg lang-seg", role: "group", "aria-label": "Meaning language" },
    ...[["en", "English"], ["ur", "اردو"], ["both", "Both"]].map(([v, t]) =>
      h("button", { type: "button", "data-lang": v, "aria-pressed": String(getLang() === v), lang: v === "ur" ? "ur" : "en" }, t)));
  return seg;
}
function setLang(v) {
  localStorage.setItem(LANG_KEY, v);
  document.documentElement.dataset.lang = v;
  document.querySelectorAll("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === v)));
}

// ---- meaning lines: English and/or Urdu, depending on the setting ----
export const meanings = (w) => [
  h("p", { class: "m-en" }, w.en),
  w.ur && h("p", { class: "m-ur", lang: "ur", dir: "rtl" }, w.ur),
];

// ======================= the word card =======================
export function setupWordCard(data) {
  const topic = new Map(data.units.map((u) => [String(u.unit), u.topic]));
  const card = h("div", { class: "wcard", id: "wcard", role: "dialog", "aria-label": "Word meaning", hidden: true });
  document.body.append(card);
  setLang(getLang());
  let current = null, pinned = false, timer = 0;

  function fill(w) {
    card.replaceChildren(
      h("div", { class: "wc-top" },
        h("p", { class: "wc-ar", lang: "ar", dir: "rtl" }, w.ar),
        h("button", { type: "button", class: "icon-btn wc-close", "aria-label": "Close" }, icon("M6 6l12 12M18 6 6 18"))),
      h("p", { class: "wc-tr" }, w.tr),
      h("div", { class: "wc-mean" }, meanings(w)),
      h("div", { class: "wc-foot" },
        SPEAK && h("button", { type: "button", class: "pill wc-speak", "data-speak": w.ar }, icon("M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6"), "Speak"),
        h("button", { type: "button", class: "level wc-unit", "data-unit-go": w.unit, title: "Show this unit on Home" },
          `Unit ${w.unit}${topic.get(String(w.unit)) ? `: ${topic.get(String(w.unit))}` : ""}`),
        w.extra && h("span", { class: "level warn" }, "Not in the lessons")),
      h("p", { class: "wc-voice", hidden: true, role: "status" }, "No Arabic voice found on this device."),
      langControl());
  }

  function place(anchor) {
    if (matchMedia("(max-width: 699px)").matches) { card.style.left = card.style.top = ""; return; }   // bottom sheet by CSS
    const r = anchor.getBoundingClientRect();
    const cw = card.offsetWidth, ch = card.offsetHeight;
    let top = r.bottom + 8;
    if (top + ch > innerHeight - 12) top = Math.max(12, r.top - ch - 8);
    const left = Math.min(Math.max(12, r.left + r.width / 2 - cw / 2), innerWidth - cw - 12);
    card.style.top = `${top}px`;
    card.style.left = `${left}px`;
  }

  function open(id, anchor, pin) {
    const w = data.wordById.get(id);
    if (!w) return;
    clearTimeout(timer);
    if (current !== anchor) {
      document.querySelectorAll(".w.is-open").forEach((e) => e.classList.remove("is-open"));
      fill(w);
    }
    current = anchor;
    pinned = pinned || pin;
    anchor.classList.add("is-open");
    card.hidden = false;
    place(anchor);
    noteLookup(id);
  }
  function close(returnFocus = false) {
    clearTimeout(timer);
    card.hidden = true;
    pinned = false;
    document.querySelectorAll(".w.is-open").forEach((e) => e.classList.remove("is-open"));
    if (returnFocus && current?.isConnected) current.focus({ preventScroll: true });
    current = null;
  }

  // tap or click pins the card; Enter and Space on a focused word do the same
  document.addEventListener("click", (e) => {
    const w = e.target.closest(".w");
    if (w) { e.preventDefault(); if (current === w && pinned) close(); else { pinned = false; open(w.dataset.w, w, true); } return; }
    if (e.target.closest(".wc-close")) { close(true); return; }
    const sp = e.target.closest("[data-speak]");
    if (sp) {
      const note = sp.closest(".wcard, .dict-row, .speak-row")?.querySelector(".wc-voice, .dr-voice");
      speak(sp.dataset.speak, sp).then((r) => {
        if (!note) return;
        note.hidden = r === "ok" || r === "stopped";
        if (!note.hidden) note.textContent = r === "unsupported" ? "This browser cannot speak." : NO_VOICE;
      });
      return;
    }
    const lb = e.target.closest("[data-lang]");
    if (lb) { setLang(lb.dataset.lang); if (current) place(current); return; }
    if (e.target.closest(".wc-unit")) { close(); return; }   // nav.js jumps to the unit
    if (!card.hidden && !e.target.closest(".wcard")) close();   // click outside
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && activeBtn) stopSpeaking();
    if (e.key === "Escape" && !card.hidden) { e.stopPropagation(); close(true); return; }
    const w = e.target.closest?.(".w");
    if (w && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pinned = false; open(w.dataset.w, w, true); }
  });
  // hover preview on desktop mice; leaving closes it unless the card is pinned
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.addEventListener("mouseover", (e) => {
      const w = e.target.closest(".w");
      if (w && !pinned) { clearTimeout(timer); timer = setTimeout(() => open(w.dataset.w, w, false), 280); }
      else if (e.target.closest(".wcard")) clearTimeout(timer);
    });
    document.addEventListener("mouseout", (e) => {
      if (pinned) return;
      if (e.target.closest(".w") || e.target.closest(".wcard")) { clearTimeout(timer); timer = setTimeout(() => close(), 220); }
    });
  }
  window.addEventListener("resize", () => current && !card.hidden && place(current));
  document.addEventListener("scroll", () => { if (!card.hidden && !pinned) close(); }, { passive: true });
  document.addEventListener("areachange", () => { close(); stopSpeaking(); });
  addEventListener("pagehide", stopSpeaking);
}

// ======================= the Dictionary page =======================
function row(w, topic) {
  return h("li", { class: "dict-row" },
    h("p", { class: "dr-ar", lang: "ar", dir: "rtl" }, w.ar),
    h("div", { class: "dr-body" },
      h("p", { class: "dr-tr" }, w.tr),
      h("div", { class: "dr-mean" }, meanings(w)),
      h("p", { class: "dr-voice", hidden: true, role: "status" }, "No Arabic voice found on this device.")),
    h("div", { class: "dr-side" },
      h("span", { class: "level" }, `Unit ${w.unit}`),
      SPEAK && h("button", { type: "button", class: "icon-btn dr-speak", "data-speak": w.ar, "aria-label": `Speak ${w.tr}` },
        icon("M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6"))));
}

export function renderDictionary(root, data) {
  const words = data.words;
  const index = words.map((w) => ({
    w, ar: foldAr(w.ar), en: foldLat(w.en), tr: foldLat(w.tr), ur: foldUr(w.ur || ""),
  }));
  const topic = new Map(data.units.map((u) => [String(u.unit), u.topic]));
  const types = [...new Set(words.map((w) => w.type))].sort();

  const input = h("input", { id: "dict-q", type: "search", placeholder: "Search Arabic, English or Urdu", autocomplete: "off", enterkeyhint: "search", spellcheck: "false" });
  const unitSel = h("select", { id: "dict-unit", "aria-label": "Unit" },
    h("option", { value: "" }, "All units"), ...data.units.map((u) => h("option", { value: u.unit }, `Unit ${u.unit}: ${u.topic}`)));
  const typeSel = h("select", { id: "dict-type", "aria-label": "Type" },
    h("option", { value: "" }, "All types"), ...types.map((t) => h("option", { value: t }, t[0].toUpperCase() + t.slice(1))));
  const list = h("ul", { class: "dict-list" });
  const more = h("button", { type: "button", class: "pill ghost", hidden: true }, "Show more");
  const count = h("p", { class: "dict-count", role: "status" });
  let matches = [], shown = 0;

  function draw(reset) {
    if (reset) { list.replaceChildren(); shown = 0; }
    const next = matches.slice(shown, shown + PAGE);
    list.append(...next.map((w) => row(w, topic)));
    shown += next.length;
    more.hidden = shown >= matches.length;
    more.textContent = `Show more (${matches.length - shown} left)`;
    count.textContent = matches.length ? `${matches.length} word${matches.length === 1 ? "" : "s"}` : "No words match. Try fewer letters, or another language.";
  }
  function search() {
    const raw = input.value.trim();
    const unit = unitSel.value, type = typeSel.value;
    const q = hasArabic(raw) ? foldAr(raw) : "";
    const qu = /[؀-ۿ]/.test(raw) ? foldUr(raw) : "";
    const ql = hasArabic(raw) ? "" : foldLat(raw);
    matches = index.filter((x) => {
      if (unit && String(x.w.unit) !== unit) return false;
      if (type && x.w.type !== type) return false;
      if (!raw) return true;
      if (hasArabic(raw)) return x.ar.includes(q) || (x.ur && x.ur.includes(qu));   // Arabic letters match Arabic and Urdu
      return x.en.includes(ql) || x.tr.includes(ql);
    }).map((x) => x.w);
    // whole-word and starting-with matches first
    if (raw) {
      const key = hasArabic(raw) ? q : ql;
      const score = (w) => { const f = hasArabic(raw) ? foldAr(w.ar) : foldLat(w.en); return f === key ? 0 : f.startsWith(key) ? 1 : 2; };
      matches.sort((a, b) => score(a) - score(b));
    }
    draw(true);
  }

  root.append(
    head("dictionary", words.length, "words", "Dictionary", "Look up any word from your lessons in English or Urdu. Tap a word anywhere in the app to see this card."),
    h("div", { class: "dict-tools card" },
      h("div", { class: "search dict-search" }, h("label", { for: "dict-q", class: "sr-only" }, "Search the dictionary"), input, icon(ICON.search)),
      h("div", { class: "dict-filters" }, unitSel, typeSel, langControl())),
    count, list, h("div", { class: "show-all-wrap" }, more));
  input.addEventListener("input", search);
  unitSel.addEventListener("change", search);
  typeSel.addEventListener("change", search);
  more.addEventListener("click", () => draw(false));
  setLang(getLang());
  search();
  // meanings follow the language setting everywhere (CSS reads data-lang on <html>)
}
