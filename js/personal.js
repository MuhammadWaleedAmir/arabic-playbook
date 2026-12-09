// Your profile (saved in this browser only) and the speech built from it.
// Every sentence uses words from the word bank. Grammar rules (case endings, "and" prefix, gender) live here in code.
// Names and places you type are allowed as names. No AI and no network calls.
const KEY = "ap-profile";

export const emptyProfile = () => ({ gender: "", name: "", name_en: "", country: "", country_en: "", city: "", city_en: "",
  job: "", online: null, work_from: null, work_to: null, work_hours: null, wake: null,
  prayers: {}, foods: [], meals: null, likes_work: null, sleep_after_fajr: null });

export function loadProfile() {
  try { return { ...emptyProfile(), ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return emptyProfile(); }
}
export function saveProfile(p) {
  localStorage.setItem(KEY, JSON.stringify(p));
  document.dispatchEvent(new CustomEvent("profile"));
}
export function clearProfile() { localStorage.removeItem(KEY); document.dispatchEvent(new CustomEvent("profile")); }
export const hasProfile = (p) => Object.values({ ...p, prayers: Object.keys(p.prayers || {}).length ? 1 : 0, foods: (p.foods || []).length ? 1 : 0 })
  .some((v) => v !== "" && v !== null && v !== 0 && v !== undefined);
export function downloadProfile(p) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(p, null, 2)], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "arabic-playbook-profile.json" });
  a.click(); URL.revokeObjectURL(url);
}
export async function readProfileFile(file) {
  const raw = JSON.parse(await file.text());
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) throw new Error("This is not a profile file.");
  return { ...emptyProfile(), ...raw };
}

// ---------- choices the interview offers (ids come from the word bank) ----------
export const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const CHOICES = {
  job: [
    { id: "doctor", en: "doctor" }, { id: "engineer", en: "engineer" }, { id: "computer_engineer", en: "computer engineer" }, { id: "teacher", en: "teacher" },
  ],
  work_hours: [7, 8, 9],
  prayers: ["fajr", "dhuhr", "asr", "maghrib", "isha", "jumuah"],
  places: [{ id: "mosque", en: "In the mosque" }, { id: "home", en: "At home" }, { id: "both", en: "Both" }],
  foods: [
    { id: "w_ad_dajaj", en: "chicken" }, { id: "w_al_lahm", en: "meat" }, { id: "w_al_bayd", en: "eggs" },
    { id: "w_as_samak", en: "fish" }, { id: "w_al_aruzz", en: "rice" }, { id: "w_al_khubz", en: "bread" }, { id: "w_as_salatah", en: "salad" },
  ],
};
const HOUR_IDS = ["w_al_ula", "w_ath_thaniyah", "w_ath_thalithah", "w_ar_rabiah", "w_al_khamisah", "w_as_sadisah", "w_as_sabiah", "w_ath_thaminah", "w_at_tasiah", "w_al_ashirah"];
const PRAYER_BASE = { dhuhr: "w_az_zuhra", asr: "w_al_asr", maghrib: "w_al_maghrib", isha: "w_al_ishaa", fajr: "w_al_fajra" };   // already with ending, or bare
const PRAYER_EN = { dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha", fajr: "Fajr" };
const WA_KNOWN = { w_al_asr: "w_wal_asra", w_al_maghrib: "w_wal_maghriba", w_al_lahm: "w_wal_lahma", w_al_bayd: "w_wal_bayda" };   // "and X" forms the lessons already have
const ACC_KNOWN = { w_ad_dajaj: "w_ad_dajaja" };   // bare noun to its accusative form in the lessons
const NUM_WORDS = { 7: ["w_saba", "w_saatin"], 8: ["w_thamaniya", "w_saatin"], 9: ["w_tisa", "w_saatin"] };

// ---------- builder ----------
export function buildSpeech(p, data) {
  const wordById = data.wordById;
  const made = new Map();   // derived forms, registered so tapping and word tables work
  const w = (id) => { if (!wordById.has(id)) throw new Error(`personal.js: unknown word ${id}`); return id; };

  // a changed form of a bank word (case ending, "and" prefix)
  function derive(baseId, { ar, tr, key }) {
    const base = wordById.get(baseId);
    const id = `p_${baseId}_${key}`;
    if (!wordById.has(id)) wordById.set(id, { ...base, id, ar, tr, derived_from: baseId });
    made.set(id, true);
    return id;
  }
  const caseOf = (id, c) => {   // ordinals ending in ة + ُ take َ or ِ
    const b = wordById.get(id);
    const v = c === "acc" ? "َ" : "ِ";
    return derive(id, { ar: b.ar.replace(/ُ$/, v), tr: b.tr.replace(/u$/, c === "acc" ? "a" : "i"), key: c });
  };
  const accOf = (id) => {   // bare noun to accusative: add fatha
    if (ACC_KNOWN[id]) return ACC_KNOWN[id];
    if (/[ًَ]$/.test(wordById.get(id).ar)) return id;   // already has its ending
    const b = wordById.get(id);
    return derive(id, { ar: b.ar + "َ", tr: b.tr + "a", key: "acc" });
  };
  const wa = (id) => {
    if (WA_KNOWN[id]) return WA_KNOWN[id];
    const b = wordById.get(accOf(id));   // "and" goes on the form with its ending
    return derive(id, { ar: "وَ" + b.ar, tr: "wa-" + b.tr, key: "wa" });   // the article stays: وَالظُّهْرَ
  };
  const custom = (key, ar, en) => {   // names and places typed by the learner
    const id = `p_${key}`;
    wordById.set(id, { id, ar, tr: "", en, ur: "", type: "name", unit: 0, lemma: "" });
    made.set(id, true);
    return id;
  };
  const text = (ids) => ids.map((i) => wordById.get(i).ar).join(" ");
  const out = [];
  const add = (en, ids) => out.push({ en, ar: text(ids) + ".", words: ids.map(w) });
  const list = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
  const hourWords = (h, c) => h <= 10 ? [caseOf(HOUR_IDS[h - 1], c)].map((id) => (h === 1 ? HOUR_IDS[0] : id))
    : h === 11 ? ["w_al_hadiyata", "w_ashrata"] : ["w_ath_thaniyata_ashrata_twelfth_12"];
  const ap = (x) => x === "am" ? "w_sabahan" : "w_masaan";
  const clock = (t, c) => [c === "acc" ? "w_as_saata" : "w_as_saati", ...hourWords(t.h, c), ap(t.ap)];
  const clockEn = (t) => `${t.h} ${t.ap === "am" ? "in the morning" : "in the evening"}`;

  out.push({ en: "Peace be upon you. Welcome.", ar: "السَّلَامُ عَلَيْكُمْ. أَهْلًا وَسَهْلًا.",
    words: ["w_as_salamu_the_peace", "w_alaykum_upon_you", "w_ahlan", "w_wa_sahlan"] });

  if (p.name) add(`My name is ${p.name_en || "…"}.`, ["w_ismi_my_name", custom("name", p.name, p.name_en || p.name)]);
  if (p.country) add(`I am from ${p.country_en || "…"}.`, ["w_ana", "w_min", custom("country", p.country, p.country_en || p.country)]);
  if (p.city) add(`I live in ${p.city_en || "…"}.`, ["w_askunu", "w_fi", custom("city", p.city, p.city_en || p.city)]);

  const f = p.gender === "f";
  const jobs = {
    doctor: ["a doctor", [f ? "w_tabibatan" : "w_tabiban"]],
    engineer: ["an engineer", f ? [derive("w_muhandisan", { ar: "مُهَنْدِسَةً", tr: "muhandisatan", key: "f" })] : ["w_muhandisan"]],
    computer_engineer: ["a computer engineer", [f ? derive("w_muhandisa", { ar: "مُهَنْدِسَةَ", tr: "muhandisata", key: "f" }) : "w_muhandisa", "w_hasubin"]],
    teacher: ["a teacher", [f ? "w_mudarrisatan" : "w_mudarrisan"]],
  };
  if (jobs[p.job]) add(`I work as ${jobs[p.job][0]}.`, ["w_amalu", ...jobs[p.job][1]]);
  if (p.online) add("I work online.", ["w_amalu", "w_abra", "w_al_intirniti"]);
  if (p.work_from && p.work_to) {
    add(`I work from ${clockEn(p.work_from)} to ${clockEn(p.work_to)}.`,
      ["w_amalu", "w_mina", ...clock(p.work_from, "gen"), "w_ila", ...clock(p.work_to, "gen")]);
  }
  if (NUM_WORDS[p.work_hours]) add(`I work ${p.work_hours} hours in the day.`, ["w_amalu", ...NUM_WORDS[p.work_hours], "w_fi", "w_al_yawmi"]);
  if (p.likes_work) add("I like my work.", ["w_uhibbu", "w_amali"]);

  if (p.wake) add(`I wake up at ${clockEn(p.wake)}.`, ["w_astayqizu", ...clock(p.wake, "acc")]);

  // prayers: group the five daily prayers by place
  const pr = p.prayers || {};
  const daily = ["dhuhr", "asr", "maghrib", "isha"];
  for (const [place, fi, en] of [["mosque", "w_al_masjidi_the_mosque", "in the mosque"], ["home", "w_al_bayti", "at home"]]) {
    const names = daily.filter((k) => pr[k] === place);
    if (!names.length) continue;
    const ids = names.map((k, i) => i ? wa(PRAYER_BASE[k]) : accOf(PRAYER_BASE[k]));
    add(`I pray ${list(names.map((k) => PRAYER_EN[k]))} ${en}.`, ["w_usalli", ...ids, "w_fi", fi]);
  }
  for (const k of daily.filter((k) => pr[k] === "both")) {
    add(`Sometimes I pray ${PRAYER_EN[k]} in the mosque, and sometimes at home.`,
      ["w_ahyanan", "w_usalli", accOf(PRAYER_BASE[k]), "w_fi", "w_al_masjidi_the_mosque", "w_wa_ahyanan", "w_fi", "w_al_bayti"]);
  }
  if (pr.fajr === "mosque" || pr.fajr === "home") {
    add(`I pray Fajr ${pr.fajr === "mosque" ? "in the mosque" : "at home"}.`,
      ["w_usalli", accOf(PRAYER_BASE.fajr), "w_fi", pr.fajr === "mosque" ? "w_al_masjidi_the_mosque" : "w_al_bayti"]);
  } else if (pr.fajr === "both") {
    add("Sometimes I pray Fajr in the mosque, and sometimes at home.",
      ["w_ahyanan", "w_usalli", accOf(PRAYER_BASE.fajr), "w_fi", "w_al_masjidi_the_mosque", "w_wa_ahyanan", "w_fi", "w_al_bayti"]);
  }
  if (pr.jumuah === "mosque" || pr.jumuah === "big") {
    add(`On Friday I pray Jumuah in the ${pr.jumuah === "big" ? "big " : ""}mosque.`,
      ["w_yawma", "w_al_jumuati", "w_usalli", "w_al_jumuata", "w_fi", "w_al_masjidi_the_mosque", ...(pr.jumuah === "big" ? ["w_al_kabiri"] : [])]);
  }
  if (p.sleep_after_fajr) add("After the Fajr prayer I sleep.", ["w_bada_after", "w_salati", "w_al_fajri_the_dawn", "w_anamu"]);

  if (p.meals === 2) add("I eat two meals in the day.", ["w_akulu", "w_wajbatayni", "w_fi", "w_al_yawmi"]);
  const foods = (p.foods || []).filter((id) => CHOICES.foods.some((c) => c.id === id));
  if (foods.length) {
    const ids = foods.map((id, i) => i ? wa(id) : accOf(id));
    add(`I eat ${list(foods.map((id) => CHOICES.foods.find((c) => c.id === id).en))}.`, ["w_akulu", ...ids]);
  }

  out.push({ en: "Praise be to God. Thank you. Goodbye.", ar: "الْحَمْدُ لِلَّهِ. شُكْرًا. مَعَ السَّلَامَةِ.",
    words: ["w_al_hamdu", "w_lillahi", "w_shukran", "w_maa", "w_as_salamati"] });
  return { id: "me", title: "My speech (made from your answers)", personal: true, unit: 25, minutes: Math.max(1, Math.round(out.length * 9 / 60)),
    notes: [], sentences: out, derived: [...made.keys()] };
}
