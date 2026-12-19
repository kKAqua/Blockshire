"""A read-only loopback server for this signing kit. Python standard library only."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import subprocess

BASE = Path(__file__).resolve().parent
ADDRESS = "127.0.0.1"
PORT = 18765
ORIGIN = f"{ADDRESS}:{PORT}"
FILES = {"index.html", "deploy-core.mjs", "browser/page.mjs", "browser/wallet.mjs", "browser/connect.mjs",
         "abi.json", "plan.json", "ethers.min.js", "ethers-LICENSE.md"}


class StaticKit(BaseHTTPRequestHandler):
    def do_GET(self):
        name = "index.html" if self.path == "/" else self.path[1:]
        if self.headers.get("Host") != ORIGIN or name not in FILES:
            self.send_error(404)
            return
        mime = {"html": "text/html", "mjs": "text/javascript", "js": "text/javascript",
                "json": "application/json", "md": "text/plain"}[name.split(".")[-1]]
        body = (BASE / name).read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Content-Security-Policy",
                         "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; "
                         "connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    with ThreadingHTTPServer((ADDRESS, PORT), StaticKit) as server:
        url = "http://" + ORIGIN + "/"
        print("Open in Chrome", url, "· Ctrl+C to stop", flush=True)
        if sys.platform == "darwin":
            subprocess.run(["open", "-a", "Google Chrome", url], check=False)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

