"""Docker only: one small server for both Bas Bolo services, proxied by nginx.
  /api/tts    natural Hindi voice   (app/api/tts.py)
  /api/brain  Claude understanding  (app/api/brain.py; needs ANTHROPIC_API_KEY, else answers 503)
On Vercel each file runs as its own function instead.
"""
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

import brain
import tts


class Router(BaseHTTPRequestHandler):
    def _go(self, verb):
        self.__class__ = brain.handler if urlparse(self.path).path == '/api/brain' else tts.handler
        fn = getattr(self, verb, None)
        if fn is None:
            return self.send_error(405)
        fn()

    def do_GET(self):
        self._go('do_GET')

    def do_POST(self):
        self._go('do_POST')

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    port = int(os.environ.get('PORT', '8000'))
    print(f'Bas Bolo api on :{port} (Claude: {"on" if os.environ.get("ANTHROPIC_API_KEY") else "off, using built-in rules"})', flush=True)
    ThreadingHTTPServer(('0.0.0.0', port), Router).serve_forever()
