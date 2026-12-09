// Spaced repetition for the flashcards (Leitner boxes), saved in this browser only.
// A card is { box, due, lapses, reps }. Box 0 means "not known yet". A higher box means a longer wait.
const KEY = "ap-srs";
const NEW_KEY = "ap-srs-new";
export const NEW_PER_DAY = 10;
export const GAPS = [0, 1, 2, 4, 8, 16, 32];   // days to wait for each box
export const KNOWN_BOX = 3;                     // from here on a word counts as known

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const todayIso = () => iso(new Date());
const plusDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };

function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } }
function save(all) { localStorage.setItem(KEY, JSON.stringify(all)); document.dispatchEvent(new CustomEvent("cards")); }

export const getCards = () => load();
export const cardOf = (id) => load()[id] || null;

// grade: "again" | "good" | "easy"
export function grade(id, g) {
  const all = load();
  const c = all[id] || { box: 0, due: todayIso(), lapses: 0, reps: 0 };
  const isNew = !all[id];
  if (g === "again") { c.box = 0; c.lapses += 1; c.due = todayIso(); }
  else { c.box = Math.min(GAPS.length - 1, c.box + (g === "easy" ? 2 : 1)); c.due = plusDays(GAPS[c.box]); }
  c.reps += 1;
  all[id] = c;
  if (isNew) countNew(1);
  save(all);
  return c;
}

function countNew(by = 0) {
  let n = { date: todayIso(), count: 0 };
  try { const s = JSON.parse(localStorage.getItem(NEW_KEY) || "null"); if (s && s.date === todayIso()) n = s; } catch { /* start fresh */ }
  n.count += by;
  if (by) localStorage.setItem(NEW_KEY, JSON.stringify(n));
  return n.count;
}
export const newToday = () => countNew(0);

export function resetCards() { localStorage.removeItem(KEY); localStorage.removeItem(NEW_KEY); document.dispatchEvent(new CustomEvent("cards")); }

// ---- what to study ----
// words: the eligible word list (already filtered by unit and type).
export function buildQueue(words) {
  const all = load();
  const today = todayIso();
  const due = words.filter((w) => all[w.id] && all[w.id].due <= today).sort((a, b) => all[a.id].due.localeCompare(all[b.id].due));
  const room = Math.max(0, NEW_PER_DAY - newToday());
  const fresh = words.filter((w) => !all[w.id]).slice(0, room);   // the word list is in unit order
  return [...due, ...fresh];
}

export function counts(words) {
  const all = load();
  const today = todayIso();
  const ids = new Set(words.map((w) => w.id));
  const mine = Object.entries(all).filter(([id]) => ids.has(id));
  return {
    due: mine.filter(([, c]) => c.due <= today).length,
    fresh: Math.min(words.length - mine.length, Math.max(0, NEW_PER_DAY - newToday())),
    started: mine.length,
    known: mine.filter(([, c]) => c.box >= KNOWN_BOX).length,
  };
}
export const startedCount = () => Object.keys(load()).length;
export const knownCount = () => Object.values(load()).filter((c) => c.box >= KNOWN_BOX).length;

// words you got wrong and do not know yet, worst first
export function mistakes(words) {
  const all = load();
  return words.filter((w) => all[w.id] && all[w.id].lapses > 0 && all[w.id].box < KNOWN_BOX)
    .sort((a, b) => all[b.id].lapses - all[a.id].lapses);
}
