// Home: a bento dashboard. Continue card with the course bar and daily activity, stat cards,
// study areas, a progress "flower" and the unit path with progress rings.
// nav.js fires a "progress" event whenever a topic is opened; update() redraws the numbers.
import { h } from "./dom.js";
import { secId, icon, ICON } from "./views.js";
import { flower, updateFlower, activity, streak, dayKey } from "./charts.js";
import { lookedCount } from "./dict.js";
import { answeredSteps } from "./profile.js";
import { aboutCard, shareCard } from "./about.js";
import { startedCount } from "./srs.js";

const KIND = { vocab: "Words", practice: "Dialogue", speech: "Speech", grammar: "Grammar" };
const AREAS = [
  { id: "vocab", name: "Vocabulary", tint: "t1", unit: "topics" },
  { id: "practice", name: "Practice Test", tint: "t2", unit: "scenes" },
  { id: "speech", name: "Speeches", tint: "t3", unit: "speeches" },
  { id: "grammar", name: "Grammar", tint: "t4", unit: "topics" },
  { id: "dictionary", name: "Dictionary", tint: "t5", unit: "words", sub: "words looked up" },
  { id: "cards", name: "Flashcards", tint: "t5", unit: "words", sub: "words started" },
  { id: "profile", name: "My profile", tint: "t3", unit: "steps", sub: "steps answered" },
];
// planned areas, shown greyed out so students know what is coming
const SOON = [];
const DAYS_KEY = "ap-days";
const BARS = "M6 18v-4M12 18V10M18 18V6";
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// study days, saved as "2026-12-09" strings
const loadDays = () => new Set(JSON.parse(localStorage.getItem(DAYS_KEY) || "[]"));
export function logDay() {
  const days = loadDays();
  days.add(dayKey(new Date()));
  localStorage.setItem(DAYS_KEY, JSON.stringify([...days].sort().slice(-400)));
}

// ---- cards ----
function hero(total) {
  return h("section", { class: "card hero", "aria-label": "Continue and course progress" },
    h("a", { class: "continue big", href: "#" },
      h("span", { class: "continue-head" }, icon(ICON.play, "fill-icon"), h("span", { class: "continue-label" }, "Start here")),
      h("span", { class: "continue-title" }),
      h("span", { class: "continue-meta" }),
      h("span", { class: "pill continue-go" }, "Go", icon(ICON.chev))),
    h("p", { class: "delta" }, h("strong", { id: "course-pct" }, "0%"), " of the course opened"),
    h("div", { class: "meter", role: "progressbar", "aria-label": "Topics opened", "aria-valuemin": 0, "aria-valuemax": total, "aria-valuenow": 0 },
      h("span", { class: "meter-fill" }, h("span", { class: "meter-min" }, "0")),
      h("span", { class: "meter-rest" }, h("span", { class: "meter-max" }, total))),
    h("div", { class: "activity" },
      h("div", { class: "legend", "aria-hidden": "true" },
        h("span", {}, h("i", { class: "dot" }), "No study"), h("span", {}, h("i", { class: "dot on" }), "Studied")),
      h("div", { class: "act-body" },
        h("h3", {}, "Daily study ", h("br"), "activity"),
        h("p", { class: "sr-only", id: "act-summary" }),
        h("div", { class: "act-grid" }))));
}

const stat = (tint, path, id, cap, deltaId) => h("article", { class: "card stat" },
  h("span", { class: `tile ${tint}` }, icon(path)),
  h("p", { class: "stat-num", id }, "0"),
  h("p", { class: "stat-cap" }, cap),
  h("p", { class: "stat-delta", id: deltaId }));

function areasCard(items, words) {
  return h("section", { class: "card areas-card", "aria-labelledby": "areas-title" },
    h("div", { class: "card-head" },
      h("h2", { id: "areas-title" }, "Study areas"),
      h("p", { class: "card-sub" }, h("strong", {}, items.length), " topics in all")),
    h("ul", { class: "rows" }, AREAS.map((a) => h("li", {},
      h("button", { type: "button", class: "row", "data-area": a.id },
        h("span", { class: `tile ${a.tint}` }, icon(ICON[a.id])),
        h("span", { class: "row-text" }, h("span", { class: "row-title" }, a.name),
          h("span", { class: "row-sub" }, h("span", { "data-opened": a.id }, "0"), ` ${a.sub || "opened"}`)),
        h("span", { class: "row-num" }, a.id === "dictionary" || a.id === "cards" ? words : a.id === "profile" ? 4 : items.filter((it) => it.area === a.id).length, h("span", { class: "sr-only" }, ` ${a.unit}`))))),
      SOON.map((a) => h("li", { class: "row soon" },
        h("span", { class: `tile ${a.tint}` }, icon(a.icon)),
        h("span", { class: "row-text" }, h("span", { class: "row-title" }, a.name), h("span", { class: "row-sub" }, a.sub)),
        h("span", { class: "level" }, "Soon")))));
}

function trendsCard() {
  return h("section", { class: "card trends", "aria-labelledby": "trends-title" },
    h("div", { class: "card-head" }, h("h2", { id: "trends-title" }, icon(ICON.star), "Progress overview")),
    h("div", { class: "flower-wrap" }),
    h("ul", { class: "sr-only", id: "trends-list" }),
    h("p", { class: "card-sub soon-note" }, "Each petal fills as you study that area."));
}

// A unit row: number tile, topic, topic count chip, ring. Below it: links to each topic.
function unitRow(unit, items) {
  const chips = items.map((it) => h("li", {},
    h("a", { class: "uchip", href: `#${secId(it.id)}`, "data-go": it.id, "data-id": it.id },
      icon(ICON[it.area]),
      h("span", { class: "uchip-text" }, h("span", { class: "sr-only" }, `${KIND[it.area]}: `), it.short),
      h("span", { class: "uchip-seen" }, icon(ICON.check), h("span", { class: "sr-only" }, "opened before")))));
  // the row is a toggle button (inside the heading) that shows the topic links
  return h("li", { class: "unit", id: `unit-${unit.unit}`, "data-unit": unit.unit },
    h("h3", {}, h("button", { type: "button", class: "unit-row", "aria-expanded": "false", "aria-controls": `uchips-${unit.unit}` },
      h("span", { class: `tile t${((unit.unit - 1) % 5) + 1}`, "aria-hidden": "true" }, unit.unit),
      h("span", { class: "unit-text" },
        h("span", { class: "unit-topic" }, h("span", { class: "sr-only" }, `Unit ${unit.unit}: `), unit.topic),
        h("span", { class: "unit-progress" })),
      h("span", { class: "level" }, icon(BARS), `${items.length} topic${items.length > 1 ? "s" : ""}`),
      h("span", { class: "unit-ring", "aria-hidden": "true" }, h("span", { class: "ring" }), h("span", { class: "pct" })),
      h("span", { class: "chev" }, icon(ICON.chev)))),
    h("ul", { class: "uchips", id: `uchips-${unit.unit}` }, chips));
}

function expand(li, open = true) {
  if (!li) return;
  li.classList.toggle("open", open);
  li.querySelector(".unit-row").setAttribute("aria-expanded", String(open));
}

function unitsCard(data, items) {
  const byUnit = (n) => items.filter((it) => String(it.unit) === String(n));
  return h("section", { class: "card units-card", "aria-labelledby": "units-title" },
    h("div", { class: "card-head" },
      h("h2", { id: "units-title" }, icon(ICON.path), "Your unit path"),
      h("div", { class: "seg", role: "group", "aria-label": "Show units" },
        h("button", { type: "button", "data-units": "all", "aria-pressed": "true" }, "All"),
        h("button", { type: "button", "data-units": "started", "aria-pressed": "false" }, "Started"))),
    h("div", { class: "search home-search" },
      h("label", { for: "search-home", class: "sr-only" }, "Search units and topics"),
      h("input", { id: "search-home", type: "search", placeholder: "Search units and topics", autocomplete: "off", enterkeyhint: "go" }),
      icon(ICON.search)),
    h("p", { class: "empty", hidden: true }, icon(ICON.search), h("span", {}, "No topics match. Try a unit number or an English word.")),
    h("ol", { class: "path collapsed", id: "path", "aria-label": "Units" }, data.units.map((u) => unitRow(u, byUnit(u.unit)))),
    h("div", { class: "show-all-wrap" },
      h("button", { type: "button", class: "pill ghost show-all", "aria-expanded": "false", "aria-controls": "path" }, `Show all ${data.units.length} units`)));
}

export function renderHome(root, data, items) {
  root.append(
    h("header", { class: "hello" },
      h("div", {},
        h("h2", { id: "h-home" }, "Your Arabic path"),
        h("p", { class: "lead" }, "Al-Arabiyya Bayna Yadayka, unit by unit.")),
      h("p", { class: "hello-ar", lang: "ar", dir: "rtl" }, "السَّلَامُ عَلَيْكُمْ")),
    h("div", { class: "bento" },
      hero(items.length),
      areasCard(items, data.words.length.toLocaleString("en")),
      h("div", { class: "stats" },
        stat("t2", ICON.check, "seen-count", "topics opened", "seen-delta"),
        stat("t1", ICON.vocab, "word-count", "words in the bank", "word-delta"),
        stat("t5", ICON.path, "unit-count", "units reached", "unit-delta"),
        stat("t3", ICON.flame, "streak-count", "days in a row", "streak-delta")),
      unitsCard(data, items),
      trendsCard(),
      shareCard(),
      aboutCard()));

  $("#word-count", root).textContent = data.words.length.toLocaleString("en");
  $("#word-delta", root).textContent = `across ${data.units.length} units`;
  const fl = flower(petals(items, new Set(), data.words.length));
  $(".flower-wrap", root).append(fl);

  // All | Started filter on the unit path
  $$("[data-units]", root).forEach((b) => b.addEventListener("click", () => {
    $$("[data-units]", root).forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
    $(".path", root).classList.toggle("only-started", b.dataset.units === "started");
  }));

  // unit rows open and close; jumping to a unit from the sidebar opens it
  root.addEventListener("click", (e) => {
    const row = e.target.closest(".unit-row");
    if (row) expand(row.closest(".unit"), row.getAttribute("aria-expanded") !== "true");
  });
  document.addEventListener("click", (e) => {
    const go = e.target.closest("[data-unit-go]");
    if (!go) return;
    const li = document.getElementById(`unit-${go.dataset.unitGo}`);
    if (li && !li.classList.contains("near")) showAll(true);   // a jump always reveals its unit
    expand(li);
  });

  // only the next 5 units show at first, starting with the one you are working on
  const path = $(".path", root);
  const more = $(".show-all", root);
  const showAll = (open) => {
    path.classList.toggle("collapsed", !open);
    more.setAttribute("aria-expanded", String(open));
    more.textContent = open ? "Show fewer" : `Show all ${data.units.length} units`;
  };
  more.addEventListener("click", () => showAll(path.classList.contains("collapsed")));
  const last = items.find((it) => it.id === localStorage.getItem("ap-last")) || items[0];
  const units = $$(".path > .unit", root);
  const at = Math.max(0, units.findIndex((li) => li.dataset.unit === String(last.unit)));
  const start = Math.min(at, Math.max(0, units.length - 5));
  units.slice(start, start + 5).forEach((li) => li.classList.add("near"));
  expand(units[at], true);   // open the unit you are working on

  document.addEventListener("progress", (e) => update(root, data, items, e.detail.seen, fl));
  // looking up a word updates the Dictionary numbers and petal
  const again = () => update(root, data, items, new Set(JSON.parse(localStorage.getItem("ap-seen") || "[]")), fl);
  document.addEventListener("lookup", again);
  document.addEventListener("cards", again);
  document.addEventListener("profile", again);   // My profile answers count on the Study areas row
}

// six petals: three live areas, three coming soon
function petals(items, seen, words) {
  const lookedShare = (n) => Math.min(1, lookedCount() / n);
  const share = (area) => {
    const mine = items.filter((it) => it.area === area);
    return mine.filter((it) => seen.has(it.id)).length / mine.length;
  };
  return [
    { label: "Vocabulary", value: share("vocab") }, { label: "Practice", value: share("practice") },
    { label: "Speeches", value: share("speech") }, { label: "Flashcards", value: Math.min(1, startedCount() / words) },
    { label: "Dictionary", value: lookedShare(words) }, { label: "Grammar", value: share("grammar") },
  ];
}

function update(root, data, items, seen, fl) {
  const n = items.filter((it) => seen.has(it.id)).length;
  const pct = Math.round((n / items.length) * 100);
  $("#seen-count").textContent = n;
  $("#seen-delta").innerHTML = "";
  $("#seen-delta").append(h("strong", {}, `${pct}%`), ` of ${items.length} topics`);
  $("#course-pct").textContent = `${pct}%`;
  const meter = $(".meter", root);
  meter.setAttribute("aria-valuenow", n);
  meter.style.setProperty("--pct", pct);

  const started = data.units.filter((u) => items.some((it) => String(it.unit) === String(u.unit) && seen.has(it.id))).length;
  $("#unit-count").textContent = started;
  $("#unit-delta").textContent = `of ${data.units.length} units`;
  $$(".path > .unit", root).forEach((li) => {
    li.classList.toggle("is-started", items.some((it) => String(it.unit) === li.dataset.unit && seen.has(it.id)));
  });

  const days = loadDays();
  const run = streak(days);
  const today = days.has(dayKey(new Date()));
  $("#streak-count").textContent = run;
  const sd = $("#streak-delta");
  sd.textContent = today ? "Studied today" : "Open a topic today";
  sd.classList.toggle("up", today);
  const act = activity(days);
  $(".act-grid", root).replaceChildren(act.el);
  $("#act-summary").textContent = `You studied on ${act.count} days in the last three months.`;

  AREAS.forEach((a) => $$(`[data-opened="${a.id}"]`).forEach((el) => {
    el.textContent = a.id === "dictionary" ? lookedCount() : a.id === "cards" ? startedCount() : a.id === "profile" ? answeredSteps() : items.filter((it) => it.area === a.id && seen.has(it.id)).length;
  }));
  const ps = petals(items, seen, data.words.length);
  updateFlower(fl, ps);
  $("#trends-list").replaceChildren(...ps.map((p) => h("li", {}, `${p.label}: ${p.value == null ? "coming soon" : `${Math.round(p.value * 100)}% opened`}`)));
}
