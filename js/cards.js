// Flashcards: spaced repetition on the word bank. Rated cards come back later (see srs.js).
// Three parts: the start screen (counts, choices), the card session, and the list of mistakes.
import { h } from "./dom.js";
import { icon, ICON, head } from "./views.js";
import { meanings } from "./dict.js";
import { buildQueue, counts, grade, mistakes, cardOf, resetCards, NEW_PER_DAY, GAPS } from "./srs.js";

const PREF = "ap-cards-pref";
const loadPref = () => { try { return { dir: "ar", unit: "all", ...JSON.parse(localStorage.getItem(PREF) || "{}") }; } catch { return { dir: "ar", unit: "all" }; } };
const savePref = (p) => localStorage.setItem(PREF, JSON.stringify(p));
const dayWord = (n) => (n === 1 ? "1 day" : `${n} days`);

export function renderCards(root, data) {
  const pref = loadPref();
  const unitList = [...new Set(data.words.map((w) => w.unit))].sort((a, b) => a - b);
  const eligible = () => data.words.filter((w) => w.ar && w.en && (pref.unit === "all" || w.unit <= Number(pref.unit)));

  const stage = h("div", { class: "fc-stage" });
  root.append(
    head("cards", data.words.length, "words", "Flashcards", "See a word, say it, then check. Cards you know come back later. Cards you miss come back today.", "started"),
    stage);

  // ---------- start screen ----------
  function home() {
    const words = eligible();
    const c = counts(words);
    const miss = mistakes(words);
    const queue = buildQueue(words);

    const unitSel = h("select", { id: "fc-unit", "aria-label": "Which units" },
      h("option", { value: "all" }, "All units"),
      ...unitList.map((u) => h("option", { value: u }, `Up to unit ${u}`)));
    unitSel.value = String(pref.unit);
    unitSel.addEventListener("change", () => { pref.unit = unitSel.value; savePref(pref); home(); });

    const dirSeg = h("div", { class: "seg", role: "group", "aria-label": "Card direction" },
      ...[["ar", "Arabic first"], ["en", "Meaning first"]].map(([v, t]) =>
        h("button", { type: "button", "aria-pressed": String(pref.dir === v), onclick: () => { pref.dir = v; savePref(pref); home(); } }, t)));

    stage.replaceChildren(
      h("section", { class: "card fc-start", "aria-labelledby": "fc-today" },
        h("h3", { id: "fc-today" }, "Today"),
        h("div", { class: "fc-counts" },
          stat(c.due, "to review"), stat(c.fresh, "new"), stat(c.known, "known"), stat(miss.length, "to fix")),
        queue.length
          ? h("button", { type: "button", class: "pill fc-go", onclick: () => session(queue, "Today's cards") }, icon("M8 5v14l11-7z"), `Start (${queue.length} cards)`)
          : h("p", { class: "card-sub" }, c.started ? "You are done for today. Come back tomorrow for the next cards." : "No cards for this choice."),
        h("p", { class: "card-sub" }, `Up to ${NEW_PER_DAY} new cards a day. Known cards come back after ${GAPS.slice(3).map(dayWord).join(", ")} and so on.`)),
      h("section", { class: "card fc-opts", "aria-label": "Choices" },
        h("label", { for: "fc-unit" }, "Words from"), unitSel,
        h("span", { class: "fc-lbl" }, "Show first"), dirSeg),
      mistakeCard(miss),
      h("p", { class: "card-sub fc-note" }, "Your progress stays only in this browser. ",
        h("button", { type: "button", class: "linklike", onclick: () => { if (confirm("Reset all flashcard progress?")) { resetCards(); home(); } } }, "Reset progress")));
  }

  const stat = (n, label) => h("p", { class: "fc-stat" }, h("strong", {}, n), h("span", {}, label));

  function mistakeCard(miss) {
    return h("section", { class: "card fc-miss", "aria-labelledby": "fc-miss-title" },
      h("div", { class: "card-head" }, h("h3", { id: "fc-miss-title" }, "Words to fix"),
        miss.length ? h("button", { type: "button", class: "pill ghost", onclick: () => session(miss.slice(0, 30), "Words to fix") }, "Practise these") : null),
      miss.length
        ? h("ul", { class: "fc-list" }, miss.slice(0, 40).map((w) => h("li", {},
            h("span", { class: "fc-list-ar", lang: "ar", dir: "rtl" }, w.ar),
            h("span", { class: "fc-list-en" }, w.en),
            h("span", { class: "level" }, `missed ${cardOf(w.id).lapses}`))))
        : h("p", { class: "card-sub" }, "Nothing here yet. Words you miss will wait here until you know them."));
  }

  // ---------- a session ----------
  function session(list, title) {
    const queue = [...list];
    const total = queue.length;
    let done = 0, missed = 0, shown = false;
    const face = h("div", { class: "fc-card", "aria-live": "polite" });
    const bar = h("div", { class: "fc-bar" }, h("span", {}));
    const count = h("p", { class: "fc-count" });
    const actions = h("div", { class: "fc-actions" });

    const front = (w) => pref.dir === "ar"
      ? h("p", { class: "fc-ar", lang: "ar", dir: "rtl" }, w.ar)
      : h("div", { class: "fc-en" }, meanings(w));
    const back = (w) => h("div", { class: "fc-back" },
      pref.dir === "ar" ? h("div", { class: "fc-en" }, meanings(w)) : h("p", { class: "fc-ar", lang: "ar", dir: "rtl" }, w.ar),
      h("p", { class: "fc-tr" }, w.tr),
      h("p", { class: "level" }, `Unit ${w.unit}`));

    function show() {
      shown = false;
      const w = queue[0];
      if (!w) return finish();
      bar.firstChild.style.width = `${(done / total) * 100}%`;
      count.textContent = `${queue.length} left`;
      face.replaceChildren(front(w));
      face.className = "fc-card";
      actions.replaceChildren(h("button", { type: "button", class: "pill fc-flip", onclick: flip }, "Show answer"));
      actions.firstChild.focus();
    }
    function flip() {
      if (shown || !queue[0]) return;
      shown = true;
      const w = queue[0];
      face.replaceChildren(front(w), h("hr", {}), back(w));
      face.classList.add("flipped");
      actions.replaceChildren(
        rate("again", "Again", "again"), rate("good", "Good", "good"), rate("easy", "Easy", "easy"));
      actions.querySelector("[data-g=good]").focus();
    }
    const rate = (g, label) => h("button", { type: "button", class: `pill fc-rate fc-${g}`, "data-g": g, onclick: () => answer(g) }, label,
      h("span", { class: "fc-key", "aria-hidden": "true" }, { again: "1", good: "2", easy: "3" }[g]));
    function answer(g) {
      const w = queue.shift();
      grade(w.id, g);
      if (g === "again") { missed++; queue.splice(Math.min(3, queue.length), 0, w); }   // it comes back in a few cards
      else done++;
      show();
    }
    function finish() {
      document.removeEventListener("keydown", keys);
      bar.firstChild.style.width = "100%";
      stage.replaceChildren(h("section", { class: "card fc-done" },
        h("h3", {}, "Session finished"),
        h("p", {}, `${total} cards, ${missed} missed once or more.`),
        h("button", { type: "button", class: "pill", onclick: home }, "Back to flashcards")));
    }
    function keys(e) {
      if (root.hidden || e.target.closest("input, select, textarea")) return;
      if (e.key === "Escape") { document.removeEventListener("keydown", keys); home(); return; }
      if (!shown && (e.key === " " || e.key === "Enter") && !e.target.closest("button")) { e.preventDefault(); flip(); }
      else if (shown && ["1", "2", "3"].includes(e.key)) answer(["again", "good", "easy"][Number(e.key) - 1]);
    }
    document.addEventListener("keydown", keys);

    stage.replaceChildren(h("section", { class: "card fc-session", "aria-label": title },
      h("div", { class: "fc-top" },
        h("button", { type: "button", class: "icon-btn", "aria-label": "Stop and go back", onclick: () => { document.removeEventListener("keydown", keys); home(); } }, icon("M6 6l12 12M18 6 6 18")),
        bar, count),
      face, actions));
    show();
  }

  document.addEventListener("areachange", (e) => { if (e.detail === "cards") home(); });
  home();
}
