import { loadData } from "./data.js";
import { renderVocab, renderPractice, renderSpeeches } from "./views.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// ---- tabs (keep each tab's scroll position) ----
function setupTabs() {
  const scroll = {};
  let current = "vocab";
  $$(".tab-btn").forEach((btn) => btn.addEventListener("click", () => {
    const target = btn.dataset.target;
    scroll[current] = window.scrollY;
    $$(".tab-btn").forEach((b) => {
      const on = b === btn;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on);
    });
    $$(".panel").forEach((p) => { p.hidden = p.id !== target; });
    current = target;
    window.scrollTo({ top: scroll[target] || 0, behavior: "instant" });
  }));
  const nav = $("nav.tabs");
  const setNav = () => document.documentElement.style.setProperty("--navh", `${nav.offsetHeight - 1}px`);
  setNav();
  window.addEventListener("resize", setNav);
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

// ---- theme: auto, light, dark ----
function setupTheme() {
  const btn = $("#theme-btn");
  const modes = ["auto", "light", "dark"];
  let mode = localStorage.getItem("theme") || "auto";
  const apply = () => {
    if (mode === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.dataset.theme = mode;
    btn.textContent = `Theme: ${mode}`;
  };
  btn.addEventListener("click", () => {
    mode = modes[(modes.indexOf(mode) + 1) % modes.length];
    localStorage.setItem("theme", mode);
    apply();
  });
  apply();
}

async function start() {
  setupTheme();
  setupTabs();
  const status = $("#status");
  try {
    const data = await loadData();
    renderVocab($("#vocab"), data);
    renderPractice($("#practice"), data);
    renderSpeeches($("#speech"), data);
    setupToolbars();
    status.hidden = true;
  } catch (err) {
    status.textContent = `Could not load the data: ${err.message}`;
  }
}

// ---- offline: the service worker caches the app on the first visit ----
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch((err) => console.warn("Service worker failed:", err));
}

start();
