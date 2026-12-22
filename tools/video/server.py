"""Serves the video page to this computer only and saves what it renders. Run: python server.py      Page: http://localhost:8765/make.html"""
import http.server, pathlib

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parents[1] / "docs" / "LEO_video.mp4"
SAVE = {"/save": OUT, "/shot": HERE / "shot.jpg", "/log": HERE / "log.txt"}


class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=str(HERE), **k)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store"); super().end_headers()

    def do_POST(self):
        origin = self.headers.get("Origin", "")
        if self.path not in SAVE or origin != "http://localhost:8765": self.send_error(403); return
        left = int(self.headers["Content-Length"])
        with open(SAVE[self.path], "wb") as f:
            while left: b = self.rfile.read(min(left, 1 << 20)); f.write(b); left -= len(b)
        self.send_response(204); self.end_headers()

    def log_message(self, *a): pass


http.server.ThreadingHTTPServer(("127.0.0.1", 8765), H).serve_forever()
