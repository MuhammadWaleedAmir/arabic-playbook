#!/usr/bin/env python3
"""UI check with Playwright (python). Starts its own static server.
Run: python3 tests/ui_test.py
Screenshots: test-results/final2/{phone|desktop}-{light|dark}-{1-home,2-vocab-open,3-practice,4-speech,5-nav}.png
(test-results/ is ignored by git)."""
import functools, http.server, socketserver, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "test-results" / "final2"
OUT.mkdir(parents=True, exist_ok=True)
SIZES = {"phone": {"width": 390, "height": 844}, "desktop": {"width": 1280, "height": 900}}
fails = []

# colour token pairs that must pass WCAG AA (4.5 for text)
PAIRS = [("--ink", "--bg"), ("--ink", "--surface"), ("--muted", "--bg"), ("--muted", "--surface"), ("--muted", "--surface-2"),
         ("--accent", "--surface"), ("--accent", "--bg"), ("--accent", "--accent-soft"), ("--accent", "--you"),
         ("--accent-ink", "--accent"), ("--accent-ink", "--accent-2"), ("--gold", "--surface"), ("--gold", "--surface-2"),
         ("--ink", "--you"), ("--ink", "--surface-2"), ("--ok", "--surface")]


def check(cond, msg):
    print(("ok   " if cond else "FAIL ") + msg)
    if not cond:
        fails.append(msg)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256   # many files are asked for at once


def serve():
    srv = Server(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, srv.server_address[1]


def contrast(a, b):
    def lum(x):
        x = x.strip().lstrip("#")
        c = [int(x[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        c = [v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    hi, lo = sorted((lum(a), lum(b)), reverse=True)
    return (hi + 0.05) / (lo + 0.05)


def no_sideways(page):
    return page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")


def area(page, name):   # bottom bar on phones, sidebar on desktop
    page.locator(f"[data-area={name}]:visible").first.click()


def run(b, base, name, scheme):
    tag = f"{name} {scheme}"
    shot = lambda what: page.screenshot(path=str(OUT / f"{name}-{scheme}-{what}.png"))
    ctx = b.new_context(viewport=SIZES[name], color_scheme=scheme, reduced_motion="reduce",
                        service_workers="block")   # the offline test covers the worker
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    page.goto(base)
    page.wait_for_selector("#home .unit.near")

    # Home: unit path and continue card
    check(page.locator("#home .path > .unit:visible").count() == 5, f"{tag}: home shows the next 5 units first")
    page.click("#home .show-all")
    check(page.locator("#home .path > .unit:visible").count() == 25, f"{tag}: home shows 25 units after Show all")
    check(page.locator("#home .show-all").inner_text() == "Show fewer", f"{tag}: button turns into Show fewer")
    page.click("#home .show-all")
    check(page.locator("#home .path > .unit:visible").count() == 5, f"{tag}: Show fewer goes back to 5 units")
    check(page.locator("#home .continue").is_visible(), f"{tag}: home continue card")
    check(no_sideways(page), f"{tag}: no sideways scroll on home")
    shot("1-home")

    for fg, bg in PAIRS:
        a, c = page.evaluate(f"['{fg}','{bg}'].map(v => getComputedStyle(document.documentElement).getPropertyValue(v))")
        r = contrast(a, c)
        check(r >= 4.5, f"{tag}: contrast {fg} on {bg} = {r:.2f}")

    # Vocabulary: 34 groups, sorted by unit, collapsed, expand and collapse all
    area(page, "vocab")
    groups = page.locator("#vocab details.sec")
    check(groups.count() == 34, f"{tag}: 34 vocab groups")
    units = [int(u) for u in groups.evaluate_all("els => els.map(e => e.dataset.unit)")]
    check(units == sorted(units), f"{tag}: vocab groups in unit order")
    check(page.locator("#vocab details.sec[open]").count() == 0, f"{tag}: vocab collapsed by default")
    page.click("#vocab [data-act=expand]")
    check(page.locator("#vocab details.sec:not([open])").count() == 0, f"{tag}: expand all")
    check(no_sideways(page), f"{tag}: no sideways scroll with all vocab open")
    page.click("#vocab [data-act=collapse]")
    check(page.locator("#vocab details.sec[open]").count() == 0, f"{tag}: collapse all")
    page.locator("#vocab details.sec > summary").first.click()
    page.evaluate("window.scrollTo(0, 0)")
    shot("2-vocab-open")

    # Practice: 25 scenes, Arabic starts off, answer shows Arabic and the word table
    area(page, "practice")
    check(page.locator("#practice details.sec").count() == 25, f"{tag}: 25 scenes")
    check(not page.locator("#practice [data-show=ar]").is_checked(), f"{tag}: practice Arabic starts off")
    check(page.locator("#practice [data-show=en]").is_checked(), f"{tag}: practice English starts on")
    page.locator("#practice details.sec > summary").first.click()
    line = page.locator("#practice .line").first
    check(not line.locator(".ar-copy").is_visible(), f"{tag}: Arabic hidden in practice")
    line.locator("details.answer > summary").click()
    check(line.locator(".arabic-answer").is_visible(), f"{tag}: Show answer shows Arabic")
    check(line.locator("table.wordtable tbody tr").count() == 2, f"{tag}: word table rows")
    page.locator("#practice [data-show=ar]").check()
    check(line.locator(".ar-copy").is_visible(), f"{tag}: Arabic checkbox shows Arabic")
    page.locator("#practice [data-show=en]").uncheck()
    check(not line.locator(".pen").is_visible(), f"{tag}: English checkbox hides English")
    page.locator("#practice [data-show=en]").check()
    page.evaluate("window.scrollTo(0, document.querySelector('#practice details.sec').offsetTop - 70)")
    shot("3-practice")
    check(no_sideways(page), f"{tag}: no sideways scroll in practice")

    # Speeches: 4, both on, long whole speech does not overflow
    area(page, "speech")
    check(page.locator("#speech details.sec").count() == 4, f"{tag}: 4 speeches")
    check(page.locator("#speech [data-show=ar]").is_checked() and page.locator("#speech [data-show=en]").is_checked(),
          f"{tag}: speeches start with both on")
    page.locator("#speech details.sec > summary").first.click()
    sp = page.locator("#speech details.sec").first
    sp.locator("details.whole > summary").click()
    check(no_sideways(page), f"{tag}: no sideways scroll with the whole speech open")
    page.locator("#speech [data-show=ar]").uncheck()
    check(not sp.locator(".sent .arabic-answer").first.is_visible(), f"{tag}: speech Arabic checkbox hides Arabic")
    page.locator("#speech [data-show=ar]").check()
    sp.locator("details.whole > summary").click()
    page.evaluate("window.scrollTo(0, 0)")
    shot("4-speech")

    # Grammar: 7 topics, collapsed, rules and examples drawn from data, example words match
    area(page, "grammar")
    gsecs = page.locator("#grammar details.sec")
    check(gsecs.count() == 8, f"{tag}: 8 grammar topics")
    check(page.locator("#grammar details.sec[open]").count() == 0, f"{tag}: grammar collapsed by default")
    page.locator("#grammar details.sec > summary").first.click()
    check(gsecs.first.locator(".gr-rules li").count() >= 4, f"{tag}: grammar rules are shown")
    check(gsecs.first.locator(".gr-ex").count() >= 2, f"{tag}: grammar examples from lessons are shown")
    gsecs.first.locator(".gr-ex details.answer > summary").first.click()
    check(gsecs.first.locator(".gr-ex table.wordtable tbody tr").count() >= 2, f"{tag}: grammar example word table")
    check(gsecs.first.locator("td.ar").count() > 10, f"{tag}: grammar tables show Arabic")
    check(no_sideways(page), f"{tag}: no sideways scroll in grammar")
    page.click("#grammar [data-act=expand]")
    check(page.locator("#grammar details.sec:not([open])").count() == 0, f"{tag}: grammar expand all")
    check(no_sideways(page), f"{tag}: no sideways scroll with all grammar open")
    page.click("#grammar [data-act=collapse]")
    check(page.locator("#grammar details.sec[open]").count() == 0, f"{tag}: grammar collapse all")
    shot("4b-grammar")

    # Navigation: drawer on phones, search, continue after reload
    if page.locator("#menu-btn").is_visible():
        page.click("#menu-btn")
        check(page.locator("#sidebar").is_visible(), f"{tag}: drawer opens")
    page.locator("#search").fill("family")
    page.wait_for_timeout(100)
    shot("5-nav")
    page.locator("#search").press("Enter")
    page.wait_for_timeout(200)
    check(page.locator("#vocab").is_visible() and page.locator("#vocab details.sec[open]").count() >= 1,
          f"{tag}: search Enter opens the Family group")
    page.goto(base)
    page.wait_for_selector("#home .unit.near")
    cont = page.locator("#home .continue-title").inner_text()
    check("Family" in cont, f"{tag}: continue shows the last section ({cont!r})")

    # Dictionary: word card (tap, Urdu, Escape) and page search in Arabic, English, Urdu
    area(page, "speech")
    page.click("#speech [data-act=expand]")
    page.locator("#speech .w:visible").first.click()
    card = page.locator("#wcard")
    check(card.is_visible(), f"{tag}: tapping a word opens the card")
    check(page.locator("#wcard .m-ur").count() > 0, f"{tag}: card has Urdu")
    page.keyboard.press("Escape")
    check(not card.is_visible(), f"{tag}: Escape closes the card")
    if page.locator("#menu-btn").is_visible():
        page.click("#menu-btn")   # Dictionary sits in the phone drawer
    area(page, "dictionary")
    q = page.locator("#dict-q")
    for term in ("شكر", "thank", "شکریہ"):
        q.fill(term)
        page.wait_for_timeout(300)
        check(page.locator(".dict-row").count() > 0, f"{tag}: dictionary finds {term}")
    q.fill("zzzzqq")
    page.wait_for_timeout(300)
    check(page.locator(".dict-row").count() == 0, f"{tag}: no match shows no rows")
    q.fill("")
    page.select_option("#dict-unit", "1")
    page.wait_for_timeout(300)
    check(page.locator(".dict-row").count() > 0, f"{tag}: unit filter works")
    page.locator('[data-lang="ur"]').first.click()
    check(page.evaluate("document.documentElement.dataset.lang") == "ur", f"{tag}: language setting changes")
    page.locator('[data-lang="both"]').first.click()
    check(no_sideways(page), f"{tag}: dictionary no sideways scroll")

    # 200% text must not scroll sideways
    page.evaluate("document.documentElement.style.fontSize = '200%'")
    area(page, "practice")
    check(no_sideways(page), f"{tag}: no sideways scroll at 200% text")

    check(not errors, f"{tag}: no console errors {errors[:2]}")
    ctx.close()


def run_profile(b, base, name, scheme):
    """My profile: the questions open, Escape and Skip work, a typed name shows in My speech."""
    tag = f"{name} {scheme} profile"
    ctx = b.new_context(viewport=SIZES[name], color_scheme=scheme, reduced_motion="reduce", service_workers="block")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    page.goto(base)
    page.wait_for_selector("#home .unit.near")
    area(page, "speech")
    check(page.locator("#speech .me-cta").is_visible(), f"{tag}: no answers yet shows the My profile card")
    page.click("#speech .me-cta [data-area=profile]")
    check(page.locator("#profile").is_visible(), f"{tag}: card opens My profile")
    page.click(".pf-start")
    check(page.locator(".pf-flow").is_visible() and page.locator(".pf-count").inner_text() == "Step 1 of 5", f"{tag}: questions open at step 1")
    page.keyboard.press("Escape")
    check(not page.locator(".pf-flow").is_visible() and page.evaluate("document.activeElement.classList.contains('pf-start')"),
          f"{tag}: Escape closes the questions and returns focus")
    page.click(".pf-start")
    page.locator("input[name=name]").fill("وَلِيد")
    page.locator("input[name=name_en]").fill("Waleed")
    check(page.locator("input[name=name]").get_attribute("dir") == "rtl", f"{tag}: Arabic field is right to left")
    page.click("[data-step-go=skip]")
    check(page.locator(".pf-count").inner_text() == "Step 2 of 5", f"{tag}: Skip moves to step 2")
    page.locator("input[name=job][value=teacher]").check()
    page.click("[data-step-go=back]")
    check(page.locator("input[name=name]").input_value() == "وَلِيد", f"{tag}: Back keeps the answers")
    check(no_sideways(page), f"{tag}: no sideways scroll in My profile")
    sw = page.locator("#fx-trail")
    check(sw.get_attribute("role") == "switch" and page.locator("label[for=fx-trail]").inner_text() == "Paw trail", f"{tag}: Paw trail switch has a label")
    before = sw.get_attribute("aria-checked")
    sw.click()
    saved = page.evaluate("localStorage.getItem('ap-fx')")
    check(sw.get_attribute("aria-checked") != before and saved is not None and '"trail"' in saved, f"{tag}: Paw trail switch works with a click and is saved")
    page.locator('[data-pf="download"]').wait_for()
    page.locator(".pf-data input[type=file]").set_input_files(files=[{"name": "bad.json", "mimeType": "application/json", "buffer": b"not json"}])
    page.wait_for_timeout(200)
    check(page.locator(".pf-msg.bad").is_visible(), f"{tag}: a bad file shows an error")
    area(page, "speech")
    check(page.locator("#speech details.sec").count() == 5, f"{tag}: My speech is added to Speeches")
    page.locator("#speech details.me > summary").click()
    check("وَلِيد" in page.locator("#speech details.me").inner_text(), f"{tag}: typed name appears in My speech")
    check(page.locator("#speech details.me .sent").count() >= 4, f"{tag}: My speech has sentences")
    check(no_sideways(page), f"{tag}: no sideways scroll with My speech open")
    seen = page.evaluate("localStorage.getItem('ap-last')")
    check(seen != "me", f"{tag}: My speech does not replace continue where you left off")
    page.evaluate("document.documentElement.style.fontSize = '200%'")
    if page.locator("#menu-btn").is_visible():
        page.click("#menu-btn")
    area(page, "profile")
    check(no_sideways(page), f"{tag}: no sideways scroll at 200% text")
    page.evaluate("document.documentElement.style.fontSize = ''")
    page.once("dialog", lambda d: d.accept())
    page.click('[data-pf="clear"]')
    area(page, "speech") if not page.locator("#menu-btn").is_visible() else (page.click("#tab-speech"))
    check(page.locator("#speech .me-cta").is_visible(), f"{tag}: Clear answers removes My speech")
    check(not errors, f"{tag}: no console errors {errors[:2]}")
    ctx.close()


def run_study(b, base, name, scheme):
    """Stage 8: flashcards (queue, rating, Again comes back, mistakes list, done) and presenting mode."""
    tag = f"{name} {scheme} study"
    ctx = b.new_context(viewport=SIZES[name], color_scheme=scheme, reduced_motion="reduce", service_workers="block")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    page.goto(base)
    page.wait_for_selector("#home .unit.near")
    if page.locator("#menu-btn").is_visible():
        page.click("#menu-btn")
    area(page, "cards")
    check(page.locator("#cards").is_visible(), f"{tag}: Flashcards opens")
    check(page.locator("#cards .fc-stat").first.inner_text().split()[0] == "0", f"{tag}: nothing due on day one")
    check("10" in page.locator("#cards .fc-go").inner_text(), f"{tag}: 10 new cards offered")
    page.click("#cards .fc-go")
    check(page.locator("#cards .fc-ar").is_visible(), f"{tag}: first card shows Arabic")
    check(page.locator("#cards .fc-rate").count() == 0, f"{tag}: answer is hidden at first")
    page.click("#cards .fc-flip")
    check(page.locator("#cards .fc-rate").count() == 3, f"{tag}: three rating buttons after Show answer")
    check(page.locator("#cards .fc-back .fc-tr").count() == 1, f"{tag}: back shows how to say it")
    page.click("#cards [data-g=again]")
    check(page.locator("#cards .fc-count").inner_text() == "10 left", f"{tag}: Again keeps the card in the session")
    for _ in range(40):
        if page.locator("#cards .fc-done").count():
            break
        if page.locator("#cards .fc-flip").count():
            page.keyboard.press("Space")
        page.keyboard.press("2")
    check(page.locator("#cards .fc-done").is_visible(), f"{tag}: session finishes")
    page.click("#cards .fc-done .pill")
    check(page.locator("#cards .fc-go").count() == 0, f"{tag}: nothing more today after 10 new cards")
    check(page.locator("#cards .fc-list li").count() == 1, f"{tag}: a missed card stays in Words to fix until it is known")
    check(no_sideways(page), f"{tag}: flashcards no sideways scroll")
    # a word missed and left unknown shows up in "Words to fix"
    page.evaluate("localStorage.clear()")
    page.reload()
    page.wait_for_selector("#home .unit.near")
    if page.locator("#menu-btn").is_visible():
        page.click("#menu-btn")
    area(page, "cards")
    page.click("#cards .fc-go")
    page.click("#cards .fc-flip")
    page.click("#cards [data-g=again]")
    page.click("#cards .fc-top .icon-btn")
    check(page.locator("#cards .fc-list li").count() == 1, f"{tag}: a missed word waits in Words to fix")

    # presenting mode
    area(page, "speech")
    page.locator("#speech details.sec > summary").first.click()
    page.locator("#speech .present-btn").first.click()
    dlg = page.locator(".pr-dialog")
    check(dlg.is_visible() and page.locator(".pr-ar").inner_text().strip() != "", f"{tag}: presenting mode shows big Arabic")
    check(not page.locator(".pr-en").is_visible(), f"{tag}: English is hidden at first")
    first = page.locator(".pr-ar").inner_text()
    page.click(".pr-foot .pr-nav >> nth=1")
    check(page.locator(".pr-ar").inner_text() != first and page.locator(".pr-count").inner_text().startswith("2 /"), f"{tag}: Next moves to sentence 2")
    page.keyboard.press("e")
    check(page.locator(".pr-en").is_visible(), f"{tag}: E shows English")
    page.click(".pr-play")
    page.wait_for_timeout(1300)
    check(page.locator(".pr-timer").inner_text() in ("2:59", "2:58"), f"{tag}: timer counts down from 3:00")
    check(no_sideways(page), f"{tag}: presenting no sideways scroll")
    page.keyboard.press("Escape")
    check(not dlg.is_visible(), f"{tag}: Escape closes presenting mode")
    page.evaluate("document.documentElement.style.fontSize = '200%'")
    area(page, "home")
    check(no_sideways(page), f"{tag}: Home has no sideways scroll at 200% text")
    check(not errors, f"{tag}: no console errors {errors[:2]}")
    ctx.close()


def run_about(b, base, name, scheme):
    """About the developer: Home card and sidebar chip open one dialog, Escape closes it, no empty links."""
    tag = f"{name} {scheme} about"
    ctx = b.new_context(viewport=SIZES[name], color_scheme=scheme, service_workers="block")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    page.goto(base)
    page.wait_for_selector("#home .unit.near")
    card = page.locator("#home .about-card")
    check(card.count() == 1 and "Muhammad Waleed" in card.inner_text(), f"{tag}: Home card shows the name")
    dlg = page.locator("#about-dialog")
    check(not dlg.is_visible(), f"{tag}: dialog starts closed")
    check(page.locator("#sidebar .ab-shine").count() == 1, f"{tag}: footer shine is there before About is opened")
    card.locator("[data-about]").click()
    check(dlg.is_visible(), f"{tag}: Home card opens the dialog")
    check(page.locator(".ab-shine").count() == 0 and page.evaluate("localStorage.getItem('ap-about-seen')") == "1",
          f"{tag}: opening About stops the shine and saves ap-about-seen")
    duas = dlg.locator(".ab-dua-ar").all_inner_texts()
    check(duas == ["جَزَاكُمُ اللَّهُ خَيْرًا، وَلَكُمْ بِمِثْلٍ", "رَبِّ زِدْنِي عِلْمًا"], f"{tag}: dialog has the two duas, exact text")
    check(dlg.locator(".w").count() == 0, f"{tag}: duas are not word cards")
    hrefs = dlg.locator("a").evaluate_all("els => els.map(a => a.getAttribute('href') || '')")
    check(hrefs and all(h.strip() and h not in ("#", "mailto:") for h in hrefs), f"{tag}: no empty links {hrefs}")
    held = page.evaluate("document.body.innerText.toLowerCase()")
    check(not dlg.locator(".ab-support").count() and not any(w in held for w in ("support the work", "donat", "raast")), f"{tag}: no support or payment text")
    check(no_sideways(page), f"{tag}: no sideways scroll with the dialog open")
    page.keyboard.press("Escape")
    check(not dlg.is_visible(), f"{tag}: Escape closes the dialog")
    check(page.evaluate("document.activeElement.closest('.about-card') !== null"), f"{tag}: focus returns to the card button")
    phone = page.locator("#menu-btn").is_visible()
    if phone:
        page.click("#menu-btn")
    chip = page.locator("#sidebar .ab-chip")
    check(chip.is_visible(), f"{tag}: sidebar chip is visible without scrolling")
    chip.click()
    check(dlg.is_visible(), f"{tag}: sidebar chip opens the dialog")
    page.keyboard.press("Escape")
    check(not dlg.is_visible(), f"{tag}: Escape closes the dialog from the sidebar")
    if phone:
        check(page.locator("#sidebar").evaluate("el => el.classList.contains('open')"), f"{tag}: drawer stays open under the dialog")
    page.evaluate("document.documentElement.style.fontSize = '200%'")
    chip.click()
    fits = dlg.evaluate("d => d.scrollWidth <= d.clientWidth + 1 && d.getBoundingClientRect().right <= innerWidth + 1")
    check(fits, f"{tag}: dialog fits the screen at 200% text")
    page.locator("#about-dialog .ab-close").click()
    check(not dlg.is_visible(), f"{tag}: Close button closes the dialog")
    check(not errors, f"{tag}: no console errors {errors[:2]}")
    again = ctx.new_page()
    again.goto(base)
    again.wait_for_selector("#sidebar .ab-chip", state="attached")
    check(again.locator(".ab-shine").count() == 0, f"{tag}: with ap-about-seen set there is no shine on load")
    ctx.close()


def main():
    srv, port = serve()
    base = f"http://127.0.0.1:{port}/index.html"
    with sync_playwright() as p:
        b = p.chromium.launch()
        for name in SIZES:
            for scheme in ("light", "dark"):
                run(b, base, name, scheme)
                run_profile(b, base, name, scheme)
                run_about(b, base, name, scheme)
                run_study(b, base, name, scheme)
        b.close()
    srv.shutdown()
    print("\nFAILED" if fails else "\nall ok", len(fails) or "")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
