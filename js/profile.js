// My profile: a short, skippable interview (4 steps + your speech), saved in this browser only.
// The speech itself is built by personal.js. Here: the form, the step flow, the preview,
// backup buttons, and the "My speech" card at the top of Speeches.
import { h } from "./dom.js";
import { icon, ICON, head, speechSection } from "./views.js";
import { tappable } from "./dict.js";
import { SIZES, getSize, setSize } from "./prefs.js";
import {
  loadProfile, saveProfile, clearProfile, hasProfile,
  downloadProfile, readProfileFile, HOURS, CHOICES, buildSpeech,
} from "./personal.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const PRAYERS = [["fajr", "Fajr"], ["dhuhr", "Dhuhr"], ["asr", "Asr"], ["maghrib", "Maghrib"], ["isha", "Isha"]];
const RULE = "It only uses words from your lessons. Names of people and places you type are allowed.";

// ---------- small form parts ----------
let uid = 0;
const nextId = (name) => `pf-${name}-${++uid}`;

// radio chips in a fieldset. opts: [[value, label]]. Value "" means "not set".
function choice(name, legend, opts, hint) {
  return h("fieldset", { class: "pf-group" },
    h("legend", {}, legend),
    hint && h("p", { class: "pf-hint" }, hint),
    h("div", { class: "ch-row" }, opts.map(([v, t]) => h("label", { class: "ch" },
      h("input", { type: "radio", name, value: v }), h("span", {}, t)))));
}

// checkbox chips (foods)
function multi(name, legend, opts) {
  return h("fieldset", { class: "pf-group" },
    h("legend", {}, legend),
    h("div", { class: "ch-row" }, opts.map(([v, t]) => h("label", { class: "ch" },
      h("input", { type: "checkbox", name, value: v }), h("span", {}, t)))));
}

// Arabic text field with its English partner
function pair(key, title, arHint, enHint) {
  const a = nextId(key), e = nextId(`${key}_en`);
  return h("fieldset", { class: "pf-group pf-pair" },
    h("legend", {}, title),
    h("div", { class: "pf-field" },
      h("label", { for: a }, "In Arabic ", h("span", { class: "pf-hint" }, arHint)),
      h("input", { id: a, name: key, type: "text", lang: "ar", dir: "rtl", class: "pf-ar", autocomplete: "off", spellcheck: "false" })),
    h("div", { class: "pf-field" },
      h("label", { for: e }, "In English ", h("span", { class: "pf-hint" }, enHint)),
      h("input", { id: e, name: `${key}_en`, type: "text", autocomplete: "off" })));
}

const select = (name, label, opts) => {
  const id = nextId(name);
  return h("div", { class: "pf-field pf-sel" },
    h("label", { for: id }, label),
    h("select", { id, name }, opts.map(([v, t]) => h("option", { value: v }, t))));
};

// a time: hour + morning/evening
function time(key, legend) {
  return h("fieldset", { class: "pf-group" },
    h("legend", {}, legend),
    h("div", { class: "pf-time" },
      select(`${key}_h`, "Hour", [["", "Not set"], ...HOURS.map((n) => [String(n), String(n)])]),
      select(`${key}_ap`, "Part of day", [["am", "In the morning (am)"], ["pm", "In the evening (pm)"]])));
}

const YN = [["yes", "Yes"], ["no", "No"], ["", "Not set"]];

// ---------- the steps ----------
const STEPS = [
  { id: "about", title: "About you", sub: "Your name and where you live.", body: () => [
    choice("gender", "You are", [["m", "A man"], ["f", "A woman"], ["", "Not set"]], "This changes some word endings, for example the job."),
    pair("name", "Your name", "(vowel marks are optional)", "(as you write it)"),
    pair("country", "Your country", ["(for example ", h("bdi", { lang: "ar" }, "باكستان"), ")"], ""),
    pair("city", "Your city", ["(for example ", h("bdi", { lang: "ar" }, "لاهور"), ")"], ""),
  ] },
  { id: "work", title: "Work", sub: "What you do and when.", body: () => [
    choice("job", "Your job", [...CHOICES.job.map((j) => [j.id, j.en[0].toUpperCase() + j.en.slice(1)]), ["", "Not set"]]),
    choice("online", "Do you work online?", YN),
    time("work_from", "You start work at"),
    time("work_to", "You stop work at"),
    choice("work_hours", "Hours of work in a day", [...CHOICES.work_hours.map((n) => [String(n), `${n} hours`]), ["", "Not set"]]),
    choice("likes_work", "Do you like your work?", YN),
  ] },
  { id: "day", title: "Your day", sub: "When you wake up and what you eat.", body: () => [
    time("wake", "You wake up at"),
    choice("sleep_after_fajr", "Do you sleep after Fajr?", YN),
    choice("meals", "Do you eat two meals a day?", [["2", "Yes"], ["", "No or not set"]]),
    multi("foods", "Foods you eat (pick any)", CHOICES.foods.map((f) => [f.id, f.en[0].toUpperCase() + f.en.slice(1)])),
  ] },
  { id: "prayer", title: "Prayer", sub: "Where you usually pray.", body: () => [
    h("fieldset", { class: "pf-group" },
      h("legend", {}, "Where do you pray?"),
      h("div", { class: "pf-prayers" }, PRAYERS.map(([k, t]) => select(`pr_${k}`, t,
        [["", "Not set"], ...CHOICES.places.map((p) => [p.id, p.id === "both" ? "Mosque or home" : p.en])])))),
    choice("pr_jumuah", "Jumuah (Friday prayer)", [["mosque", "In the mosque"], ["big", "In the big mosque"], ["", "Not set"]]),
  ] },
  { id: "done", title: "Your speech", sub: "Read it out loud. You can change any answer.", body: () => [] },
];

// ---------- form <-> profile ----------
function readForm(form) {
  const fd = new FormData(form);
  const g = (k) => fd.get(k) || "";
  const yn = (k) => (g(k) === "yes" ? true : g(k) === "no" ? false : null);
  const t = (k) => (g(`${k}_h`) ? { h: Number(g(`${k}_h`)), ap: g(`${k}_ap`) || "am" } : null);
  const prayers = {};
  for (const k of [...PRAYERS.map((p) => p[0]), "jumuah"]) if (g(`pr_${k}`)) prayers[k] = g(`pr_${k}`);
  return {
    ...loadProfile(),   // keep any extra fields from a loaded file
    gender: g("gender"),
    name: g("name").trim(), name_en: g("name_en").trim(),
    country: g("country").trim(), country_en: g("country_en").trim(),
    city: g("city").trim(), city_en: g("city_en").trim(),
    job: g("job"), online: yn("online"),
    work_from: t("work_from"), work_to: t("work_to"),
    work_hours: g("work_hours") ? Number(g("work_hours")) : null,
    likes_work: yn("likes_work"),
    wake: t("wake"), sleep_after_fajr: yn("sleep_after_fajr"),
    meals: g("meals") ? 2 : null, foods: fd.getAll("foods"),
    prayers,
  };
}

function fillForm(form, p) {
  const el = form.elements;
  const set = (k, v) => { if (el[k]) el[k].value = v; };
  const yn = (v) => (v === true ? "yes" : v === false ? "no" : "");
  ["gender", "name", "name_en", "country", "country_en", "city", "city_en", "job"].forEach((k) => set(k, p[k] || ""));
  set("online", yn(p.online)); set("likes_work", yn(p.likes_work)); set("sleep_after_fajr", yn(p.sleep_after_fajr));
  set("work_hours", p.work_hours ? String(p.work_hours) : "");
  set("meals", p.meals === 2 ? "2" : "");
  for (const k of ["work_from", "work_to", "wake"]) {
    set(`${k}_h`, p[k]?.h ? String(p[k].h) : "");
    set(`${k}_ap`, p[k]?.ap === "pm" ? "pm" : "am");
  }
  for (const k of [...PRAYERS.map((x) => x[0]), "jumuah"]) set(`pr_${k}`, p.prayers?.[k] || "");
  $$('input[name="foods"]', form).forEach((c) => { c.checked = (p.foods || []).includes(c.value); });
}

// how many of the 4 question steps have at least one answer (Home and the page head show it)
export function answeredSteps(p = loadProfile()) {
  const pr = p.prayers || {};
  return [
    p.gender || p.name || p.country || p.city,
    p.job || p.online != null || p.work_from || p.work_to || p.work_hours || p.likes_work != null,
    p.wake || p.sleep_after_fajr != null || p.meals || (p.foods || []).length,
    Object.keys(pr).length,
  ].filter(Boolean).length;
}

// builds the speech, or returns an error message instead of breaking the page
function safeSpeech(p, data) {
  try { return { sp: buildSpeech(p, data) }; } catch (err) { console.warn(err); return { error: err.message }; }
}

// ---------- the preview list ----------
function preview(box, data) {
  const { sp, error } = safeSpeech(loadProfile(), data);
  const list = h("ol", { class: "pf-sents" });
  if (sp) list.append(...sp.sentences.map((s) => h("li", {},
    h("p", { class: "pf-en" }, s.en),
    h("p", { class: "pf-arline", lang: "ar", dir: "rtl" }, tappable(s.ar, s.words, data.wordById)))));
  box.replaceChildren(
    h("div", { class: "card-head" },
      h("h3", {}, "Your speech, live"),
      sp && h("span", { class: "level" }, `${sp.sentences.length} sentences · about ${sp.minutes} min`)),
    h("p", { class: "card-sub" }, RULE),
    error ? h("p", { class: "pf-msg bad", role: "alert" }, "Sorry, the speech could not be built from these answers.") : list);
}

// ======================= My profile page =======================
export function renderProfile(root, data) {
  const form = h("form", { class: "pf-form", novalidate: true, "aria-describedby": "pf-privacy" });
  let step = 0;

  // flow: dots, step title, the fields of every step (only one shows), and the buttons
  const dots = h("ol", { class: "pf-dots", "aria-hidden": "true" }, STEPS.map((s) => h("li", {}, h("span", {}))));
  const counter = h("p", { class: "pf-count" });
  const title = h("h3", { class: "pf-title", tabindex: "-1" });
  const sub = h("p", { class: "card-sub" });
  const panes = STEPS.map((s) => h("div", { class: "pf-pane", "data-step": s.id, hidden: true }, s.body()));
  const done = panes[panes.length - 1];
  done.append(
    h("p", { class: "pf-done" }, "Your answers are saved. Your speech is at the top of Speeches."),
    h("div", { class: "pf-actions" },
      h("button", { type: "button", class: "pill", "data-area": "speech" }, icon(ICON.speech), "Open in Speeches")));
  form.append(...panes);

  const back = h("button", { type: "button", class: "pill ghost", "data-step-go": "back" }, "Back");
  const skip = h("button", { type: "button", class: "pill ghost", "data-step-go": "skip" }, "Skip");
  const next = h("button", { type: "button", class: "pill", "data-step-go": "next" }, "Next");
  const close = h("button", { type: "button", class: "icon-btn pf-close", "aria-label": "Close the questions" }, icon("M6 6l12 12M18 6 6 18"));
  const flow = h("section", { class: "card pf-flow", "aria-labelledby": "pf-flow-title", hidden: true },
    h("div", { class: "pf-flow-head" },
      h("div", { class: "pf-prog" }, dots, counter),
      close),
    h("h2", { id: "pf-flow-title", class: "sr-only" }, "Questions"),
    title, sub, form,
    h("div", { class: "pf-nav" }, back, h("span", { class: "pf-gap" }), skip, next));

  // intro card: shown while the flow is closed
  const start = h("button", { type: "button", class: "pill pf-start" }, icon(ICON.play, "fill-icon"), "Start the questions");
  const summary = h("p", { class: "card-sub pf-sum" });
  const intro = h("section", { class: "card pf-intro", "aria-labelledby": "pf-intro-title" },
    h("h3", { id: "pf-intro-title" }, "Make a speech about you"),
    h("p", { class: "pf-lead" }, "Answer a few short questions. The app writes a speech in Arabic about your day. Every question is optional, and you can skip any step."),
    h("ul", { class: "pf-steps-list" }, STEPS.slice(0, -1).map((s) => h("li", {}, h("strong", {}, s.title), ` ${s.sub}`))),
    summary, start);

  // preview of the speech (beside the form on desktop)
  const prev = h("section", { class: "card pf-preview", "aria-label": "Your speech preview", "aria-live": "off" });

  // backup and privacy
  const msg = h("p", { class: "pf-msg", role: "status" });
  const fileId = nextId("file");
  const fileIn = h("input", { type: "file", id: fileId, accept: ".json,application/json", class: "sr-only" });
  const backup = h("section", { class: "card pf-data", "aria-labelledby": "pf-data-title" },
    h("h3", { id: "pf-data-title" }, "Your answers"),
    h("p", { id: "pf-privacy", class: "card-sub" }, "Your answers stay only in this browser, on this device. Nothing is sent anywhere. Download a copy to move them to another phone or computer."),
    h("div", { class: "pf-actions" },
      h("button", { type: "button", class: "pill ghost", "data-pf": "download" }, icon("M12 4v11M7 10l5 5 5-5M5 20h14"), "Download profile"),
      h("label", { class: "pill ghost pf-file", for: fileId }, icon("M12 20V9M7 14l5-5 5 5M5 4h14"), "Load profile"),
      fileIn,
      h("button", { type: "button", class: "pill ghost danger", "data-pf": "clear" }, icon("M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"), "Clear answers")),
    msg);

  // reading size: changes the whole app at once, the sample shows it live
  const sizeRow = (kind, label) => {
    const seg = h("div", { class: "seg", role: "group", "aria-label": label },
      ...SIZES[kind].map(([t, v]) => h("button", { type: "button", "data-size": `${kind}:${v}`, "aria-pressed": String(getSize(kind) === v) }, t)));
    return h("div", { class: "pf-size" }, h("span", {}, label), seg);
  };
  const reading = h("section", { class: "card pf-read", "aria-labelledby": "pf-read-title" },
    h("h3", { id: "pf-read-title" }, "Reading size"),
    h("p", { class: "card-sub" }, "Pick a size that is easy on your eyes. It changes the whole app, and the sample below changes with it."),
    sizeRow("ar", "Arabic size"), sizeRow("ui", "Text size"),
    h("div", { class: "pf-sample" },
      h("p", { class: "arabic-answer", lang: "ar", dir: "rtl" }, "السَّلَامُ عَلَيْكُمْ. أَهْلًا وَسَهْلًا."),
      h("p", {}, "Peace be upon you. Welcome.")));
  reading.addEventListener("click", (e) => {
    const b = e.target.closest("[data-size]");
    if (!b) return;
    const [kind, v] = b.dataset.size.split(":");
    setSize(kind, Number(v));
    reading.querySelectorAll(`[data-size^="${kind}:"]`).forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  });

  const layout = h("div", { class: "pf-layout" }, h("div", { class: "pf-main" }, intro, flow), prev, reading, backup);
  root.append(
    head("profile", 4, "steps", "My profile", "A few questions about your life. Your answers turn into your own speech, with words from the lessons only.", "answered"),
    layout);

  // ---- flow control ----
  function show(i, focus = true) {
    step = Math.max(0, Math.min(STEPS.length - 1, i));
    panes.forEach((p, j) => { p.hidden = j !== step; });
    $$("li", dots).forEach((d, j) => { d.className = j < step ? "past" : j === step ? "now" : ""; });
    counter.textContent = `Step ${step + 1} of ${STEPS.length}`;
    title.textContent = STEPS[step].title;
    sub.textContent = STEPS[step].sub;
    back.disabled = step === 0;
    const last = step === STEPS.length - 1;
    skip.hidden = last;
    next.textContent = last ? "Done" : "Next";
    layout.classList.toggle("at-end", last);
    if (focus) title.focus({ preventScroll: true });
    if (focus) flow.scrollIntoView({ block: "nearest" });
  }
  function openFlow(i = 0) {
    intro.hidden = true;
    flow.hidden = false;
    layout.classList.add("flow-open");
    show(i);
  }
  function closeFlow() {
    flow.hidden = true;
    intro.hidden = false;
    layout.classList.remove("flow-open", "at-end");
    start.focus({ preventScroll: true });
  }
  start.addEventListener("click", () => openFlow(0));
  close.addEventListener("click", closeFlow);
  flow.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); closeFlow(); }
  });
  [back, skip, next].forEach((b) => b.addEventListener("click", () => {
    const go = b.dataset.stepGo;
    if (go === "back") show(step - 1);
    else if (go === "next" && step === STEPS.length - 1) closeFlow();
    else show(step + 1);   // Skip and Next both move on; answers are already saved
  }));
  // Enter in a text field goes to the next step instead of submitting
  form.addEventListener("submit", (e) => { e.preventDefault(); show(step + 1); });

  // ---- save on every change ----
  let mine = false;
  const save = () => { mine = true; saveProfile(readForm(form)); mine = false; };
  form.addEventListener("input", save);
  form.addEventListener("change", save);

  function refresh() {
    const p = loadProfile();
    const n = answeredSteps(p);
    summary.textContent = hasProfile(p) ? `You answered ${n} of 4 steps. Change them any time.` : "";
    start.lastChild.textContent = hasProfile(p) ? "Change my answers" : "Start the questions";
    $$('[data-opened="profile"]').forEach((el) => { el.textContent = n; });
    preview(prev, data);
  }
  document.addEventListener("profile", () => {
    if (!mine) fillForm(form, loadProfile());   // a load or clear from outside the form
    refresh();
  });

  // ---- backup buttons ----
  const say = (text, bad = false) => { msg.textContent = text; msg.classList.toggle("bad", bad); };
  backup.addEventListener("click", (e) => {
    const b = e.target.closest("[data-pf]");
    if (!b) return;
    if (b.dataset.pf === "download") {
      if (!hasProfile(loadProfile())) return say("There are no answers to download yet.", true);
      downloadProfile(loadProfile());
      say("Downloaded arabic-playbook-profile.json.");
    } else if (b.dataset.pf === "clear") {
      if (!hasProfile(loadProfile())) return say("There are no answers to clear.");
      if (!confirm("Clear all your answers from this browser? Download a copy first if you want to keep them.")) return;
      clearProfile();
      say("Your answers are cleared.");
    }
  });
  fileIn.addEventListener("change", async () => {
    const file = fileIn.files[0];
    fileIn.value = "";
    if (!file) return;
    try {
      const p = await readProfileFile(file);
      const { error } = safeSpeech(p, data);
      if (error) throw new Error("This file has answers the app does not know.");
      saveProfile(p);
      say(`Loaded your answers from ${file.name}.`);
    } catch (err) {
      say(`Could not load this file. ${err instanceof SyntaxError ? "It is not a profile file." : err.message}`, true);
    }
  });

  fillForm(form, loadProfile());
  show(0, false);
  refresh();
}

// ======================= "My speech" at the top of Speeches =======================
export function renderMySpeech(slot, data) {
  function draw() {
    const wasOpen = $("details.sec", slot)?.open;
    const p = loadProfile();
    if (!hasProfile(p)) {
      slot.replaceChildren(h("div", { class: "card me-cta" },
        h("span", { class: "tile t4", "aria-hidden": "true" }, icon(ICON.profile)),
        h("div", { class: "me-cta-text" },
          h("p", { class: "sec-title" }, "Make your own speech"),
          h("p", { class: "card-sub" }, "Set up your speech in My profile. The app writes a speech about your day, with words from the lessons only.")),
        h("button", { type: "button", class: "pill", "data-area": "profile" }, "Go to My profile")));
      return;
    }
    const { sp, error } = safeSpeech(p, data);
    if (error) { slot.replaceChildren(h("p", { class: "note", role: "alert" }, "Your speech could not be built. Check your answers in My profile.")); return; }
    const item = { id: "me", area: "speech", title: "My speech (from your answers)", unit: "" };
    const meta = `From your answers · ${sp.sentences.length} sentences · about ${sp.minutes} min`;
    const sec = speechSection(sp, item, meta, data.wordById, [
      h("p", { class: "note" }, RULE),
      h("p", { class: "me-edit" }, h("button", { type: "button", class: "pill ghost", "data-area": "profile" }, icon(ICON.profile), "Change my answers")),
    ]);
    sec.classList.add("me");
    sec.open = !!wasOpen;
    slot.replaceChildren(sec);
  }
  document.addEventListener("profile", draw);
  draw();
}


// the profile card at the top of the sidebar: initial, name and how far you are
export function setupProfileCard() {
  const card = $(".pcard");
  if (!card) return;
  const paint = () => {
    const p = loadProfile();
    const name = (p.name_en || "").trim();
    const n = answeredSteps(p);
    $(".pcard-avatar", card).textContent = name ? [...name][0].toUpperCase() : "?";
    $(".pcard-name", card).textContent = name || "Your profile";
    $(".pcard-sub", card).textContent = n ? `${n} of 4 steps done` : "Set up your speech";
  };
  paint();
  document.addEventListener("profile", paint);
}
