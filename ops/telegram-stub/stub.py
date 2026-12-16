"""A stand-in for the Telegram Bot API, for the e2e and load-test stacks only (SPEC-011 §7).

Answers getMe with a fixed bot, getUpdates with no updates after the long-poll wait, and sendMessage
with success. It keeps nothing and never reaches Telegram. Never use it in a deployment.
"""
import json
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BOT = {"id": 1, "is_bot": True, "first_name": "Bookings (stub)", "username": "rb_stub_bot"}


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        length = int(self.headers.get("Content-Length") or 0)
        try:
            body = json.loads(self.rfile.read(length) or b"{}")
        except ValueError:
            body = {}
        method = self.path.rsplit("/", 1)[-1]
        if method == "getMe":
            result = BOT
        elif method == "getUpdates":
            time.sleep(min(int(body.get("timeout", 0) or 0), 25))
            result = []
        elif method == "sendMessage":
            result = {"message_id": 1, "date": int(time.time()), "chat": {"id": body.get("chat_id")}}
        else:
            self.answer(404, {"ok": False, "error_code": 404, "description": "Not Found"})
            return
        self.answer(200, {"ok": True, "result": result})

    def answer(self, status, payload):
        data = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *args):
        pass  # the token is part of every path; keep it out of the logs


if __name__ == "__main__":
    ThreadingHTTPServer(("0.0.0.0", 8081), Handler).serve_forever()
