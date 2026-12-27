#!/usr/bin/env python3
"""TOEIC Sprint local server — Python standard library only, no installs needed.

Serves the frontend and a small JSON API:
  GET  /api/health   -> {"status": "ok", ...}
  GET  /api/info     -> app metadata + content counts (parsed from content.js markers)
  POST /api/score    -> {"listening_correct": n, "listening_total": n,
                          "reading_correct": n, "reading_total": n}
                        returns scaled scores (5-495 each, total /990)
"""
import json
import os
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FRONTEND = ROOT / "frontend"
PORT = int(os.environ.get("PORT", "8765"))


def scale_score(correct: int, total: int) -> int:
    """Convert a raw score to the TOEIC 5-495 scale for one section."""
    if total <= 0:
        return 5
    correct = max(0, min(correct, total))
    ratio = correct / total
    scaled = round((5 + ratio * 490) / 5) * 5  # TOEIC scores are multiples of 5
    return max(5, min(495, scaled))


def score_payload(data: dict) -> dict:
    listening = scale_score(int(data.get("listening_correct", 0)),
                            int(data.get("listening_total", 0)))
    reading = scale_score(int(data.get("reading_correct", 0)),
                          int(data.get("reading_total", 0)))
    return {
        "listening": listening,
        "reading": reading,
        "total": listening + reading,
        "max": 990,
    }


def content_counts() -> dict:
    """Count sample content by scanning content.js (keeps one source of truth)."""
    try:
        text = (FRONTEND / "content.js").read_text(encoding="utf-8")
    except OSError:
        return {}
    return {
        "questions": len(re.findall(r"\bq\(\d", text)),
        "vocab": len(re.findall(r'^\s*\["[a-z]', text, flags=re.M)),
    }


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(FRONTEND), **kwargs)

    def log_message(self, fmt, *args):  # quieter console
        print("%s - %s" % (self.address_string(), fmt % args))

    def _json(self, payload, status=200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/api/health":
            return self._json({"status": "ok", "app": "toeic-sprint"})
        if self.path == "/api/info":
            return self._json({"app": "TOEIC Sprint", "counts": content_counts()})
        if self.path.startswith("/api/"):
            return self._json({"error": "not found"}, 404)
        return super().do_GET()

    def do_POST(self):
        if self.path != "/api/score":
            return self._json({"error": "not found"}, 404)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            data = json.loads(self.rfile.read(length) or b"{}")
            return self._json(score_payload(data))
        except (ValueError, TypeError):
            return self._json({"error": "invalid JSON body"}, 400)


def main():
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"TOEIC Sprint đang chạy tại http://127.0.0.1:{PORT}")
    print("Nhấn Ctrl+C để dừng.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nĐã dừng.")


if __name__ == "__main__":
    main()
