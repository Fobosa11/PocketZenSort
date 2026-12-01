#!/usr/bin/env python3
"""Pocket Zen Sort — Wi-Fi раздача APK с правильным Android MIME-типом."""
import os
import socket
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")
PORT = int(os.environ.get("PZS_PORT", "8099"))


class Server(ThreadingHTTPServer):
    allow_reuse_address = True


class Handler(SimpleHTTPRequestHandler):
    extensions_map = SimpleHTTPRequestHandler.extensions_map.copy()
    extensions_map.update({
        ".apk": "application/vnd.android.package-archive",
        ".html": "text/html; charset=utf-8",
        ".png": "image/png",
    })

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIST, **kwargs)

    def end_headers(self):
        if self.path.split("?")[0].lower().endswith(".apk"):
            self.send_header("Content-Disposition", 'attachment; filename="PocketZenSort.apk"')
            self.send_header("Cache-Control", "no-store, max-age=0")
        else:
            self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()


def lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


def main():
    os.makedirs(DIST, exist_ok=True)
    httpd = Server(("0.0.0.0", PORT), Handler)
    print("Pocket Zen Sort server")
    print("  local: http://127.0.0.1:%d/" % PORT)
    print("  LAN:   http://%s:%d/" % (lan_ip(), PORT))
    print("  APK:   http://%s:%d/PocketZenSort.apk" % (lan_ip(), PORT))
    sys.stdout.flush()
    httpd.serve_forever()


if __name__ == "__main__":
    main()
