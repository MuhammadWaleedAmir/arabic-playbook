#!/usr/bin/env python3
"""UI check with Playwright (python). Starts its own static server.
Run: python3 tests/ui_test.py   Screenshots go to test-results/ (ignored by git)."""
import functools, http.server, socketserver, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "test-results"
OUT.mkdir(exist_ok=True)
fails = []


def check(cond, msg):
    print(("ok   " if cond else "FAIL ") + msg)
    if not cond:
        fails.append(msg)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    handler = functools.partial(Quiet, directory=str(ROOT))
    srv = socketserver.TCPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, srv.server_address[1]


def main():
    srv, port = serve()
    base = f"http://127.0.0.1:{port}/index.html"
    with sync_playwright() as p:
        b = p.chromium.launch()
        for name, size in (("phone", {"width": 390, "height": 844}), ("desktop", {"width": 1280, "height": 900})):
            ctx = b.new_context(viewport=size)
            page = ctx.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: m.type == "error" and errors.append(m.text))
            page.goto(base)
            page.wait_for_selector("#vocab details.sec")
            check(page.locator("#vocab details.sec").count() == 34, f"{name}: 34 vocab groups")
            check(page.locator("#vocab details.sec[open]").count() == 0, f"{name}: vocab collapsed by default")
            page.click("#vocab [data-act=expand]")
            check(page.locator("#vocab details.sec:not([open])").count() == 0, f"{name}: expand all")
            page.screenshot(path=str(OUT / f"{name}-vocab.png"))
            page.click("#vocab [data-act=collapse]")
            check(page.locator("#vocab details.sec[open]").count() == 0, f"{name}: collapse all")
            # no horizontal scroll on the page
            check(page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1"), f"{name}: no sideways scroll")

            page.click("#tab-practice")
            check(page.locator("#practice details.sec").count() == 25, f"{name}: 25 scenes")
            check(not page.locator("#practice [data-show=ar]").is_checked(), f"{name}: practice Arabic starts off")
            check(page.locator("#practice [data-show=en]").is_checked(), f"{name}: practice English starts on")
            page.locator("#practice details.sec > summary").first.click()
            line = page.locator("#practice .line").first
            check(not line.locator(".ar-copy").is_visible(), f"{name}: Arabic hidden in practice")
            line.locator("details.answer > summary").click()
            check(line.locator(".arabic-answer").is_visible(), f"{name}: Show answer shows Arabic")
            check(line.locator("table.wordtable tbody tr").count() == 2, f"{name}: word table rows")
            page.screenshot(path=str(OUT / f"{name}-practice.png"))
            page.locator("#practice [data-show=ar]").check()
            check(line.locator(".ar-copy").is_visible(), f"{name}: Arabic checkbox shows Arabic")
            page.locator("#practice [data-show=en]").uncheck()
            check(not line.locator(".pen").is_visible(), f"{name}: English checkbox hides English")
            page.screenshot(path=str(OUT / f"{name}-practice-ar.png"))

            page.click("#tab-speech")
            check(page.locator("#speech details.sec").count() == 4, f"{name}: 4 speeches")
            check(page.locator("#speech [data-show=ar]").is_checked() and page.locator("#speech [data-show=en]").is_checked(),
                  f"{name}: speeches start with both on")
            page.locator("#speech details.sec > summary").first.click()
            page.screenshot(path=str(OUT / f"{name}-speech.png"))
            check(not errors, f"{name}: no console errors {errors[:2]}")
            ctx.close()

            if name == "phone":   # dark mode screenshot
                ctx = b.new_context(viewport=size, color_scheme="dark")
                page = ctx.new_page()
                page.goto(base)
                page.wait_for_selector("#vocab details.sec")
                page.click("#vocab [data-act=expand]")
                page.screenshot(path=str(OUT / "phone-vocab-dark.png"))
                ctx.close()
        b.close()
    srv.shutdown()
    print("\nFAILED" if fails else "\nall ok", len(fails) or "")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
