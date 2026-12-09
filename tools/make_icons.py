#!/usr/bin/env python3
"""Draw the app icons (192, 512, maskable 512, apple 180) with Playwright. Run once, or when the design changes."""
import functools, http.server, socketserver, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
HTML = """<style>@font-face{font-family:Amiri;src:url('/fonts/Amiri-Bold.ttf')}
html,body{margin:0;background:transparent}
.i{width:%(s)dpx;height:%(s)dpx;background:#1f6f5c;border-radius:%(r)dpx;display:flex;align-items:center;justify-content:center;
color:#fdfaf3;font:700 %(f)dpx/1.5 Amiri;padding-bottom:6%%}</style><div class=i>ع</div>"""
SIZES = {"icon-192.png": (192, 38, 112), "icon-512.png": (512, 100, 300),
         "icon-maskable-512.png": (512, 0, 220), "apple-touch-icon.png": (180, 0, 90)}


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def main():
    srv = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}"
    with sync_playwright() as p:
        b = p.chromium.launch()
        for name, (s, r, f) in SIZES.items():
            page = b.new_page(viewport={"width": s, "height": s})
            page.goto(base + "/index.html")      # same origin so the font URL works
            page.set_content(HTML % {"s": s, "r": r, "f": f})
            page.evaluate("document.fonts.ready")
            page.wait_for_timeout(300)
            page.screenshot(path=str(ROOT / "icons" / name), omit_background=True)
            page.close()
        b.close()
    srv.shutdown()


if __name__ == "__main__":
    main()
