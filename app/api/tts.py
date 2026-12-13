"""Bas Bolo voice: a warm, natural Hindi voice (hi-IN Swara) with no API key.

Uses Microsoft Edge's free neural text-to-speech through the open-source `edge-tts` package.
The same file runs in two places:
  * Vercel: as the Python serverless function at /api/tts (class `handler`).
  * Docker: as a tiny HTTP server (`python tts.py`), proxied by nginx at /api/tts.

GET /api/tts?t=<text>&r=<rate %, -50..20>&v=<swara|madhur|neerja|sapna>  ->  audio/mpeg
If this service is unreachable, the web app falls back to the device's own Hindi voice.
"""
import asyncio
import hashlib
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

import edge_tts

VOICES = {'swara': 'hi-IN-SwaraNeural', 'madhur': 'hi-IN-MadhurNeural', 'neerja': 'en-IN-NeerjaNeural', 'sapna': 'kn-IN-SapnaNeural'}
CACHE_DIR = os.environ.get('TTS_CACHE', '/tmp/basbolo-tts')
MAX_CHARS = 400


async def _synth(text, voice, rate):
    out = bytearray()
    async for chunk in edge_tts.Communicate(text, voice, rate=rate).stream():
        if chunk['type'] == 'audio':
            out += chunk['data']
    return bytes(out)


def synth(text, voice='swara', rate=-10):
    voice = VOICES.get(voice, VOICES['swara'])
    try:
        rate = max(-50, min(20, int(rate)))
    except (TypeError, ValueError):
        rate = -10
    key = hashlib.sha1(f'{voice}|{rate}|{text}'.encode()).hexdigest()
    path = os.path.join(CACHE_DIR, key + '.mp3')
    try:
        with open(path, 'rb') as f:
            return f.read()
    except OSError:
        pass
    data = asyncio.run(_synth(text, voice, f'{rate:+d}%'))
    if not data:
        raise RuntimeError('no audio')
    try:
        os.makedirs(CACHE_DIR, exist_ok=True)
        with open(path, 'wb') as f:
            f.write(data)
    except OSError:
        pass
    return data


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        q = parse_qs(urlparse(self.path).query)
        text = (q.get('t') or [''])[0].strip()
        if not text or len(text) > MAX_CHARS:
            return self._send(400, b'bad text', 'text/plain')
        try:
            data = synth(text, (q.get('v') or ['swara'])[0], (q.get('r') or ['-10'])[0])
        except Exception as e:  # network / upstream problem: the app falls back to the device voice
            return self._send(502, str(e).encode()[:200], 'text/plain')
        self._send(200, data, 'audio/mpeg', cache=True)

    def _send(self, code, body, ctype, cache=False):
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        # same text -> same audio, so browsers and the CDN can keep it
        self.send_header('Cache-Control', 'public, max-age=604800, s-maxage=31536000, immutable' if cache else 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    port = int(os.environ.get('PORT', '8000'))
    print(f'Bas Bolo voice on :{port}', flush=True)
    ThreadingHTTPServer(('0.0.0.0', port), handler).serve_forever()
