// The greeting engine for the cat friend. Logic only, no drawing: it picks one line from data/greetings.json.
//
//   const data = await loadGreetings();                  // null if the file is missing (the app still works)
//   const g = pickGreeting(data, buildContext(profile)); // { id, ar, en, lesson, extra, catReply, check } or null
//
// Rules (also in data/greetings.json "rules"):
//  - the most specific line wins: event > streak > days away > Hijri date > weekday > time of day
//  - never the same line twice in a row
//  - the Arabic uses the neutral form unless the profile has a gender (then the m or f form, if the line has one)
//  - no name saved: "يَا {name}" is dropped; a line that cannot work without a name is skipped
import { streak, dayKey } from "./charts.js";

const LAST_KEY = "ap-greet-last";   // id of the last line shown
const DAY_KEY = "ap-greet-day";     // the day the cat last greeted (one greeting a day)
const VISIT_KEY = "ap-visit";       // the day of the last visit (to know about first visit and days away)
const DAYS_KEY = "ap-days";         // study days, written by home.js

export async function loadGreetings() {
  try {
    const res = await fetch("data/greetings.json");
    return res.ok ? await res.json() : null;
  } catch { return null; }
}

// ---- the situation right now ----
export function partOfDay(hour) {
  if (hour >= 22 || hour < 3) return "night";
  if (hour < 6) return "dawn";
  if (hour < 11) return "morning";
  if (hour < 15) return "midday";
  if (hour < 18) return "afternoon";
  return "evening";
}

function hijri(now) {   // month and day in the Umm al-Qura calendar (built into the browser, works offline)
  try {
    const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { month: "numeric", day: "numeric" }).formatToParts(now);
    return { month: Number(parts.find((p) => p.type === "month").value), day: Number(parts.find((p) => p.type === "day").value) };
  } catch { return { month: 0, day: 0 }; }
}

const loadDays = () => { try { return new Set(JSON.parse(localStorage.getItem(DAYS_KEY) || "[]")); } catch { return new Set(); } };

// event: "unit_done", "speech_done" or null. The first visit is found from storage.
export function buildContext(profile = {}, event = null, now = new Date()) {
  const visit = localStorage.getItem(VISIT_KEY);
  const away = visit ? Math.floor((new Date(dayKey(now)) - new Date(visit)) / 86400000) : 0;
  return {
    now, profile, part: partOfDay(now.getHours()),
    weekday: ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][now.getDay()],
    hijri: hijri(now),
    streak: streak(loadDays()),
    awayDays: away,
    event: event || (visit ? null : "first_visit"),
  };
}

// ---- matching ----
const SCORE = { event: 100, streak_exact: 80, back_after_days_min: 70, hijri_day: 65, hijri_month: 60, weekday: 50, part: 10 };

// returns the score if the line fits the situation, or -1
function fit(when = {}, ctx) {
  let best = 0;
  const need = (ok, key) => { if (!ok) return false; best = Math.max(best, SCORE[key]); return true; };
  if (when.event !== undefined && !need(ctx.event === when.event, "event")) return -1;
  if (when.part && !need(when.part.includes(ctx.part), "part")) return -1;
  if (when.weekday && !need(when.weekday.includes(ctx.weekday), "weekday")) return -1;
  if (when.hijri_month && !need(when.hijri_month.includes(ctx.hijri.month), "hijri_month")) return -1;
  if (when.hijri_day && !need(when.hijri_day.some(([m, d]) => m === ctx.hijri.month && d === ctx.hijri.day), "hijri_day")) return -1;
  if (when.back_after_days_min !== undefined && !need(ctx.awayDays >= when.back_after_days_min, "back_after_days_min")) return -1;
  if (when.streak_exact && !need(when.streak_exact.includes(ctx.streak), "streak_exact")) return -1;
  return best;
}

// ---- turning a line into text ----
const pick = (obj, form) => (obj && typeof obj === "object" ? (form && obj[form]) || obj.n : obj);
export const nameFor = (p, lang) => (lang === "ar" ? p.name || p.name_en : p.name_en || p.name) || "";

function fillAr(text, name) {
  if (!text) return null;
  if (name) return text.replaceAll("{name}", name);
  const t = text.replace(/\s*يَا \{name\}/g, "");
  return t.includes("{name}") ? null : t;       // a line that cannot work without a name
}
const fillEn = (text, name) => (name ? text.replaceAll("{name}", name) : text.replace(/,?\s*\{name\}/g, ""));

// gender: use the m or f form only when the profile has one; otherwise the neutral form
function render(line, profile) {
  const g = profile.gender === "m" || profile.gender === "f" ? profile.gender : "";
  const arForm = (g && line.ar[g]) ? g : (line.ar.n ? "n" : "");
  if (!arForm) return null;                   // no neutral form and no gender saved: skip, never guess
  const ar = fillAr(line.ar[arForm], nameFor(profile, "ar"));
  if (!ar) return null;
  const en = fillEn(pick(line.en, arForm) || "", nameFor(profile, "en"));
  const reply = line.cat_reply ? { ar: line.cat_reply.ar, en: line.cat_reply.en } : null;
  return { id: line.id, form: arForm, ar, en, lesson: line.lesson || [], extra: line.extra || [], catReply: reply, check: !!line.check };
}

// ---- choosing ----
export function pickGreeting(data, ctx, { ignoreLast = false } = {}) {
  if (!data) return null;
  const last = localStorage.getItem(LAST_KEY);
  const fits = data.greetings
    .map((line) => ({ line, score: fit(line.when, ctx) }))
    .filter((c) => c.score >= 0)
    .map((c) => ({ ...c, out: render(c.line, ctx.profile) }))
    .filter((c) => c.out);
  if (!fits.length) return null;
  const top = Math.max(...fits.map((c) => c.score));
  let pool = fits.filter((c) => c.score === top);
  const fresh = pool.filter((c) => c.line.id !== last);
  if (!ignoreLast && fresh.length) pool = fresh;
  return pool[Math.floor(Math.random() * pool.length)].out;
}

export function pickFarewell(data, profile, now = new Date()) {
  if (!data) return null;
  const part = partOfDay(now.getHours());
  const lines = data.farewells.filter((f) => !f.when || fit(f.when, { part, hijri: {}, event: null }) >= 0);
  const out = lines.map((l) => render(l, profile)).filter(Boolean);
  const specific = out.filter((o) => data.farewells.find((f) => f.id === o.id)?.when);
  const pool = specific.length ? specific : out;
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
}

// one line by its id (for previews such as ?cat=g_night_1); null if it does not exist or cannot work
export function greetingById(data, id, profile = {}) {
  const line = data && [...data.greetings, ...(data.farewells || [])].find((l) => l.id === id);
  return line ? render(line, profile) : null;
}

let tapIndex = 0;
export function pickTap(data, profile) {   // what the cat says when you tap it
  const taps = (data?.cat_taps || []).map((t) => render({ id: "tap", ...t }, profile)).filter(Boolean);
  return taps.length ? taps[tapIndex++ % taps.length] : null;
}

// ---- remembering ----
export const greetedToday = (now = new Date()) => localStorage.getItem(DAY_KEY) === dayKey(now);
export function markGreeted(greeting, now = new Date()) {
  if (greeting) localStorage.setItem(LAST_KEY, greeting.id);
  localStorage.setItem(DAY_KEY, dayKey(now));
}
export const markVisit = (now = new Date()) => localStorage.setItem(VISIT_KEY, dayKey(now));
