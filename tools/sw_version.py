#!/usr/bin/env python3
"""Write the cache version and file list into sw.js.

  python3 tools/sw_version.py          update sw.js
  python3 tools/sw_version.py --check  exit 1 if sw.js is out of date (used by validate.py)

VERSION is a hash of every cached file, so any change makes a new cache and old caches are deleted.
"""
import hashlib, json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SW = ROOT / "sw.js"
INCLUDE = ["index.html", "manifest.webmanifest", "css", "js", "data", "fonts", "icons"]
SKIP_SUFFIX = {".md"}


def files():
    out = []
    for item in INCLUDE:
        p = ROOT / item
        found = [p] if p.is_file() else sorted(x for x in p.rglob("*") if x.is_file())
        out += [f for f in found if f.suffix not in SKIP_SUFFIX and not f.name.startswith(".")]
    return out


def build():
    fl = files()
    h = hashlib.sha256()
    for f in fl:
        h.update(f.relative_to(ROOT).as_posix().encode())
        h.update(f.read_bytes())
    version = h.hexdigest()[:10]
    assets = ["./"] + ["./" + f.relative_to(ROOT).as_posix() for f in fl]
    block = f'/* BEGIN GENERATED */\nconst VERSION = "{version}";\nconst ASSETS = {json.dumps(assets, indent=2)};\n/* END GENERATED */'
    src = SW.read_text(encoding="utf-8")
    new = re.sub(r"/\* BEGIN GENERATED \*/.*?/\* END GENERATED \*/", lambda m: block, src, flags=re.S)
    return src, new, version


def main():
    src, new, version = build()
    if "--check" in sys.argv:
        if src != new:
            print("sw.js is out of date. Run: python3 tools/sw_version.py")
            sys.exit(1)
        print(f"sw.js is up to date (version {version})")
        return
    SW.write_text(new, encoding="utf-8")
    print(f"sw.js updated: version {version}, {new.count(chr(10) + '  \"./')} files")


if __name__ == "__main__":
    main()
