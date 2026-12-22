"""Serve the local dashboard, optional private replays and synthetic solver on loopback."""

import argparse
import json
import os
import re
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from .simulation import CASES, METHODS, solve

ROOT = Path(__file__).resolve().parent / "public"
ASSETS = {
    "/": ("index.html", "text/html"),
    "/app.js": ("app.js", "text/javascript"),
    "/style.css": ("style.css", "text/css"),
    "/app.js.LEGAL.txt": ("app.js.LEGAL.txt", "text/plain"),
}


# Keep all industrial cases outside the distributable repository.
REPLAYS = Path(os.environ["SSR_REPLAYS"]).resolve() if os.getenv("SSR_REPLAYS") else None


def catalog():
    if REPLAYS is None:
        return {}
    path = REPLAYS / "index.json"
    if not path.is_file() or path.resolve().parent != REPLAYS:
        return {}
    entries = json.loads(path.read_bytes())
    if not isinstance(entries, dict):
        return {}
    return {
        case: methods
        for case, methods in entries.items()
        if re.fullmatch(r"RL[12]-[0-9]{2}", case)
        and isinstance(methods, dict)
        and methods
        and set(methods) <= {"fifo", "edd", "nearest", "ssr"}
        and all(type(n) is int and n > 0 for n in methods.values())
    }


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        path = urlsplit(self.path).path
        parts = path.split("/")
        compressed = False
        if self.headers.get("Host", "").split(":")[0].lower() not in (
            "localhost",
            self.server.server_address[0],
        ):
            return self.send_error(403)
        if self.headers.get("Sec-Fetch-Site") not in (None, "none", "same-origin") and path != "/":
            return self.send_error(403)
        if path == "/cases":
            kind = "application/json"
            body = json.dumps(catalog()).encode()
        elif len(parts) == 4 and parts[1] == "solve" and parts[3] in catalog().get(parts[2], {}):
            path = REPLAYS / f"{parts[2]}-{parts[3]}.json.gz"
            if not path.is_file() or path.resolve().parent != REPLAYS:
                return self.send_error(404)
            body = path.read_bytes()
            kind = "application/json"
            compressed = True
        elif path in ASSETS:
            name, kind = ASSETS[path]
            if not (ROOT / name).is_file():
                return self.send_error(404)
            body = (ROOT / name).read_bytes()
        elif len(parts) == 4 and parts[1] == "solve" and parts[2] in CASES and parts[3] in METHODS:
            body = json.dumps(solve(parts[2], parts[3]), allow_nan=False).encode()
            kind = "application/json"
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", kind + "; charset=utf-8")
        if compressed:
            self.send_header("Content-Encoding", "gzip")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'",
        )
        self.end_headers()
        self.wfile.write(body)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--open", action="store_true", help="Open the local simulator in your browser"
    )
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    if not (ROOT / "app.js").is_file():
        parser.error("Run npm ci and npm run build in dashboard first.")
    with ThreadingHTTPServer(("localhost", args.port), Handler) as server:
        print(f"SSR-DE: http://localhost:{args.port}", flush=True)
        if args.open:
            webbrowser.open(f"http://localhost:{args.port}")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
