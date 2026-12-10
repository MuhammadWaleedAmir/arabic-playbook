// Starts the app: theme, areas, toolbars, home, navigation and the offline service worker.
import { loadData } from "./data.js";
import { renderVocab, renderPractice, renderSpeeches, renderGrammar } from "./views.js";
import { renderHome } from "./home.js";
import { renderDictionary, setupWordCard } from "./dict.js";
import { renderCards } from "./cards.js";
import { buildIndex, setupNav } from "./nav.js";
import { applySizes } from "./prefs.js";
import { renderProfile, renderMySpeech, setupProfileCard } from "./profile.js";
import { setupAbout } from "./about.js";
import { applyTrail } from "./playful.js";
import { setupCat } from "./cat.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const root = document.documentElement;
applySizes();   // saved reading sizes, before anything is drawn

// ---- areas: Home, Vocabulary, Practice, Speeches, Grammar, Dictionary, My profile. Each keeps its own scroll position ----
const scroll = {};
let current = null;

function showArea(area) {
  if (area === current) return;
  if (current) scroll[current] = window.scrollY;
  $$(".panel").forEach((p) => { p.hidden = p.id !== area; });
  $$(".areas [data-area], .pcard[data-area], .bottombar [data-area]").forEach((b) => b.setAttribute("aria-current", b.dataset.area === area ? "page" : "false"));
  current = area;
  window.scrollTo({ top: scroll[area] || 0, behavior: "instant" });
  measureToolbar();
  document.dispatchEvent(new CustomEvent("areachange", { detail: area }));
}

// sections scroll in below the sticky toolbar, not under it
function measureToolbar() {
  const tb = current && $(`#${current} .toolbar`);
  root.style.setProperty("--tbh", `${tb ? tb.offsetHeight : 0}px`);
}

// ---- toolbars. Defaults: Practice has Arabic off, Speeches has both on ----
const DEFAULT_SHOW = { practice: { en: true, ar: false }, speech: { en: true, ar: true } };

function setupToolbars() {
  $$(".toolbar").forEach((tb) => {
    const panel = tb.closest(".panel");
    $$("button[data-act]", tb).forEach((btn) => btn.addEventListener("click", () => {
      const open = btn.dataset.act === "expand";
      $$("details.sec", panel).forEach((d) => { d.open = open; });
    }));
    $$("input[data-show]", tb).forEach((cb) => {
      const kind = cb.dataset.show;
      cb.checked = DEFAULT_SHOW[panel.id][kind];
      const apply = () => panel.classList.toggle(`hide-${kind}`, !cb.checked);
      cb.addEventListener("change", apply);
      apply();
    });
  });
}

// ---- theme: one round button (sidebar top on desktop, top bar on phones) cycles auto, light, dark ----
const THEME_ICON = {
  auto: '<circle cx="12" cy="12" r="8"/><path class="fill" d="M12 4a8 8 0 0 1 0 16z"/>',
  light: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  dark: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
};
function setupTheme() {
  const modes = ["auto", "light", "dark"];
  let mode = localStorage.getItem("theme") || "auto";
  const apply = () => {
    if (mode === "auto") root.removeAttribute("data-theme");
    else root.dataset.theme = mode;
    $$(".theme-btn").forEach((b) => {
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${THEME_ICON[mode]}</svg><span class="theme-label sr-only">Theme: ${mode}</span>`;
      b.setAttribute("aria-label", `Theme: ${mode}. Change theme`);
      b.title = `Theme: ${mode} (click to change)`;
    });
  };
  $$(".theme-btn").forEach((b) => b.addEventListener("click", () => {
    mode = modes[(modes.indexOf(mode) + 1) % modes.length];
    localStorage.setItem("theme", mode);
    apply();
  }));
  apply();
}

async function start() {
  setupTheme();
  setupAbout();   // works even if the data does not load
  applyTrail();   // the paw trail (desktop mouse only), loaded only when it is on
  // any [data-area] button opens that area (nav bars and the Home "Study areas" card)
  document.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-area]");
    if (b) showArea(b.dataset.area);
  });
  showArea("home");
  window.addEventListener("resize", measureToolbar);
  const status = $("#status");
  try {
    const data = await loadData();
    const items = buildIndex(data);
    data.index = new Map(items.map((it) => [it.id, it]));
    renderHome($("#home"), data, items);
    renderVocab($("#vocab"), data);
    renderPractice($("#practice"), data);
    renderSpeeches($("#speech"), data);
    renderGrammar($("#grammar"), data);
    renderDictionary($("#dictionary"), data);
    renderCards($("#cards"), data);
    renderProfile($("#profile"), data);
    setupProfileCard();
    renderMySpeech($("#my-speech"), data);
    setupWordCard(data);
    setupCat(data);   // the greeting and the cat friend (it waits 1.2 s, and only shows once a day)
    setupToolbars();
    $$("[data-count]").forEach((el) => {
      el.textContent = el.dataset.count === "dictionary" || el.dataset.count === "cards" ? data.words.length.toLocaleString("en") : items.filter((it) => it.area === el.dataset.count).length;
    });
    setupNav(data, items, showArea);
    measureToolbar();
    status.hidden = true;
  } catch (err) {
    status.classList.add("error");
    status.textContent = `Could not load the data: ${err.message}`;
    console.error(err);
  }
}

// ---- offline: the service worker caches the app on the first visit ----
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch((err) => console.warn("Service worker failed:", err));
}

start();
