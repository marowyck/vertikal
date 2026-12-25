import hashlib, hmac, json, os, re, time
from http.server import BaseHTTPRequestHandler, HTTPServer

SECRET = os.environ["VERTIKAL_WEBHOOK_SECRET"].encode()


def is_from_vertikal(raw_body: bytes, header: str) -> bool:
    match = re.fullmatch(r"t=(\d+),v1=([0-9a-f]{64})", header or "")
    if not match or abs(time.time() - int(match[1])) > 300:
        return False
    expected = hmac.new(SECRET, match[1].encode() + b"." + raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, match[2])


class Hook(BaseHTTPRequestHandler):
    def do_POST(self):
        raw_body = self.rfile.read(int(self.headers["Content-Length"]))
        authentic = is_from_vertikal(raw_body, self.headers["Vertikal-Signature"])
        self.send_response(204 if authentic else 401)
        self.end_headers()
        if authentic:
            message = json.loads(raw_body)
            print(message["event"], message["data"]["id"], flush=True)


HTTPServer(("", int(os.environ.get("PORT", 8080))), Hook).serve_forever()
