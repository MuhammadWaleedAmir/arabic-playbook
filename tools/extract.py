#!/usr/bin/env python3
"""Extract the old artifact into data/*.json.

Run:  python3 tools/extract.py
Standard library only. Safe to run again: it rebuilds the JSON from
source/arabic-vocab-practice.html. Hand-made fields (unit, type, ur) are kept
from tools/overrides.json if that file exists.
"""
import json, re, sys, unicodedata
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "source" / "arabic-vocab-practice.html"
DATA = ROOT / "data"
VOID = {"br", "input", "img", "meta", "link", "hr"}


# ---------- tiny DOM ----------
class Node:
    def __init__(self, tag, attrs, parent):
        self.tag, self.attrs, self.parent, self.kids = tag, dict(attrs), parent, []

    @property
    def classes(self):
        return (self.attrs.get("class") or "").split()

    def text(self):
        out = []
        for k in self.kids:
            out.append(k if isinstance(k, str) else k.text())
        return "".join(out)

    def walk(self):
        for k in self.kids:
            if isinstance(k, Node):
                yield k
                yield from k.walk()

    def find_all(self, tag=None, cls=None):
        return [n for n in self.walk()
                if (tag is None or n.tag == tag) and (cls is None or cls in n.classes)]

    def find(self, tag=None, cls=None):
        r = self.find_all(tag, cls)
        return r[0] if r else None

    def children(self, tag=None, cls=None):
        return [k for k in self.kids if isinstance(k, Node)
                and (tag is None or k.tag == tag) and (cls is None or cls in k.classes)]


class Builder(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root", {}, None)
        self.cur = self.root

    def handle_starttag(self, tag, attrs):
        n = Node(tag, attrs, self.cur)
        self.cur.kids.append(n)
        if tag not in VOID:
            self.cur = n

    def handle_endtag(self, tag):
        c = self.cur
        while c is not None and c.tag != tag:
            c = c.parent
        if c is not None and c.parent is not None:
            self.cur = c.parent

    def handle_data(self, data):
        self.cur.kids.append(data)


def clean(s):
    return re.sub(r"\s+", " ", s).strip()


# ---------- Arabic helpers ----------
TASHKEEL = "ًٌٍَُِّْٰ"


def ar_key(s):
    """Key used to decide that two spellings are the same word form.
    The practice tab leaves out the fatha before a long alif, the speeches keep it."""
    s = unicodedata.normalize("NFC", clean(s))
    s = re.sub("َ(?=ا)", "", s)          # fatha before alif
    s = re.sub("[ـ]", "", s)                   # tatweel
    return s


TOKEN_FIX = {}   # whole tokens to fix by hand: {"old": "new"}
FATHA, SHADDA, DAMMA, WAW, ALIF, MAQSURA = "َ", "ّ", "ُ", "و", "ا", "ى"


def canon(s):
    """One spelling style for all Arabic: fatha before a long alif, tidy punctuation."""
    s = unicodedata.normalize("NFC", clean(s))
    s = re.sub(r"\s+([.،؟!:])", r"\1", s)
    s = s.replace(ALIF + "\u064b", "\u064b" + ALIF)                 # اً -> ًا                    # no space before punctuation
    s = re.sub("(?<=[ب-ي])(?=" + ALIF + ")", FATHA, s)   # letter + alif
    s = s.replace(DAMMA + WAW + FATHA + ALIF, DAMMA + WAW + ALIF)  # undo for plural ending ُوا
    s = re.sub("(?<=[\u0621-\u064a])(" + SHADDA + ")(?=[" + ALIF + MAQSURA + "])", r"\1" + FATHA, s)
    s = re.sub("(?<=[ب-ي])(?=" + MAQSURA + ")", FATHA, s)  # letter + alif maqsura
    s = re.sub(FATHA + "{2,}", FATHA, s)                        # typo: doubled fatha
    # long ī / ū: the old practice tab leaves the mark off the letter before ي / و
    NOMARK = "(?![\u064b-\u0652\u0670])"
    s = re.sub("([\u0621-\u0646\u0647\u0629])(?=\u064a" + NOMARK + ")", "\\1\u0650", s)
    s = re.sub("([\u0621-\u0646\u0647\u0629])(?=\u0648" + NOMARK + ")", "\\1" + DAMMA, s)
    s = " ".join(TOKEN_FIX.get(t, t) for t in s.split(" "))
    return unicodedata.normalize("NFC", s)


def has_tashkeel(s):
    return any(c in TASHKEEL for c in s)


# ---------- transliteration ----------
TR_FIX = [("’", "ʾ"), ("ʼ", "ʾ"), ("'", "ʾ"), ("‘", "ʿ"), ("`", "ʿ"), ("ʻ", "ʿ"),
          ("ˤ", "ʿ"), ("ʕ", "ʿ")]


def tr_norm(s):
    s = unicodedata.normalize("NFC", clean(s))
    for a, b in TR_FIX:
        s = s.replace(a, b)
    s = s.lower()
    s = re.sub(r"^(wa|fa|bi|li|ka) (?=\S)", r"\1-", s)           # wa ʿalaykum -> wa-ʿalaykum
    s = re.sub(r"^(bi|li|ka|wa|fa)-?([sdtnrzlṣḍṭẓ]|sh|th|dh)-(?=\S)", r"\1-\2-", s)
    return s


def slug(s):
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = s.replace("ʿ", "").replace("ʾ", "")
    s = re.sub(r"[^a-zA-Z0-9]+", "_", s).strip("_").lower()
    return s or "x"


# ---------- word bank ----------
class Bank:
    def __init__(self):
        self.by_key = {}      # (ar_key, en_lower) -> word
        self.words = []
        self.merged = 0
        self.variants = []    # spellings merged under one key
        self.ids = set()

    def add(self, ar, tr, en, source):
        ar, en = canon(ar), clean(en)
        key = (ar_key(ar), en.lower())
        w = self.by_key.get(key)
        if w:
            self.merged += 1
            if ar != w["ar"] and ar not in w["_alts"]:
                w["_alts"].append(ar)
            if tr_norm(tr) != w["tr"] and tr_norm(tr) not in w["_trs"]:
                w["_trs"].append(tr_norm(tr))
            # keep the spelling with more vowel marks
            if sum(c in TASHKEEL for c in ar) > sum(c in TASHKEEL for c in w["ar"]):
                w["ar"] = ar
            return w
        w = {"id": self.new_id(tr, en), "ar": ar, "tr": tr_norm(tr), "en": en,
             "ur": "", "ur_reviewed": False, "unit": None, "type": "",
             "lemma": "", "_alts": [], "_trs": [], "_src": source}
        if not has_tashkeel(ar) and re.search("[ء-ي]{2,}", ar):
            w["check"] = True
        self.by_key[key] = w
        self.words.append(w)
        return w

    def new_id(self, tr, en):
        base = "w_" + slug(tr)
        if base not in self.ids:
            self.ids.add(base)
            return base
        b2 = base + "_" + slug(en)[:14].strip("_")
        i, cand = 2, b2
        while cand in self.ids:
            cand, i = f"{b2}_{i}", i + 1
        self.ids.add(cand)
        return cand


# ---------- extraction ----------
def wordtable(node, bank, source, report):
    ids = []
    t = node.find("table", "wordtable")
    if not t:
        return ids
    for tr in t.find_all("tr"):
        a, b, c = tr.find("td", "wa"), tr.find("td", "wt"), tr.find("td", "we")
        if not (a and b and c):
            continue
        ids.append(bank.add(a.text(), b.text(), c.text(), source)["id"])
    return ids


def extract_lines(scene, bank, source, report, dialogue):
    lines = []
    for ln in scene.find_all("div", "line"):
        pn = ln.find("span", "pn")
        pen = ln.find("span", "pen")
        arb = ln.find("div", "arabic-answer")
        if not (pen and arb):
            report["unmatched"].append(f"{source}: line without English or Arabic")
            continue
        words = wordtable(ln, bank, source, report)
        if not words:
            report["unmatched"].append(f"{source} {clean(pen.text())[:40]}: no word table")
        row = {"n": int(pn.text().strip().rstrip(".")) if pn else None}
        if dialogue:
            sp = ln.find("span", "speaker")
            row["who"] = clean(sp.text()) if sp else ""
        row.update({"en": clean(pen.text()), "ar": canon(arb.text()), "words": words})
        lines.append(row)
    return lines


def main():
    dom = Builder()
    dom.feed(SRC.read_text(encoding="utf-8"))
    root = dom.root
    bank = Bank()
    report = {"unmatched": []}

    sections = {s.attrs.get("id"): s for s in root.find_all("section")}

    # Vocabulary
    groups, rows_total = [], 0
    for i, sec in enumerate(sections["vocab"].children("details", "sec"), 1):
        title = clean(sec.find("summary").text())
        body = sec.find("div", "sec-body")
        notes = [clean(n.text()) for n in body.children("div", "note")]
        g = {"id": f"g{i:02d}", "title": title, "unit": None}
        if notes:
            g["note"] = " ".join(notes)
        tables = body.find_all("table")
        has_tr = bool(tables and tables[0].find("td", "tr"))
        if not has_tr:
            # a plain grid (for example male / female / English): keep headers and cells
            g["kind"] = "grid"
            g["headers"] = [clean(th.text()) for th in tables[0].find_all("th")]
            g["rows"] = []
            for tr in tables[0].find_all("tr"):
                tds = tr.find_all("td")
                if tds:
                    g["rows"].append([{"ar": canon(td.text())} if "ar" in td.classes
                                      else {"en": clean(td.text())} for td in tds])
        else:
            g["rows"] = []
            for tb in tables:
                for tr in tb.find_all("tr"):
                    ar, tra = tr.find("td", "ar"), tr.find("td", "tr")
                    tds = tr.find_all("td")
                    if not (ar and tra and len(tds) >= 3):
                        continue
                    g["rows"].append({"ar": canon(ar.text()), "tr": tr_norm(tra.text()),
                                      "en": clean(tds[2].text())})
        rows_total += len(g["rows"])
        groups.append(g)

    # Practice
    dialogues = []
    for i, sc in enumerate(sections["practice"].children("details", "scene"), 1):
        title = clean(sc.find("summary").text())
        title = re.sub(r"^Scene \d+\s*[—-]\s*", "", title)
        speakers = {}
        m = re.search(r"\((.*)\)", title)
        if m and re.search(r"\b[AB]\b", m.group(1)):
            for part in re.split(r"[,;]\s*", m.group(1)):
                mm = re.match(r"([AB])\s+(?:is|asks)\s*(.*)", part.strip())
                if mm:
                    speakers[mm.group(1)] = mm.group(2) or "asks"
        d = {"id": f"d{i:02d}", "unit": None, "title": title, "speakers": speakers,
             "lines": extract_lines(sc, bank, f"d{i:02d}", report, True)}
        dialogues.append(d)

    # Speeches
    speeches = []
    for i, sc in enumerate(sections["speech"].children("details", "scene"), 1):
        title = clean(sc.find("summary").text())
        mins = re.search(r"about (\d+) minutes", title)
        body = sc.find("div", "sec-body")
        notes = [clean(n.text()) for n in body.children("div", "note")]
        s = {"id": f"s{i}", "title": re.sub(r"\s*\(about \d+ minutes[^)]*\)", "", re.sub(r"^Part \d+:\s*", "", title)),
             "minutes": int(mins.group(1)) if mins else None,
             "personal": i >= 3, "unit": None,
             "notes": notes,
             "sentences": [{k: v for k, v in l.items() if k != "n"}
                           for l in extract_lines(sc, bank, f"s{i}", report, False)]}
        speeches.append(s)

    # Every vocab row becomes word(s) in the bank; the row keeps only the ids.
    # "a / b" rows with matching transliteration are split into two words.
    def split_en(en, n):
        m = re.match(r"^(.*?)\s*\((.+)\)$", en)
        if m and " / " in m.group(2) and len(m.group(2).split(" / ")) == n:
            return [f"{m.group(1)} ({x})" for x in m.group(2).split(" / ")]
        parts = en.split(" / ")
        return parts if len(parts) == n else [en] * n

    ref = 0
    for g in groups:
        if g.get("kind") == "grid":
            continue
        new_rows = []
        for r in g["rows"]:
            ars, trs = r["ar"].split(" / "), r["tr"].split(" / ")
            if len(ars) > 1 and len(ars) == len(trs):
                ens = split_en(r["en"], len(ars))
                ids = [bank.add(a, t, e, g["id"])["id"] for a, t, e in zip(ars, trs, ens)]
            else:
                ids = [bank.add(r["ar"], r["tr"], r["en"], g["id"])["id"]]
            new_rows.append({"word": ids[0]} if len(ids) == 1 else {"words": ids, "en": r["en"]})
            ref += len(ids)
        g["rows"] = new_rows

    for w in bank.words:
        w.pop("check", None)
        if not has_tashkeel(w["ar"]) and re.search("[\u0621-\u064a]{2,}", w["ar"]):
            w["check"] = True

    # keep hand-made fields
    ov_path = ROOT / "tools" / "overrides.json"
    ov = json.loads(ov_path.read_text(encoding="utf-8")) if ov_path.exists() else {}
    for w in bank.words:
        w.update(ov.get(w["id"], {}))

    # report
    alts = [(w["id"], w["ar"], w["_alts"]) for w in bank.words if w["_alts"]]
    trs = [(w["id"], w["tr"], w["_trs"]) for w in bank.words if w["_trs"]]
    for w in bank.words:
        for k in ("_alts", "_trs", "_src"):
            w.pop(k, None)
    out = {"words": bank.words, "dialogues": dialogues, "speeches": speeches,
           "vocab_groups": groups}
    DATA.mkdir(exist_ok=True)
    for name, obj in out.items():
        (DATA / f"{name}.json").write_text(
            json.dumps(obj, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")

    n_d = sum(len(d["lines"]) for d in dialogues)
    n_s = sum(len(s["sentences"]) for s in speeches)
    print(f"words in bank:        {len(bank.words)}")
    print(f"duplicates merged:    {bank.merged}")
    print(f"vocab groups:         {len(groups)} ({rows_total} rows, {ref} word links)")
    print(f"dialogues:            {len(dialogues)} ({n_d} lines)")
    print(f"speeches:             {len(speeches)} ({n_s} sentences)")
    print(f"words flagged check:  {sum(1 for w in bank.words if w.get('check'))}")
    print(f"same word, 2 spellings: {len(alts)}   same word, 2 translits: {len(trs)}")
    print(f"unmatched:            {len(report['unmatched'])}")
    for u in report["unmatched"][:20]:
        print("  -", u)
    if "-v" in sys.argv:
        for a in alts[:60]:
            print("  alt", a)
        for t in trs[:60]:
            print("  tr ", t)


if __name__ == "__main__":
    main()
