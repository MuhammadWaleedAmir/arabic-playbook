"""Arabic helpers shared by enrich.py and validate.py (standard library only)."""
import re

MARKS = re.compile("[ً-ْٰـ]")
PREFIXES = ["وال", "فال", "بال", "كال", "لل", "ال", "و", "ف", "ب", "ل", "ك", "س"]
# longest first. Endings: my, your, his, her, our, their, past ت, plural/dual, feminine
SUFFIXES = ["كما", "هما", "تما", "ها", "هم", "هن", "كم", "كن", "نا", "تم", "تن", "ون", "ين", "ان",
            "ات", "تي", "تو", "ني", "ي", "ك", "ه", "ت", "ا", "ه", "ة"]


def norm(s):
    s = MARKS.sub("", s)
    s = re.sub("[أإآٱ]", "ا", s)
    s = s.replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    return s


def tokens(s):
    return [t for t in re.split(r"[\s.،؟!:؛,?/()\-]+", s) if t]


IRREGULAR = {"كنت": "كان", "كنا": "كان", "كنتم": "كان", "كنتن": "كان"}   # hollow verb كان + past ending


def candidates(token):
    """All plausible stems of one token (the token itself comes first)."""
    t = norm(token)
    out, seen = [t], {t}
    if t in IRREGULAR:
        out.append(IRREGULAR[t]); seen.add(IRREGULAR[t])
    frontier = [t]
    for _ in range(2):                                   # up to 3 layers of clitics
        nxt = []
        for x in frontier:
            for p in PREFIXES:
                if x.startswith(p) and len(x) - len(p) >= 2:
                    y = x[len(p):]
                    if y not in seen:
                        seen.add(y); out.append(y); nxt.append(y)
            for sfx in SUFFIXES:
                if x.endswith(sfx) and len(x) - len(sfx) >= 3:
                    y = x[:-len(sfx)]
                    if y not in seen:
                        seen.add(y); out.append(y); nxt.append(y)
        frontier = nxt
    return out


def stem(token):
    """One main stem: strip the article / prefixes, then one ending."""
    t = norm(token)
    for p in PREFIXES[:6]:
        if t.startswith(p) and len(t) - len(p) >= 2:
            t = t[len(p):]
            break
    for p in ("ال",):
        if t.startswith(p) and len(t) - len(p) >= 2:
            t = t[2:]
    for sfx in SUFFIXES:
        if t.endswith(sfx) and len(t) - len(sfx) >= 3:
            t = t[:-len(sfx)]
            break
    return t
