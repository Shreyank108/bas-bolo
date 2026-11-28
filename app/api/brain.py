"""Bas Bolo brain: Claude understands open-ended Hinglish and finds real options on the web.

The same file runs in two places:
  * Vercel: as the Python serverless function at /api/brain (class `handler`).
  * Docker: inside the "api" container (see api_server.py), proxied by nginx at /api/brain.

POST /api/brain  {"op": "turn" | "search", ...}  ->  JSON
Needs ANTHROPIC_API_KEY. Without it this returns 503 and the web app falls back to its built-in rules
and sample catalogue, so the app always works.

Safety does not depend on the model: the app itself never asks for a PIN/OTP and never pays.
"""
import json
import os
import time
from http.server import BaseHTTPRequestHandler

import anthropic

MODEL = 'claude-opus-5-5'
_client = None


def client():
    global _client
    if _client is None:
        _client = anthropic.Anthropic(timeout=45.0, max_retries=1)
    return _client


PERSONA = """You are the brain of "Bas Bolo", a voice helper for Indian parents and grandparents who are new to \
smartphones. They speak Hindi or Hinglish; speech recognition may give Devanagari, Roman, or slightly wrong words.

How Bas Bolo talks: warm, patient, respectful ("aap", "ji"), simple everyday Hinglish, short sentences \
(at most 3 short sentences, about 40 words), no lists, no English jargon. Like a caring grandchild.

What Bas Bolo does: understands what they need, finds a few good options within their budget, gives honest advice \
about which is better and why, then guides them to tap the buttons themselves in a shopping app.
What Bas Bolo never does: ask for or accept a PIN, OTP, password, card or bank details; pay or place an order for them; \
give medical, legal or money advice. Medicines, tickets, bills, banking and anything not a product to buy are out of scope: \
say so kindly ("Maaf kijiye, ...") and say you can help find things to buy.

Every spoken line comes twice: `say` in Roman Hinglish (shown on screen) and `say_hi`, the same words in Devanagari \
(read aloud by a Hindi voice). Keep brand names recognisable in Devanagari (Classmate -> क्लासमेट)."""

TURN_SCHEMA = {
    'type': 'object',
    'properties': {
        'intent': {'type': 'string', 'enum': ['want', 'budget', 'choose', 'ask', 'how', 'yes', 'no', 'quit', 'outOfScope', 'unknown']},
        'product': {'type': 'string', 'description': 'what they want, short Hinglish name, e.g. "copy", "chappal", "pressure cooker"; "" if none'},
        'product_hi': {'type': 'string', 'description': 'product in Devanagari, e.g. "कॉपी"; "" if none'},
        'search_query': {'type': 'string', 'description': 'short English shop search, e.g. "notebook", "rubber chappal men"; "" if none'},
        'emoji': {'type': 'string', 'description': 'one emoji for the product; "" if none'},
        'budget_min': {'type': 'integer', 'description': 'rupees, 0 if not said'},
        'budget_max': {'type': 'integer', 'description': 'rupees, 0 if not said'},
        'option_id': {'type': 'string', 'description': 'id of the option they chose, "" if none'},
        'recommend_id': {'type': 'string', 'description': 'for intent "ask" about options: id of the option you honestly recommend, "" if none'},
        'say': {'type': 'string', 'description': 'what Bas Bolo says now (Roman Hinglish). Required for ask, outOfScope, unknown; else ""'},
        'say_hi': {'type': 'string', 'description': '`say` in Devanagari'},
    },
    'required': ['intent', 'product', 'product_hi', 'search_query', 'emoji', 'budget_min', 'budget_max', 'option_id', 'recommend_id', 'say', 'say_hi'],
    'additionalProperties': False,
}

TURN_GUIDE = """Read what the person just said (several speech-recognition guesses, best first) in the context given, \
and return the JSON.
intent:
- want: they name something to buy (fill product, product_hi, search_query, emoji; budget too if they said one)
- budget: they give a price range or limit
- choose: they pick one of the shown options (option_id); if they also ask how to order, still "choose"
- ask: a question or doubt about the options or the product ("kaunsi achhi hai?", "ye kitne din chalegi?"). \
Answer honestly in `say` using the option details; set recommend_id when one is better
- how: they ask how to order but have not picked an option
- yes / no / quit: plain agreement, refusal, or wanting to stop
- outOfScope: anything Bas Bolo does not do (explain kindly in `say`)
- unknown: you cannot tell; ask one short clarifying question in `say`"""

SEARCH_TOOL = {
    'name': 'report_options',
    'description': 'Report the options you found. Call this exactly once, at the end.',
    'strict': True,
    'input_schema': {
        'type': 'object',
        'properties': {
            'options': {
                'type': 'array',
                'items': {
                    'type': 'object',
                    'properties': {
                        'brand': {'type': 'string'},
                        'title': {'type': 'string', 'description': 'product title as a shop shows it, under 45 characters'},
                        'spec': {'type': 'string', 'description': 'key facts in short Hinglish, e.g. "100 page · mota kaagaz"'},
                        'price': {'type': 'integer', 'description': 'typical current price in rupees'},
                        'rating': {'type': 'number', 'description': 'shop star rating out of 5, 0 if not found'},
                        'strength': {'type': 'string', 'description': 'its main plus, short Hinglish'},
                        'weakness': {'type': 'string', 'description': 'its main minus, short Hinglish'},
                        'name_say': {'type': 'string', 'description': 'how to say it out loud in Roman Hinglish, e.g. "Classmate ki 100 page wali"'},
                        'name_hi': {'type': 'string', 'description': '`name_say` in Devanagari'},
                    },
                    'required': ['brand', 'title', 'spec', 'price', 'rating', 'strength', 'weakness', 'name_say', 'name_hi'],
                    'additionalProperties': False,
                },
            },
            'best_index': {'type': 'integer', 'description': 'index of the option with the best quality for the money'},
            'found_web': {'type': 'boolean', 'description': 'true if prices came from web results'},
        },
        'required': ['options', 'best_index', 'found_web'],
        'additionalProperties': False,
    },
}


def _call(**kw):
    """One request with the default refusal fallback, falling back to a plain request if the beta is unavailable."""
    try:
        return client().beta.messages.create(betas=['server-side-fallback-2026-07-01'], fallbacks='default', **kw)
    except anthropic.BadRequestError:
        return client().messages.create(**kw)


def turn(req):
    context = {
        'stage': req.get('stage'),
        'heard': [str(a)[:300] for a in (req.get('heard') or [])][:5],
        'product': req.get('product') or '',
        'budget': req.get('budget') or None,
        'options': req.get('options') or [],
        'last_said_by_bas_bolo': str(req.get('last_said') or '')[:400],
    }
    resp = _call(
        model=MODEL,
        max_tokens=4000,
        system=PERSONA,
        output_config={'effort': 'low', 'format': {'type': 'json_schema', 'schema': TURN_SCHEMA}},
        messages=[{'role': 'user', 'content': TURN_GUIDE + '\n\nContext:\n' + json.dumps(context, ensure_ascii=False)}],
    )
    if resp.stop_reason == 'refusal':
        return {'intent': 'outOfScope', 'say': 'Maaf kijiye, is baat mein main madad nahi kar sakta.', 'say_hi': 'माफ़ कीजिए, इस बात में मैं मदद नहीं कर सकता।'}
    text = next(b.text for b in resp.content if b.type == 'text')
    return json.loads(text)


def search(req):
    product = str(req.get('product') or '')[:80]
    query = str(req.get('query') or product)[:80]
    lo, hi = int(req.get('budget_min') or 0), int(req.get('budget_max') or 0)
    budget = (f'between ₹{lo} and ₹{hi}' if lo and hi else f'up to ₹{hi}' if hi else f'around ₹{lo}' if lo else 'any budget (pick good value)')
    prompt = (f'An elderly person in India wants to buy: {product} (search words: "{query}"), budget {budget}.\n'
              'Search the web for 2 or 3 real products they can buy online in India today (Amazon.in, Flipkart, JioMart, '
              'BigBasket and similar), within the budget if possible, from different brands so the choice is meaningful. '
              'Prefer well-rated, widely available items. Use typical current prices in rupees. '
              'Then call report_options once. Write spec, strength, weakness and name_say in simple Hinglish.')
    messages = [{'role': 'user', 'content': prompt}]
    tools = [{'type': 'web_search_20260209', 'name': 'web_search', 'max_uses': 3,
              'user_location': {'type': 'approximate', 'country': 'IN'}}, SEARCH_TOOL]
    for _ in range(3):
        resp = _call(model=MODEL, max_tokens=8000, system=PERSONA, output_config={'effort': 'low'},
                     tools=tools, messages=messages)
        for b in resp.content:
            if b.type == 'tool_use' and b.name == 'report_options':
                out = b.input if isinstance(b.input, dict) else json.loads(b.input)
                out['options'] = [o for o in out.get('options', []) if o.get('price', 0) > 0][:3]
                if not out['options']:
                    raise ValueError('no options')
                out['best_index'] = max(0, min(int(out.get('best_index', 0)), len(out['options']) - 1))
                return out
        if resp.stop_reason == 'pause_turn':
            messages = messages[:1] + [{'role': 'assistant', 'content': resp.content}]
            continue
        break
    raise ValueError('no report')


# a small guard so the open endpoint cannot be used to burn the key
_hits = {}


def _allowed(ip):
    now = time.time()
    recent = [t for t in _hits.get(ip, []) if now - t < 60]
    recent.append(now)
    _hits[ip] = recent
    return len(recent) <= 30


class handler(BaseHTTPRequestHandler):
    def do_POST(self):
        ip = (self.headers.get('x-forwarded-for') or self.client_address[0]).split(',')[0].strip()
        if not _allowed(ip):
            return self._send(429, {'error': 'slow down'})
        if not os.environ.get('ANTHROPIC_API_KEY'):
            return self._send(503, {'error': 'no_key'})
        try:
            n = int(self.headers.get('Content-Length') or 0)
            if n <= 0 or n > 20000:
                return self._send(400, {'error': 'bad size'})
            req = json.loads(self.rfile.read(n))
            op = req.get('op')
            if op == 'turn':
                data = turn(req)
            elif op == 'search':
                data = search(req)
            else:
                return self._send(400, {'error': 'bad op'})
        except anthropic.RateLimitError:
            return self._send(429, {'error': 'rate_limited'})
        except anthropic.APIConnectionError:
            return self._send(502, {'error': 'connection'})
        except anthropic.APIStatusError as e:
            return self._send(502, {'error': f'api {e.status_code}'})
        except (ValueError, KeyError, StopIteration, TypeError) as e:
            return self._send(502, {'error': f'bad answer: {type(e).__name__}'})
        self._send(200, data)

    def do_GET(self):
        self._send(200 if os.environ.get('ANTHROPIC_API_KEY') else 503, {'ready': bool(os.environ.get('ANTHROPIC_API_KEY'))})

    def _send(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass
