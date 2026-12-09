# Arabic Playbook

An offline-first Arabic study app (for the textbook Al-Arabiyya Bayna Yadayka). Plain HTML, CSS and JavaScript, no build step, hosted on GitHub Pages. All stages are done: data, app shell, offline, redesign, grammar, dictionary, personalization, study tools.

## Data (`data/`)
- `words.json`: the one word bank. One entry per form and meaning.
- `dialogues.json`, `speeches.json`: sentences list word IDs.
- `vocab_groups.json`: the topic tables. Rows point to word IDs. `grid` groups keep plain cells.
- `units.json`: unit numbers (one unit per dialogue).
- `grammar.json`: grammar topics (rules, tables, examples taken from lesson lines). `validate.py` checks the examples still match their lesson lines.

## Tools (`tools/`, Python 3, standard library only)
```
python3 tools/extract.py    # rebuild data from source/arabic-vocab-practice.html
python3 tools/enrich.py     # add unit, lemma, type, Urdu
python3 tools/sw_version.py # after ANY change to an app file: new offline cache version
python3 tools/validate.py   # run before every commit (also checks sw.js is up to date)
```
- `tools/urdu.json`: Urdu by word id (not reviewed by a native speaker).
- `tools/overrides.json`: hand fixes per word id (for example `"extra": true`).
- `lemma` is a stem key, not a root. `type` is a first guess.

## Run locally
`python3 -m http.server` in this folder, then open http://localhost:8000 .

## Add content
Put a JSON file in `inbox/`, then ask Claude to add it. It reuses word IDs, adds new words, runs the validator and moves the file to `inbox/done/`.

## Deploy
GitHub Pages from the repo root. All paths are relative. (Not set up yet.)

## Tests
`python3 tests/ui_test.py` and `python3 tests/offline_test.py` (Playwright for Python). Screenshots go to `test-results/`.

## Dictionary (stage 6)
Tap or hover any Arabic word to see a card (Arabic, how to say it, English, Urdu, unit, speak). The Dictionary area searches Arabic, English and Urdu. Language setting: English, Urdu or both. Code: js/dict.js, css/dict.css.

## Personalization (stage 7)
My profile asks a few skippable questions and builds your own speech from the answers (js/personal.js, js/profile.js). Answers stay in the browser; Download and Load profile move them. Reading size (Arabic and text) is set there too (js/prefs.js).

## Study tools (stage 8)
- Flashcards (js/cards.js, js/srs.js): spaced repetition with Leitner boxes, 10 new cards a day, a "Words to fix" list for missed words. Progress is saved in the browser.
- Presenting mode (js/present.js): the Present button in a speech opens big Arabic, one sentence at a time, a countdown timer, English hidden until you ask.
- Audio: the speaker buttons are switched off (SPEAK in js/dict.js). Per-word recorded audio is planned.

## Local server
`python3 tools/serve.py` serves the app with no caching, so the browser always shows the latest files.
