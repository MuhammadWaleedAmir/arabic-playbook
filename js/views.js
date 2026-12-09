// Draws Vocabulary, Practice and Speeches from the data. Nothing here knows any Arabic text.
import { h } from "./dom.js";
import { tappable, wordSpan, speakBtn } from "./dict.js";
import { presentButton } from "./present.js";

export const secId = (id) => `sec-${id}`;

// Small inline SVG icon from a path string (no image files needed)
export function icon(d, cls = "") {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  if (cls) svg.setAttribute("class", cls);
  const p = document.createElementNS(ns, "path");
  p.setAttribute("d", d);
  svg.append(p);
  return svg;
}
export const ICON = {
  chev: "m9 6 6 6-6 6",
  check: "m5 12 5 5 9-10",
  vocab: "M4 4h5a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-5a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h6z",
  practice: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z",
  speech: "M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
  search: "M16.5 16.5 20 20M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14z",
  play: "M8 5v14l11-7z",
  star: "m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z",
  path: "M5 21V4M5 4h11l-2 4 2 4H5",
  grammar: "M4 5h16M4 10h10M4 15h16M4 20h8",
  dictionary: "M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM4 21V5M9 8h6",
  cards: "M4 7h12v12H4zM8 3h12v12",
  flame: "M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 2 1.5 3 2.5 3 0-3-1-5 0-8z",
  profile: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0",
};
const TINT = { vocab: "t1", practice: "t2", speech: "t3", grammar: "t4" };

// One collapsible section: tinted area tile, title and meta, "opened" check, round chevron.
// Title and unit come from the shared index (nav.js).
export function section(item, meta, body, cls = "") {
  return h("details", { class: `sec ${cls}`.trim(), id: secId(item.id), "data-unit": item.unit },
    h("summary", {},
      h("span", { class: `tile ${TINT[item.area]}`, "aria-hidden": "true" }, icon(ICON[item.area])),
      h("span", { class: "sec-text" },
        h("span", { class: "sec-title" }, item.title),
        h("span", { class: "sec-meta" }, meta)),
      h("span", { class: "seen", title: "Opened before" }, icon(ICON.check), h("span", { class: "sr-only" }, "opened before")),
      h("span", { class: "chev" }, icon(ICON.chev))),
    h("div", { class: "sec-body" }, body));
}

export const note = (text) => h("p", { class: "note" }, text);
// Page head card: title and lead on the left, a big "opened" number on the right
export const head = (id, total, word, title, lead, verb = "opened") => h("header", { class: "phead card" },
  h("div", { class: "phead-text" },
    h("p", { class: "level kicker" }, icon(ICON[id]), `${total} ${word}`),
    h("h2", { id: `h-${id}` }, title),
    h("p", { class: "lead" }, lead)),
  h("div", { class: "phead-stat" },
    h("p", { class: "stat-num", "data-opened": id }, "0"),
    h("p", { class: "stat-cap" }, `of ${total} ${verb}`)));

// ---- word by word table, generated from the word bank ----
function wordTable(ids, wordById) {
  const rows = ids.map((id) => {
    const w = wordById.get(id);
    return h("tr", {},
      h("td", { class: "wa", lang: "ar", dir: "rtl" }, wordSpan(id, w.ar)),
      h("td", { class: "wt" }, w.tr),
      h("td", { class: "we" }, w.en));
  });
  return h("div", { class: "wordwrap" }, h("table", { class: "wordtable" },
    h("thead", {}, h("tr", {}, h("th", {}, "Arabic"), h("th", {}, "Translit"), h("th", {}, "English"))),
    h("tbody", {}, rows)));
}

// ---- Vocabulary (groups arrive sorted by unit, see data.js) ----
function vocabRows(group, wordById) {
  return group.rows.map((r) => {
    const ids = r.word ? [r.word] : r.words;
    const ws = ids.map((id) => wordById.get(id));
    return h("tr", {},
      h("td", { class: "ar", lang: "ar", dir: "rtl" }, ws.flatMap((w, i) => [i ? " / " : "", wordSpan(w.id, w.ar)])),
      h("td", { class: "tr" }, ws.map((w) => w.tr).join(" / ")),
      h("td", { class: "en" }, r.en || ws[0].en));
  });
}

function vocabGroup(group, data) {
  let table;
  if (group.kind === "grid") {
    const rows = group.rows.map((cells) => h("tr", {}, cells.map((c) =>
      c.ar != null ? h("td", { class: "ar", lang: "ar", dir: "rtl" }, c.ar) : h("td", {}, c.en))));
    table = h("table", { class: "vtable grid" },
      h("thead", {}, h("tr", {}, group.headers.map((t) => h("th", {}, t)))), h("tbody", {}, rows));
  } else {
    table = h("table", { class: "vtable" },
      h("thead", {}, h("tr", {}, h("th", {}, "Arabic"), h("th", {}, "How to say it"), h("th", {}, "English"))),
      h("tbody", {}, vocabRows(group, data.wordById)));
  }
  const item = data.index.get(group.id);
  return section(item, `Unit ${item.unit} · ${group.rows.length} rows`,
    [group.note && note(group.note), h("div", { class: "tablewrap" }, table)]);
}

export function renderVocab(root, data) {
  root.append(
    head("vocab", data.vocab_groups.length, "topics", "Vocabulary", "Words grouped by topic, in unit order. Say each word out loud before you look at the meaning."),
    toolbar(false),
    ...data.vocab_groups.map((g) => vocabGroup(g, data)));
}

// ---- Practice: a chat. A is your partner (left), B is you (right) ----
function bubble(line, wordById) {
  const you = line.who === "B";
  return h("div", { class: `line bubble ${you ? "you" : "them"}` },
    h("p", { class: "who" }, you ? `You (B) · ${line.n}` : `Partner (${line.who}) · ${line.n}`),
    h("p", { class: "prompt pen" }, line.en),
    h("p", { class: "ar-copy", lang: "ar", dir: "rtl" }, tappable(line.ar, line.words, wordById)),
    h("details", { class: "answer" }, h("summary", {}, "Show answer"),
      h("p", { class: "arabic-answer", lang: "ar", dir: "rtl" }, line.ar),   // the table below has the meanings
      wordTable(line.words, wordById)));
}

export function renderPractice(root, data) {
  root.append(
    head("practice", data.dialogues.length, "scenes", "Practice Test", "Your partner speaks on the left. You are B, on the right. Read the English, say the Arabic out loud, then check."),
    toolbar(true),
    ...data.dialogues.map((d) => section(data.index.get(d.id), `Unit ${d.unit} · ${d.lines.length} lines`,
      h("div", { class: "chat" }, d.lines.map((l) => bubble(l, data.wordById))), "card")));
}

// ---- Speeches: numbered sentences ----
export function speechSentence(s, i, wordById) {
  return h("div", { class: "line sent" },
    h("div", { class: "num" }, i + 1),
    h("div", { class: "line-main" },
      h("p", { class: "prompt pen" }, s.en),
      h("div", { class: "speak-row" },
        h("p", { class: "arabic-answer", lang: "ar", dir: "rtl" }, tappable(s.ar, s.words, wordById)),
        speakBtn(s.ar, "Speak this sentence"),
        h("p", { class: "dr-voice", hidden: true, role: "status" }, "No Arabic voice found on this device.")),
      h("details", { class: "answer" }, h("summary", {}, "Word by word"), wordTable(s.words, wordById))));
}

// One speech card: notes, the whole speech, then numbered sentences. Also used for "My speech" (profile.js).
export function speechSection(sp, item, meta, wordById, extra = []) {
  const whole = sp.sentences.map((s) => s.ar).join(" ");
  return section(item, meta, [
    ...extra,
    ...sp.notes.map(note),
    h("div", { class: "present-row" }, presentButton(sp), h("p", { class: "ab-muted" }, "Practise out loud: big Arabic, one sentence at a time, with a timer.")),
    h("details", { class: "answer whole" }, h("summary", {}, "Show the whole speech in one go"),
      h("div", { class: "speak-row" },
        h("p", { class: "arabic-answer", lang: "ar", dir: "rtl" }, tappable(whole, sp.sentences.flatMap((s) => s.words), wordById)),
        speakBtn(whole, "Speak the whole speech"),
        h("p", { class: "dr-voice", hidden: true, role: "status" }, "No Arabic voice found on this device."))),
    ...sp.sentences.map((s, j) => speechSentence(s, j, wordById)),
  ], "card");
}

export function renderSpeeches(root, data) {
  root.append(
    head("speech", data.speeches.length, "speeches", "Speeches", "Read one sentence at a time, out loud. About 9 seconds per sentence."),
    toolbar(true),
    h("div", { class: "my-speech", id: "my-speech" }),   // filled by profile.js
    ...data.speeches.map((sp) => {
      const mins = sp.minutes ? ` · about ${sp.minutes} min` : "";
      return speechSection(sp, data.index.get(sp.id), `Unit ${sp.unit} · ${sp.sentences.length} sentences${mins}`, data.wordById);
    }));
}

// ---- Grammar: topics with rules, tables and examples taken from your lessons ----
// Arabic words inside English sentences get the Arabic font (spans with lang="ar")
const AR_RUN = /[\u0600-\u06ff][\u0600-\u06ff\u064b-\u0652\u0670\u0640\s\u060c\u061f]*[\u0600-\u06ff\u064b-\u0652\u0670]|[\u0600-\u06ff]/g;
function mixed(text) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(AR_RUN)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(h("span", { class: "ar-inline", lang: "ar", dir: "rtl" }, m[0]));
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function grammarTable(b) {
  const rows = b.rows.map((cells) => h("tr", {}, cells.map((c) =>
    c.ar != null ? h("td", { class: "ar", lang: "ar", dir: "rtl" }, c.ar) : h("td", {}, mixed(c.en)))));
  return h("div", { class: "tablewrap" }, h("table", { class: "vtable grid" },
    h("thead", {}, h("tr", {}, b.headers.map((t) => h("th", {}, t)))), h("tbody", {}, rows)));
}

function grammarExample(it, wordById) {
  return h("li", { class: "gr-ex" },
    h("p", { class: "gr-ex-en" }, it.en),
    h("p", { class: "arabic-answer", lang: "ar", dir: "rtl" }, tappable(it.ar, it.words, wordById)),
    h("p", { class: "gr-ex-from" }, `From ${it.from.startsWith("d") ? `scene ${Number(it.from.slice(1, 3))}, line ${it.from.split(":")[1]}` : `speech ${it.from.slice(1, 2)}, sentence ${it.from.split("#")[1]}`}`),
    h("details", { class: "answer" }, h("summary", {}, "Word by word"), wordTable(it.words, wordById)));
}

function grammarBlock(b, data) {
  switch (b.type) {
    case "rules": return h("ul", { class: "gr-rules" }, b.items.map((t) => h("li", {}, mixed(t))));
    case "heading": return h("h3", { class: "gr-h" }, b.text);
    case "note": return h("p", { class: "note" }, b.check && h("span", { class: "level warn" }, "Check needed"), " ", mixed(b.text));
    case "table": return grammarTable(b);
    case "examples": return h("div", { class: "gr-examples" }, h("p", { class: "gr-ex-title" }, b.title),
      h("ul", {}, b.items.map((it) => grammarExample(it, data.wordById))));
    case "group": return h("p", {}, h("a", { class: "pill ghost", href: `#${secId(b.group)}`, "data-go": b.group }, icon(ICON.vocab), b.text));
    default: return null;
  }
}

export function renderGrammar(root, data) {
  root.append(
    head("grammar", data.grammar.length, "topics", "Grammar", "The rules from your lessons, in easy English, with examples from your own dialogues and speeches."),
    toolbar(false),
    ...data.grammar.map((g) => section(data.index.get(g.id), `Unit ${g.unit} · ${g.summary}`, [
      g.title_ar && h("p", { class: "gr-title-ar", lang: "ar", dir: "rtl" }, g.title_ar),
      ...g.blocks.map((b) => grammarBlock(b, data)),
    ], "card")));
}

// ---- toolbar: Expand all, Collapse all, and the English / Arabic checkboxes ----
const chip = (kind, text) => h("label", { class: "chip" },
  h("input", { type: "checkbox", "data-show": kind }), h("span", {}, text));

function toolbar(withChecks) {
  return h("div", { class: "toolbar" },
    h("div", { class: "seg", role: "group", "aria-label": "Sections" },
      h("button", { type: "button", "data-act": "expand" }, "Expand all"),
      h("button", { type: "button", "data-act": "collapse" }, "Collapse all")),
    withChecks && h("div", { class: "seg", role: "group", "aria-label": "Show" },
      chip("en", "English"), chip("ar", "Arabic")));
}
