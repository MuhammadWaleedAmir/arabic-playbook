#!/usr/bin/env python3
"""Add unit, lemma, type and Urdu to data/words.json and unit to the other files.

Run after extract.py:  python3 tools/extract.py && python3 tools/enrich.py
Inputs: data/units.json (approved), tools/urdu.json (id -> Urdu, written by hand),
        tools/overrides.json (optional hand fixes per word id).
Lemma is a normalised stem key (no vowels, no article, no ending), not a root.
Type is a first guess from the English meaning and shape. Check when it matters.
"""
import json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from arabic import norm, stem, tokens

ROOT = Path(__file__).resolve().parent.parent
D = ROOT / "data"
load = lambda p: json.loads(Path(p).read_text(encoding="utf-8"))
save = lambda p, o: Path(p).write_text(json.dumps(o, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

PRONOUNS = {"i", "i (am)", "he", "she", "we", "they", "you", "you (m)", "you (f)", "he (is)", "she (is)",
            "and he (is)", "and she (is)", "this", "this (m)", "this (f)", "that", "these", "those"}
PARTICLES = {"in", "on", "from", "to", "with", "and", "or", "not", "no", "yes", "at", "of", "for", "about",
             "under", "above", "behind", "between", "before", "after", "who", "what", "where", "when",
             "how", "why", "which", "how much", "how many", "is", "are", "do", "does", "but", "also"}
VERB_EN = re.compile(r"^(I|you|he|she|we|they|to|let's|will|did|do)\b[^()]*$", re.I)
PROPER = {"Ahmad", "Waleed", "Pakistan", "Turkey", "Adnan", "Saeeda", "Isa", "Abla", "Amina", "Hamza",
          "Safiyya", "Ibrahim", "Fatima", "Ruqayya", "Zaynab", "Kulthum", "Sa'd", "Saeed", "Tariq", "Latifa",
          "Samir", "Ali", "Salim", "Bilal", "Mecca", "Madinah", "Shaban", "Ramadan", "Nada", "Damascus",
          "Ghassan", "Muhammad", "Lahore", "Minhaj", "Damascus University"}


def guess_type(w):
    en, ar = w["en"], w["ar"]
    low = en.lower().strip()
    toks = tokens(ar)
    if en in PROPER:
        return "name"
    if en in ("Pakistani", "Turkish"):
        return "adjective"
    if low in PRONOUNS or re.sub(r"^and ", "", low) in PRONOUNS:
        return "pronoun"
    if low in PARTICLES or re.sub(r"^and ", "", low) in PARTICLES or len(norm(ar)) <= 2:
        return "particle"
    if len(toks) > 1:
        return "phrase"
    if VERB_EN.match(en) and not re.match(r"^(you|he|she|we|they|I) (are|is|am)\b", low):
        return "verb"
    return "noun"


def main():
    words = load(D / "words.json")
    dialogues, speeches, groups = load(D / "dialogues.json"), load(D / "speeches.json"), load(D / "vocab_groups.json")
    units = load(D / "units.json")
    gmap, smap = units["vocab_group_unit"], units["speech_unit"]
    urdu_path, ov_path = ROOT / "tools" / "urdu.json", ROOT / "tools" / "overrides.json"
    urdu = load(urdu_path) if urdu_path.exists() else {}
    ov = load(ov_path) if ov_path.exists() else {}
    by_id = {w["id"]: w for w in words}

    direct = {}                                    # word id -> (unit, source)
    def note(wid, u, src):
        if wid not in direct or u < direct[wid][0]:
            direct[wid] = (u, src)
    for i, d in enumerate(dialogues, 1):
        d["unit"] = i
        for l in d["lines"]:
            for wid in l["words"]:
                note(wid, i, "dialogue")
    for g in groups:
        g["unit"] = gmap[g["id"]]
        for r in g["rows"]:
            if isinstance(r, dict):
                for wid in ([r["word"]] if "word" in r else r.get("words", [])):
                    note(wid, g["unit"], "group")
    for s in speeches:
        s["unit"] = smap[s["id"]]

    # words that share a stem share the earliest unit
    stem_unit = {}
    for wid, (u, _) in direct.items():
        key = " ".join(stem(t) for t in tokens(by_id[wid]["ar"]))
        stem_unit[key] = min(u, stem_unit.get(key, 99))
    stats = {"dialogue": 0, "group": 0, "lemma": 0, "speech": 0}
    for w in words:
        w["lemma"] = " ".join(stem(t) for t in tokens(w["ar"]))
        w["type"] = guess_type(w)
        w["ur"] = urdu.get(w["id"], w.get("ur", ""))
        w.pop("unit_src", None)
        if w["id"] in direct:
            w["unit"], src = direct[w["id"]]
            if w["lemma"] in stem_unit and stem_unit[w["lemma"]] < w["unit"]:
                w["unit"], src = stem_unit[w["lemma"]], "lemma"
        elif w["lemma"] in stem_unit:
            w["unit"], src = stem_unit[w["lemma"]], "lemma"
        else:
            us = [s["unit"] for s in speeches if any(w["id"] in x["words"] for x in s["sentences"])]
            w["unit"], src = (min(us) if us else None), "speech"
            w["unit_guess"] = True
        if src != "speech":
            w.pop("unit_guess", None)
        stats[src] += 1
        w.update(ov.get(w["id"], {}))

    save(D / "words.json", words)
    save(D / "dialogues.json", dialogues)
    save(D / "speeches.json", speeches)
    save(D / "vocab_groups.json", groups)
    no_ur = sum(1 for w in words if not w["ur"])
    print("unit source:", stats)
    print("type counts:", {t: sum(1 for w in words if w["type"] == t) for t in sorted({w["type"] for w in words})})
    print("words without Urdu:", no_ur, "of", len(words))


if __name__ == "__main__":
    main()
