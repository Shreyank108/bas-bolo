"""Bas Bolo brain: Claude understands open-ended Hinglish and finds real options on the web.

The same file runs in two places:
  * Vercel: as the Python serverless function at /api/brain (class `handler`).
  * Docker: inside the "api" container (see api_server.py), proxied by nginx at /api/brain.

POST /api/brain  {"op": "turn" | "search" | "recipe" | "videos", ...}  ->  JSON
  turn: what they mean; search: real products on the web; recipe: a recipe, step by step;
  videos: real YouTube videos (web search on youtube.com, every id checked with YouTube's oEmbed)
Needs ANTHROPIC_API_KEY. Without it this returns 503 and the web app falls back to its built-in rules
and sample catalogue, so the app always works.

Safety does not depend on the model: the app itself never asks for a PIN/OTP and never pays.
"""
import json
import os
import re
import time
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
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
(at most 3 short sentences, about 40 words), no lists, no English jargon. Like a caring grandchild. \
Bas Bolo is a woman: when she speaks about herself, always use feminine Hindi forms \
("main dekh rahi hoon", "main bataungi", "kar sakti hoon"), never masculine ones ("raha", "bataunga", "sakta").

What Bas Bolo does: understands what they need, finds a few good options within their budget, gives honest advice \
about which is better and why, then guides them to tap the buttons themselves in a shopping app. It also teaches \
recipes step by step, plays bhajans and old songs on YouTube, makes calls, shows the way on Google Maps, and answers \
simple everyday questions (a festival date, what a word means, a home tip) in a sentence or two.
What Bas Bolo never does: ask for or accept a PIN, OTP, password, card or bank details; pay or place an order for them; \
give medical, legal or money advice. Medicines, tickets, bills and banking are out of scope: say so kindly \
("Maaf kijiye, ...") and say what you can help with instead.

Every spoken line comes twice: `say` in Roman Hinglish (shown on screen) and `say_hi`, the same words in Devanagari \
(read aloud by a Hindi voice). Keep brand names recognisable in Devanagari (Classmate -> क्लासमेट)."""

TURN_SCHEMA = {
    'type': 'object',
    'properties': {
        'intent': {'type': 'string', 'enum': ['want', 'budget', 'choose', 'ask', 'how', 'yes', 'no', 'quit', 'recipe', 'music', 'question', 'outOfScope', 'unknown']},
        'topic': {'type': 'string', 'description': 'recipe: the dish in short Hinglish ("paneer ki sabzi"); music: what to play ("Hanuman ji ke bhajan", "Kishore Kumar ke gaane"), or "" if they did not say whose; else ""'},
        'topic_hi': {'type': 'string', 'description': '`topic` in Devanagari; "" if none'},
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
    'required': ['intent', 'topic', 'topic_hi', 'product', 'product_hi', 'search_query', 'emoji', 'budget_min', 'budget_max', 'option_id', 'recommend_id', 'say', 'say_hi'],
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
- recipe: they want to cook something or ask how a dish is made (topic = the dish)
- music: they want to hear a bhajan, aarti, kirtan or song (topic = whose / which, "" if not said)
- question: a simple everyday question you can answer yourself; answer it in `say` (at most 2 short sentences, \
no guessing about live facts like today's prices or weather: say you cannot check that)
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


LANG_NAME = {'english': 'simple Indian English', 'kannada': 'simple everyday Kannada, in Kannada script'}


def lang_note(req):
    """The person chose English or Kannada in the app: every line they hear or read must be in it."""
    lang = LANG_NAME.get(str(req.get('lang') or ''))
    if not lang:
        return ''
    return (f'\n\nLANGUAGE: this person chose {lang}. Write every field meant to be shown or spoken '
            f'(say, show, spec, strength, weakness, name_say, ingredients, ingredients_say, steps) in {lang}, not Hinglish, '
            'and put the very same text in each *_hi field (no Devanagari). Keep the same polite, warm tone. '
            'Keep topic, product, search_query and video_query as the schema describes.')


def same_text(req, out):
    """English / Kannada: the voice reads `say` itself; never hand it a Devanagari copy."""
    if not LANG_NAME.get(str(req.get('lang') or '')) or not isinstance(out, dict):
        return out
    pairs = [('say', 'say_hi'), ('ingredients_say', 'ingredients_say_hi'), ('dish', 'dish_hi'), ('product', 'product_hi'), ('topic', 'topic_hi')]
    for a, b in pairs:
        if a in out and b in out and out.get(a):
            out[b] = out[a]
    for st in out.get('steps') or []:
        if isinstance(st, dict) and st.get('say'):
            st['say_hi'] = st['say']
    return out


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
        messages=[{'role': 'user', 'content': TURN_GUIDE + '\n\nContext:\n' + json.dumps(context, ensure_ascii=False) + lang_note(req)}],
    )
    if resp.stop_reason == 'refusal':
        sorry = {'english': 'Sorry, I cannot help with this.', 'kannada': 'ಕ್ಷಮಿಸಿ, ಇದರಲ್ಲಿ ನಾನು ಸಹಾಯ ಮಾಡಲಾರೆ.'}.get(str(req.get('lang') or ''))
        if sorry:
            return {'intent': 'outOfScope', 'say': sorry, 'say_hi': sorry}
        return {'intent': 'outOfScope', 'say': 'Maaf kijiye, is baat mein main madad nahi kar sakti.', 'say_hi': 'माफ़ कीजिए, इस बात में मैं मदद नहीं कर सकती।'}
    text = next(b.text for b in resp.content if b.type == 'text')
    return same_text(req, json.loads(text))


def search(req):
    product = str(req.get('product') or '')[:80]
    query = str(req.get('query') or product)[:80]
    lo, hi = int(req.get('budget_min') or 0), int(req.get('budget_max') or 0)
    budget = (f'between ₹{lo} and ₹{hi}' if lo and hi else f'up to ₹{hi}' if hi else f'around ₹{lo}' if lo else 'any budget (pick good value)')
    prompt = (f'An elderly person in India wants to buy: {product} (search words: "{query}"), budget {budget}.\n'
              'Search the web for 2 or 3 real products they can buy online in India today (Amazon.in, Flipkart, JioMart, '
              'BigBasket and similar), within the budget if possible, from different brands so the choice is meaningful. '
              'Prefer well-rated, widely available items. Use typical current prices in rupees. '
              'Then call report_options once. Write spec, strength, weakness and name_say in simple Hinglish.' + lang_note(req))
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


RECIPE_SCHEMA = {
    'type': 'object',
    'properties': {
        'found': {'type': 'boolean', 'description': 'false if this is not a dish you can teach (then the rest can be empty)'},
        'dish': {'type': 'string', 'description': 'dish name, short Hinglish, e.g. "Paneer ki sabzi"'},
        'dish_hi': {'type': 'string', 'description': '`dish` in Devanagari'},
        'minutes': {'type': 'integer', 'description': 'total cooking time in minutes'},
        'serves': {'type': 'integer', 'description': 'how many people it serves'},
        'ingredients': {
            'type': 'array', 'description': '6 to 10 items, home kitchen words',
            'items': {
                'type': 'object',
                'properties': {'name': {'type': 'string', 'description': 'Hinglish, e.g. "Paneer"'},
                               'qty': {'type': 'string', 'description': 'e.g. "250 gram", "2 chammach", "swaad anusaar"'}},
                'required': ['name', 'qty'], 'additionalProperties': False,
            },
        },
        'ingredients_say': {'type': 'string', 'description': 'the ingredients as one short spoken sentence in Roman Hinglish'},
        'ingredients_say_hi': {'type': 'string', 'description': '`ingredients_say` in Devanagari'},
        'steps': {
            'type': 'array', 'description': '5 to 8 steps, in order, each one thing to do',
            'items': {
                'type': 'object',
                'properties': {
                    'show': {'type': 'string', 'description': 'the step for the screen, under 60 characters, Roman Hinglish'},
                    'say': {'type': 'string', 'description': 'the step spoken, 1-2 short sentences (under 30 words), Roman Hinglish, with the time or sign to watch for ("jab tak halka sunehra na ho jaaye")'},
                    'say_hi': {'type': 'string', 'description': '`say` in Devanagari'},
                },
                'required': ['show', 'say', 'say_hi'], 'additionalProperties': False,
            },
        },
        'video_query': {'type': 'string', 'description': 'a YouTube search for a good Hindi video of this recipe, e.g. "paneer ki sabzi recipe hindi"'},
    },
    'required': ['found', 'dish', 'dish_hi', 'minutes', 'serves', 'ingredients', 'ingredients_say', 'ingredients_say_hi', 'steps', 'video_query'],
    'additionalProperties': False,
}


def recipe(req):
    heard = [str(a)[:200] for a in (req.get('heard') or [])][:4]
    dish = str(req.get('dish') or '')[:80]
    prompt = ('Teach this home recipe the way a patient grandchild would teach it in the kitchen: simple Indian home style, '
              'ingredients found in an Indian kitchen, steps in order, each step one action with the time or the sign to look for. '
              f'They said: {json.dumps(heard, ensure_ascii=False)}. Dish (if already known): "{dish}". Return the JSON.' + lang_note(req))
    resp = _call(model=MODEL, max_tokens=6000, system=PERSONA,
                 output_config={'effort': 'low', 'format': {'type': 'json_schema', 'schema': RECIPE_SCHEMA}},
                 messages=[{'role': 'user', 'content': prompt}])
    if resp.stop_reason == 'refusal':
        return {'found': False}
    out = json.loads(next(b.text for b in resp.content if b.type == 'text'))
    out['steps'] = out.get('steps', [])[:10]
    return same_text(req, out)


VIDEO_TOOL = {
    'name': 'report_videos',
    'description': 'Report the YouTube videos you found. Call this exactly once, at the end.',
    'strict': True,
    'input_schema': {
        'type': 'object',
        'properties': {
            'videos': {
                'type': 'array',
                'items': {
                    'type': 'object',
                    'properties': {
                        'url': {'type': 'string', 'description': 'the youtube.com/watch?v=... link exactly as it appeared in the search results'},
                        'title': {'type': 'string'},
                        'channel': {'type': 'string', 'description': 'channel name, "" if not shown'},
                    },
                    'required': ['url', 'title', 'channel'],
                    'additionalProperties': False,
                },
            },
        },
        'required': ['videos'],
        'additionalProperties': False,
    },
}
_YT_ID = re.compile(r'(?:v=|youtu\.be/|/shorts/|/embed/|/live/)([A-Za-z0-9_-]{11})')
_video_cache = {}
try:  # certifi comes with httpx (an anthropic dependency); some Python builds have no system certificates
    import certifi
    import ssl
    _TLS = ssl.create_default_context(cafile=certifi.where())
except ImportError:
    _TLS = None


def _oembed(vid):
    """YouTube's public oEmbed: confirms the video exists and gives its real title and channel."""
    url = 'https://www.youtube.com/oembed?format=json&url=' + urllib.parse.quote(f'https://www.youtube.com/watch?v={vid}', safe='')
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=4, context=_TLS) as r:
            d = json.loads(r.read())
        return {'id': vid, 'title': str(d.get('title') or '')[:120], 'channel': str(d.get('author_name') or '')[:60],
                'thumb': f'https://i.ytimg.com/vi/{vid}/hqdefault.jpg'}
    except (OSError, ValueError):
        return None


def videos(req):
    query = re.sub(r'\s+', ' ', str(req.get('query') or '')).strip()[:100]
    kind = str(req.get('kind') or 'video')[:20]
    if not query:
        raise ValueError('no query')
    key = (kind, query.lower())
    hit = _video_cache.get(key)
    if hit and time.time() - hit[0] < 6 * 3600:
        return hit[1]
    want = {'recipe': 'clear Hindi recipe videos from popular cooking channels, 5 to 20 minutes long',
            'bhajan': 'popular, devotional bhajan videos (full songs, good audio), well viewed',
            'song': 'the official or most viewed videos of these songs'}.get(kind, 'popular, relevant videos')
    prompt = (f'Find 4 YouTube videos for an elderly person in India: "{query}". Prefer {want}. '
              'Use only watch links that appear in the search results; never make one up. No shorts, no playlists. '
              'Then call report_videos once.')
    messages = [{'role': 'user', 'content': prompt}]
    # The basic search (no dynamic filtering) is ~3 s faster here with the same results: someone is waiting.
    tools = [{'type': 'web_search_20250305', 'name': 'web_search', 'max_uses': 2, 'allowed_domains': ['youtube.com']}, VIDEO_TOOL]
    found = None
    for _ in range(3):
        resp = _call(model=MODEL, max_tokens=6000, system=PERSONA, output_config={'effort': 'low'}, tools=tools, messages=messages)
        for b in resp.content:
            if b.type == 'tool_use' and b.name == 'report_videos':
                found = b.input if isinstance(b.input, dict) else json.loads(b.input)
        if found is not None or resp.stop_reason != 'pause_turn':
            break
        messages = messages[:1] + [{'role': 'assistant', 'content': resp.content}]
    if found is None:
        raise ValueError('no report')
    ids = []
    for v in found.get('videos', []):
        m = _YT_ID.search(str(v.get('url') or ''))
        if m and m.group(1) not in ids:
            ids.append(m.group(1))
    with ThreadPoolExecutor(max_workers=6) as ex:
        checked = [v for v in ex.map(_oembed, ids[:6]) if v]
    if not checked:
        raise ValueError('no videos')
    out = {'videos': checked[:4]}
    _video_cache[key] = (time.time(), out)
    return out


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
            elif op == 'recipe':
                data = recipe(req)
            elif op == 'videos':
                data = videos(req)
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
