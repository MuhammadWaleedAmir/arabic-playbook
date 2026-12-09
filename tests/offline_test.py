#!/usr/bin/env python3
"""Offline check. Serves the app under a sub-folder (like GitHub Pages: /arabic-playbook/),
visits once, goes offline, reloads, and checks the app still works.
Run: python3 tests/offline_test.py"""
import functools, http.server, json, re, socketserver, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PREFIX = "/arabic-playbook/"
fails = []


def check(cond, msg):
    print(("ok   " if cond else "FAIL ") + msg)
    if not cond:
        fails.append(msg)


NEW_VERSION = {"on": False}


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        if NEW_VERSION["on"] and self.path.split("?")[0].endswith("/sw.js"):
            body = (ROOT / "sw.js").read_text().replace('const VERSION = "', 'const VERSION = "next-').encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/javascript")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()
    def translate_path(self, path):
        if path.startswith(PREFIX):
            path = "/" + path[len(PREFIX):]
        else:
            return str(ROOT / "__not_found__")
        return super().translate_path(path)


def main():
    srv = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}{PREFIX}index.html"
    assets = json.loads(re.search(r"const ASSETS = (\[.*?\]);", (ROOT / "sw.js").read_text(), re.S).group(1))
    version = re.search(r'const VERSION = "(\w+)"', (ROOT / "sw.js").read_text()).group(1)

    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url)
        page.wait_for_selector("#vocab details.sec", state="attached")  # Home is the first page now
        page.evaluate("navigator.serviceWorker.ready.then(() => true)")
        page.reload()                                      # now the worker controls the page
        page.wait_for_selector("#vocab details.sec", state="attached")  # Home is the first page now
        check(page.evaluate("navigator.serviceWorker.controller !== null"), "service worker controls the page")

        cached = page.evaluate("""async () => {
            const names = await caches.keys();
            const out = {};
            for (const n of names) out[n] = (await (await caches.open(n)).keys()).map(r => new URL(r.url).pathname);
            return out; }""")
        check(list(cached) == [f"arabic-playbook-{version}"], f"one cache named for version {version}")
        paths = set(next(iter(cached.values())))
        missing = [a for a in assets if (PREFIX + a[2:]) not in paths and a != "./"]
        check(not missing, f"every asset is cached {missing[:3]}")

        # --- offline ---
        ctx.set_offline(True)
        page.reload()
        page.wait_for_selector("#vocab details.sec", state="attached", timeout=10000)
        check(page.locator("#vocab details.sec").count() == 34, "offline: vocabulary loads from cache")
        page.click("#tab-practice")
        page.locator("#practice details.sec > summary").first.click()
        page.locator("#practice details.answer > summary").first.click()
        check(page.locator("#practice .arabic-answer").first.is_visible(), "offline: practice works")
        page.click("#tab-speech")
        check(page.locator("#speech details.sec").count() == 4, "offline: speeches load")
        font_ok = page.evaluate("document.fonts.check('20px Amiri')")
        check(font_ok, "offline: Amiri font is available")
        check(not errors, f"no page errors {errors[:2]}")
        page.screenshot(path=str(ROOT / "test-results" / "offline-phone.png"))

        # --- manifest ---
        ctx.set_offline(False)
        man = page.evaluate("fetch('manifest.webmanifest').then(r => r.json())")
        check(man["display"] == "standalone" and len(man["icons"]) >= 2, "manifest has name, display and icons")
        for icon in man["icons"]:
            ok = page.evaluate("u => fetch(u).then(r => r.ok)", icon["src"])
            check(ok, f"icon {icon['src']} loads")
        # --- update: a new version replaces the old cache ---
        NEW_VERSION["on"] = True
        page.evaluate("navigator.serviceWorker.getRegistration().then(r => r.update())")
        page.wait_for_function(f"caches.keys().then(k => k.length === 1 && k[0] === 'arabic-playbook-next-{version}')", timeout=10000)
        check(True, "update: new version cached and old cache deleted")
        b.close()
    srv.shutdown()
    print("\nFAILED" if fails else "\nall ok")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
