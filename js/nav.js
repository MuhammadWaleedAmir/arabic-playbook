// Navigation: search, outline, unit list, "continue", progress, jumping to a section, phone drawer.
import { h } from "./dom.js";
import { secId } from "./views.js";
import { logDay } from "./home.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const AREA_NAMES = { home: "Home", vocab: "Vocabulary", practice: "Practice", speech: "Speeches", grammar: "Grammar", dictionary: "Dictionary", cards: "Flashcards", profile: "My profile" };
const LAST_KEY = "ap-last";
const SEEN_KEY = "ap-seen";

// One flat list of every section: {id, area, title, short, unit, topic}
export function buildIndex(data) {
  const topic = new Map(data.units.map((u) => [String(u.unit), u.topic]));
  const items = [
    ...data.vocab_groups.map((g) => ({ id: g.id, area: "vocab", title: g.title, short: g.title, unit: g.unit })),
    ...data.dialogues.map((d, i) => ({ id: d.id, area: "practice", title: `Scene ${i + 1}: ${d.title}`, short: `Scene ${i + 1}`, unit: d.unit })),
    ...data.speeches.map((s, i) => ({ id: s.id, area: "speech", title: `Speech ${i + 1}: ${s.title}`, short: s.title, unit: s.unit })),
    ...data.grammar.map((g) => ({ id: g.id, area: "grammar", title: g.title, short: g.title, unit: g.unit })),
  ];
  items.forEach((it) => { it.topic = topic.get(String(it.unit)) || ""; });
  return items;
}

export function setupNav(data, items, showArea) {
  const byId = new Map(items.map((it) => [it.id, it]));
  const seen = new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"));
  const inUnit = (n) => items.filter((it) => String(it.unit) === String(n));
  const sidebar = $("#sidebar");
  const inputs = $$("#search, #search-home");
  let area = "home";

  // ---- sidebar lists: sections of the current area, or the units on Home ----
  const outline = $("#outline");
  outline.append(...items.map((it) => h("li", { "data-id": it.id },
    h("a", { href: `#${secId(it.id)}`, "data-go": it.id },
      h("span", { class: "u", title: `Unit ${it.unit}: ${it.topic}` }, h("span", { class: "sr-only" }, "Unit "), it.unit),
      h("span", { class: "t" }, it.title),
      h("span", { class: "tag" }, AREA_NAMES[it.area])))));
  const unitList = $("#unit-list");
  unitList.append(...data.units.map((u) => h("li", { "data-unit": u.unit },
    h("a", { href: `#unit-${u.unit}`, "data-unit-go": u.unit },
      h("span", { class: "u" }, h("span", { class: "sr-only" }, "Unit "), u.unit),
      h("span", { class: "t" }, u.topic),
      h("span", { class: "ring sm", "aria-hidden": "true" })))));

  // ---- search: filters the sidebar and the unit path on Home ----
  const text = (it) => `${it.title} ${it.topic} unit ${it.unit} ${AREA_NAMES[it.area]}`.toLowerCase();
  function filter() {
    const q = (inputs[0].value || "").trim().toLowerCase();
    const hit = (it) => text(it).includes(q);
    const onHome = (area === "home" || area === "dictionary" || area === "cards" || area === "profile") && !q;
    let shown = 0;
    $$("li", outline).forEach((li) => {
      const it = byId.get(li.dataset.id);
      li.hidden = !(q ? hit(it) : it.area === area);
      if (!li.hidden) shown++;
    });
    outline.hidden = onHome;
    unitList.hidden = !onHome;
    outline.classList.toggle("searching", !!q);
    $("#outline-title").textContent = q ? "Search results" : onHome ? "Units" : `In ${AREA_NAMES[area]}`;
    $("#outline-empty").hidden = onHome || shown > 0;
    // Home path: keep units that match, light up matching chips
    let units = 0;
    $$(".path > .unit").forEach((li) => {
      const ok = !q || inUnit(li.dataset.unit).some(hit) || `unit ${li.dataset.unit}` === q;
      li.hidden = !ok;
      if (ok) units++;
    });
    $(".path")?.classList.toggle("searching", !!q);   // search shows every matching unit, not only the first 5
    $$(".uchip").forEach((c) => c.classList.toggle("is-hit", !!q && hit(byId.get(c.dataset.id))));
    $$("#home .empty").forEach((p) => { p.hidden = units > 0; });
    return q ? items.find(hit) : null;
  }
  inputs.forEach((inp) => {
    inp.addEventListener("input", () => {
      inputs.forEach((o) => { if (o !== inp) o.value = inp.value; });
      filter();
    });
    inp.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      const first = filter();
      if (first) goTo(first.id);
    });
  });

  // ---- progress: which sections were opened at least once ----
  function refreshProgress() {
    $$("details.sec").forEach((d) => d.classList.toggle("is-seen", seen.has(d.id.slice(4))));
    $$(".uchip").forEach((c) => c.classList.toggle("is-seen", seen.has(c.dataset.id)));
    data.units.forEach((u) => {
      const mine = inUnit(u.unit);
      const done = mine.filter((it) => seen.has(it.id)).length;
      const pct = mine.length ? Math.round((done / mine.length) * 100) : 0;
      $$(`li[data-unit="${u.unit}"]`).forEach((el) => el.style.setProperty("--pct", pct));
      const label = $(`#unit-${u.unit} .unit-progress`);
      if (label) label.textContent = `${done} of ${mine.length} opened`;
    });
    document.dispatchEvent(new CustomEvent("progress", { detail: { seen } }));   // home.js redraws its cards
  }

  // ---- continue where you left off ----
  function renderContinue() {
    const last = byId.get(localStorage.getItem(LAST_KEY));
    const it = last || items[0];
    $$(".continue").forEach((box) => {
      box.dataset.go = it.id;
      box.href = `#${secId(it.id)}`;
      $(".continue-label", box).textContent = last ? "Continue where you left off" : "Start here";
      $(".continue-title", box).textContent = it.title;
      $(".continue-meta", box).textContent = `${AREA_NAMES[it.area]} · Unit ${it.unit}: ${it.topic}`;
    });
    $$("a[aria-current]", outline).forEach((a) => a.removeAttribute("aria-current"));
    if (last) $(`a[data-go="${last.id}"]`, outline)?.setAttribute("aria-current", "true");
  }
  function markSeen(id) {
    seen.add(id);
    logDay();
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));
    localStorage.setItem(LAST_KEY, id);
    refreshProgress();
    renderContinue();
  }

  // ---- jump to a section or a unit ----
  const behavior = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
  function goTo(id) {
    const it = byId.get(id);
    const el = document.getElementById(secId(id));
    if (!it || !el) return;
    closeDrawer(false);
    showArea(it.area);
    el.open = true;
    el.scrollIntoView({ block: "start", behavior: behavior() });
    el.querySelector("summary").focus({ preventScroll: true });
    history.replaceState(null, "", `#${secId(id)}`);
    markSeen(id);
  }
  function goUnit(n) {
    closeDrawer(false);
    showArea("home");
    document.getElementById(`unit-${n}`)?.scrollIntoView({ block: "center", behavior: behavior() });
  }
  document.addEventListener("click", (e) => {
    const link = e.target.closest("[data-go]");
    if (link) { e.preventDefault(); goTo(link.dataset.go); return; }
    const unit = e.target.closest("[data-unit-go]");
    if (unit) { e.preventDefault(); goUnit(unit.dataset.unitGo); return; }
    // opening a section by hand counts as "opened" and "where you left off"
    const sum = e.target.closest("details.sec > summary");
    if (sum && !sum.parentElement.open && byId.has(sum.parentElement.id.slice(4))) markSeen(sum.parentElement.id.slice(4));   // not "My speech"
  });

  // ---- phone drawer (the sidebar slides in) ----
  const menuBtn = $("#menu-btn");
  const scrim = $("#scrim");
  const drawerOpen = () => sidebar.classList.contains("open");
  const isPhone = () => getComputedStyle(menuBtn).display !== "none";
  function openDrawer() {
    sidebar.classList.add("open");
    scrim.hidden = false;
    menuBtn.setAttribute("aria-expanded", "true");
    document.body.classList.add("lock");
    $$(".app-main, .bottombar").forEach((el) => { el.inert = true; });
    $("#search").focus();
  }
  function closeDrawer(returnFocus = true) {
    if (!drawerOpen()) return;
    sidebar.classList.remove("open");
    scrim.hidden = true;
    menuBtn.setAttribute("aria-expanded", "false");
    document.body.classList.remove("lock");
    $$(".app-main, .bottombar").forEach((el) => { el.inert = false; });
    if (returnFocus) menuBtn.focus();
  }
  menuBtn.addEventListener("click", () => (drawerOpen() ? closeDrawer() : openDrawer()));
  scrim.addEventListener("click", () => closeDrawer());
  $("#close-drawer").addEventListener("click", () => closeDrawer());
  $$("#sidebar [data-area]").forEach((b) => b.addEventListener("click", () => closeDrawer(false)));

  // keys: Escape closes the drawer, "/" or Ctrl/Cmd+K opens search
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeDrawer();
    const slash = e.key === "/" && !e.target.closest("input, textarea");
    const cmdK = e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey);
    if (!slash && !cmdK) return;
    e.preventDefault();
    if (isPhone()) openDrawer(); else $("#search").focus();
  });
  $$(".kbd-hint").forEach((k) => { if (/Mac|iPhone|iPad/.test(navigator.platform)) k.textContent = "⌘K"; });

  document.addEventListener("areachange", (e) => { area = e.detail; filter(); });
  refreshProgress();
  renderContinue();
  filter();

  // deep link: index.html#sec-d03 opens scene 3
  const fromHash = location.hash.replace("#sec-", "");
  if (byId.has(fromHash)) goTo(fromHash);
}
