"""Local dev server that tells the browser never to keep a copy, so Chrome always shows the latest files.
Run: python3 tools/serve.py [port]   (default 8000)"""
import functools
import http.server
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 256   # Chrome asks for many files at once


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    handler = functools.partial(NoCache, directory=str(ROOT))
    print(f"Serving {ROOT} at http://localhost:{port}/ (no cache)")
    Server(("", port), handler).serve_forever()
