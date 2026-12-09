// Draws the three tabs from the data. Nothing here knows any Arabic text.
import { h } from "./dom.js";

const section = (title, body, cls = "") =>
  h("details", { class: `sec ${cls}`.trim() }, h("summary", {}, title), h("div", { class: "sec-body" }, body));

const note = (text) => h("div", { class: "note" }, text);

// ---- word by word table, generated from the word bank ----
function wordTable(ids, wordById) {
  const rows = ids.map((id) => {
    const w = wordById.get(id);
    return h("tr", {},
      h("td", { class: "wa", lang: "ar", dir: "rtl" }, w.ar),
      h("td", { class: "wt" }, w.tr),
      h("td", { class: "we" }, w.en));
  });
  return h("table", { class: "wordtable" },
    h("thead", {}, h("tr", {}, h("th", {}, "Arabic"), h("th", {}, "Translit"), h("th", {}, "English"))),
    h("tbody", {}, rows));
}

// ---- Vocabulary ----
function vocabRows(group, wordById) {
  return group.rows.map((r) => {
    if (r.word) {
      const w = wordById.get(r.word);
      return h("tr", {}, h("td", { class: "ar", lang: "ar" }, w.ar), h("td", { class: "tr" }, w.tr), h("td", {}, w.en));
    }
    const ws = r.words.map((id) => wordById.get(id));
    return h("tr", {}, h("td", { class: "ar", lang: "ar" }, ws.map((w) => w.ar).join(" / ")),
      h("td", { class: "tr" }, ws.map((w) => w.tr).join(" / ")), h("td", {}, r.en));
  });
}

function vocabGroup(group, wordById) {
  let table;
  if (group.kind === "grid") {
    const rows = group.rows.map((cells) => h("tr", {}, cells.map((c) =>
      c.ar != null ? h("td", { class: "ar", lang: "ar" }, c.ar) : h("td", {}, c.en))));
    table = h("table", {}, h("thead", {}, h("tr", {}, group.headers.map((t) => h("th", {}, t)))), h("tbody", {}, rows));
  } else {
    table = h("table", {},
      h("thead", {}, h("tr", {}, h("th", {}, "Arabic"), h("th", {}, "Transliteration"), h("th", {}, "English"))),
      h("tbody", {}, vocabRows(group, wordById)));
  }
  return section(group.title, [group.note && note(group.note), h("div", { class: "tablewrap" }, table)]);
}

export function renderVocab(root, data) {
  root.append(toolbar(false),
    note("Tap or click a word to hear yourself say it out loud before checking. Tables are grouped by topic."),
    ...data.vocab_groups.map((g) => vocabGroup(g, data.wordById)));
}

// ---- Practice (dialogues) ----
function dialogueLine(line, wordById) {
  return h("div", { class: "line" },
    h("span", { class: "speaker" }, line.who),
    h("div", { class: "prompt" }, h("span", { class: "pn" }, `${line.n}. `), h("span", { class: "pen" }, line.en)),
    h("div", { class: "ar-copy", lang: "ar", dir: "rtl" }, line.ar),
    h("details", { class: "answer" }, h("summary", {}, "Show answer"),
      h("div", { class: "arabic-answer", lang: "ar", dir: "rtl" }, line.ar),
      wordTable(line.words, wordById)));
}

export function renderPractice(root, data) {
  root.append(toolbar(true),
    note("Two people only: A is your partner. B is you. Say the Arabic out loud from the English line, then tap the answer to check. Go through it once as B, then switch and play A."),
    ...data.dialogues.map((d, i) =>
      section(`Scene ${i + 1} — ${d.title}`, d.lines.map((l) => dialogueLine(l, data.wordById)), "scene")));
}

// ---- Speeches ----
function speechSentence(s, i, wordById) {
  return h("div", { class: "line" },
    h("div", { class: "prompt" }, h("span", { class: "pn" }, `${i + 1}. `), h("span", { class: "pen" }, s.en)),
    h("div", { class: "arabic-answer", lang: "ar", dir: "rtl" }, s.ar),
    h("details", { class: "answer" }, h("summary", {}, "Word by word"), wordTable(s.words, wordById)));
}

export function renderSpeeches(root, data) {
  root.append(toolbar(true),
    ...data.speeches.map((sp, i) => {
      const whole = sp.sentences.map((s) => s.ar).join(" ");
      const minutes = sp.minutes ? ` (about ${sp.minutes} minutes)` : "";
      return section(`Part ${i + 1}: ${sp.title}${minutes}`, [
        ...sp.notes.map(note),
        h("details", { class: "answer" }, h("summary", {}, "Show the whole speech in one go"),
          h("div", { class: "arabic-answer", lang: "ar", dir: "rtl" }, whole)),
        ...sp.sentences.map((s, j) => speechSentence(s, j, data.wordById)),
      ], "scene");
    }));
}

// ---- toolbar: Expand all, Collapse all, and the English / Arabic checkboxes ----
function toolbar(withChecks) {
  return h("div", { class: "toolbar" },
    h("button", { type: "button", class: "tb", "data-act": "expand" }, "Expand all"),
    h("button", { type: "button", class: "tb", "data-act": "collapse" }, "Collapse all"),
    withChecks && h("span", { class: "tbsep" }),
    withChecks && h("label", { class: "tbl" }, h("input", { type: "checkbox", "data-show": "en" }), " English"),
    withChecks && h("label", { class: "tbl" }, h("input", { type: "checkbox", "data-show": "ar" }), " Arabic"));
}
