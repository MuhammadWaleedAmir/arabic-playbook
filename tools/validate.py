#!/usr/bin/env python3
"""Check the data files. Exit code 1 if anything fails. Run before every commit.

Checks
  1. every word id used in a dialogue, speech or vocab group exists; ids are unique
  2. every word has unit, Urdu, type and tashkeel (or "check": true)
  3. each sentence's word list matches the Arabic of the sentence
  4. LESSONS ONLY: personal speeches use only words of units up to the speech unit
     (names, endings like my / your / and / the, and the past ending تُ are allowed,
      words marked "extra": true are allowed but always listed)
"""
import json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from arabic import MARKS, candidates, norm, tokens

D = Path(__file__).resolve().parent.parent / "data"
load = lambda n: json.loads((D / n).read_text(encoding="utf-8"))
words, dialogues, speeches, groups = (load(f"{n}.json") for n in
                                      ("words", "dialogues", "speeches", "vocab_groups"))
errors, warns = [], []
err, warn = errors.append, warns.append

# 1. ids
by_id = {}
for w in words:
    if w["id"] in by_id:
        err(f"duplicate word id {w['id']}")
    by_id[w["id"]] = w


def refs():
    for d in dialogues:
        for l in d["lines"]:
            yield f"{d['id']} line {l['n']}", l["words"]
    for s in speeches:
        for i, x in enumerate(s["sentences"], 1):
            yield f"{s['id']} sentence {i}", x["words"]
    for g in groups:
        for r in g["rows"]:
            if isinstance(r, dict):
                yield f"{g['id']} row", ([r["word"]] if "word" in r else r.get("words", []))


for where, ids in refs():
    for wid in ids:
        if wid not in by_id:
            err(f"{where}: unknown word id {wid}")

# 2. word fields
for w in words:
    if w.get("unit") is None:
        err(f"{w['id']}: no unit")
    if not w.get("ur"):
        err(f"{w['id']}: no Urdu")
    if not w.get("type"):
        err(f"{w['id']}: no type")
    is_digits = w["ar"].strip("٠١٢٣٤٥٦٧٨٩ ") == ""
    if not is_digits and not any(c in "ًٌٍَُِّْ" for c in w["ar"]) and not w.get("check"):
        err(f"{w['id']}: no tashkeel and not marked check")
    if w.get("check"):
        warn(f"{w['id']} {w['ar']}: marked check, Waleed must confirm the form")

# 3. word list against the sentence
def sentences():
    for d in dialogues:
        for l in d["lines"]:
            yield f"{d['id']} line {l['n']}", l["ar"], l["words"]
    for s in speeches:
        for i, x in enumerate(s["sentences"], 1):
            yield f"{s['id']} sentence {i}", x["ar"], x["words"]


for where, ar, ids in sentences():
    if any(c not in MARKS.pattern and False for c in ar):
        pass
    have = {norm(t) for t in tokens(ar)}
    listed = [t for wid in ids if wid in by_id for t in tokens(norm(by_id[wid]["ar"]))]
    missing = [t for t in listed if t not in have]
    if missing:
        warn(f"{where}: word table has {missing} but the sentence does not")
    extra = have - set(listed)
    if extra:
        warn(f"{where}: sentence words not in its word table: {sorted(extra)}")

# 4. lessons only
ENDINGS_OK = {"ال", "و", "ف", "ب", "ل", "ك", "س"}   # handled by candidates()
extras_used = {}
for s in speeches:
    if not s.get("personal"):
        continue
    lesson = [w for w in words if w["unit"] <= s["unit"] and not w.get("unit_guess") and not w.get("extra")]
    known = set()
    for w in lesson:
        for t in tokens(w["ar"]):
            known.update(c for c in candidates(t) if len(c) >= 3 or c == norm(t))
    names = {c for w in words if w["type"] == "name" for t in tokens(w["ar"]) for c in candidates(t)}
    extra_forms = {c for w in words if w.get("extra") for t in tokens(w["ar"]) for c in candidates(t)}
    unknown = {}
    for i, x in enumerate(s["sentences"], 1):
        for t in tokens(x["ar"]):
            cs = candidates(t)
            if any(c in known or c in names for c in cs):
                continue
            if any(c in extra_forms for c in cs):
                extras_used.setdefault(s["id"], set()).add(t)
                continue
            unknown.setdefault(t, []).append(i)
    for t, where in unknown.items():
        err(f"{s['id']} not in lessons up to unit {s['unit']}: {t} (sentences {where})")

for sid, ts in extras_used.items():
    warn(f"{sid} uses extra words (not in lessons, added at Waleed's request): {sorted(ts)}")

# 5. grammar topics
grammar = load("grammar.json")
group_ids = {g["id"] for g in groups}
line_src = {}
for d in dialogues:
    for l in d["lines"]:
        line_src[f"{d['id']}:{l['n']}"] = l
for s_ in speeches:
    for i, x in enumerate(s_["sentences"], 1):
        line_src[f"{s_['id']}#{i}"] = x
TASHKEEL = "\u064b\u064c\u064d\u064e\u064f\u0650\u0651\u0652"
seen_gr = set()
for g in grammar:
    gid = g["id"]
    if gid in seen_gr:
        err(f"grammar: duplicate id {gid}")
    seen_gr.add(gid)
    if not isinstance(g.get("unit"), int) or not 1 <= g["unit"] <= len(dialogues):
        err(f"{gid}: bad unit {g.get('unit')}")
    for b in g["blocks"]:
        if b.get("check"):
            warn(f"{gid}: note marked check: {b.get('text', '')[:60]}")
        if b["type"] == "examples":
            for it in b["items"]:
                src = line_src.get(it["from"])
                if src is None:
                    err(f"{gid}: example source {it['from']} not found")
                elif (it["ar"], it["en"], it["words"]) != (src["ar"], src["en"], src["words"]):
                    err(f"{gid}: example {it['from']} differs from the lesson line")
        elif b["type"] == "table":
            for row in b["rows"]:
                if len(row) != len(b["headers"]):
                    err(f"{gid}: table row has {len(row)} cells, headers {len(b['headers'])}")
                for c in row:
                    t = c.get("ar")
                    if t and not any(ch in TASHKEEL for ch in t) and norm(t) not in ("هم",):
                        err(f"{gid}: Arabic without vowel marks in a table: {t}")
        elif b["type"] == "group" and b["group"] not in group_ids:
            err(f"{gid}: unknown vocab group {b['group']}")
        elif b["type"] not in ("rules", "heading", "note", "group", "table", "examples"):
            err(f"{gid}: unknown block type {b['type']}")

# 5b. greeting lines for the cat friend
import re as _re
try:
    greetings = load("greetings.json")
except FileNotFoundError:
    greetings = None
if greetings:
    word_ids = {w["id"] for w in words}
    seen_g = set()
    for kind in ("greetings", "farewells", "cat_taps"):
        for g in greetings.get(kind, []):
            gid = g.get("id", f"{kind}[?]")
            if kind != "cat_taps":
                if gid in seen_g:
                    err(f"greetings: duplicate id {gid}")
                seen_g.add(gid)
            ar = g.get("ar", {})
            if "n" not in ar and not (kind == "cat_taps" and ar):
                err(f"{gid}: no neutral ('n') Arabic form")
            for form, text in ar.items():
                if form not in ("n", "m", "f"):
                    err(f"{gid}: unknown form {form}")
                body = text.replace("{name}", "")
                if _re.search("[\u0621-\u064a]", body) and not any(ch in TASHKEEL for ch in body):
                    err(f"{gid}: Arabic without vowel marks: {text}")
            en_all = " ".join(g["en"].values()) if isinstance(g.get("en"), dict) else g.get("en", "")
            if "{name}" in ar.get("n", "") and "{name}" not in en_all:
                warn(f"{gid}: the English line has no {{name}}")
            for l in g.get("lesson", []):
                for wid in l["words"]:
                    if wid not in word_ids:
                        err(f"{gid}: unknown word id {wid}")
            for e in g.get("extra", []):
                if not e.get("tr") or not e.get("en"):
                    err(f"{gid}: extra word {e.get('ar')} needs tr and en")
            if g.get("check"):
                warn(f"{gid}: Arabic marked check, Waleed must confirm")

# 6. the service worker cache list and version must match the files
import subprocess
sw = subprocess.run([sys.executable, str(Path(__file__).with_name("sw_version.py")), "--check"],
                    capture_output=True, text=True)
if sw.returncode:
    err(sw.stdout.strip() or "sw.js check failed")

for m in warns:
    print("warn ", m)
for m in errors:
    print("ERROR", m)
print(f"\n{len(words)} words, {len(dialogues)} dialogues, {len(speeches)} speeches: "
      f"{len(errors)} errors, {len(warns)} warnings")
sys.exit(1 if errors else 0)
