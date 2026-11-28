"""End-to-end flow test in real Chrome with a scripted (fake) microphone.
Run:  python3 -m http.server 8090 -d app &   then   python3 tests/e2e.py
"""
import sys, os
from playwright.sync_api import sync_playwright

URL = os.environ.get('URL', 'http://localhost:8090/')
_MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
CHROME = os.environ.get('CHROME') or (_MAC_CHROME if os.path.exists(_MAC_CHROME) else '/usr/bin/google-chrome')
SHOTS = os.path.join(os.path.dirname(__file__), '..', 'test-shots')
os.makedirs(SHOTS, exist_ok=True)

FAKE = r"""
window.__spoken = [];
window.BASBOLO_TTS = 'browser'; // no neural voice service in tests: use the (fake) device voice
window.BASBOLO_AI = 'off';      // the scripted flows test the built-in rules; Claude answers vary
const synthFake = {
  speak(u) { window.__spoken.push(u.text); setTimeout(() => u.onend && u.onend(), 20); },
  cancel() {}, getVoices() { return [{ lang: 'hi-IN', name: 'Google हिन्दी' }]; }, onvoiceschanged: null,
};
Object.defineProperty(window, 'speechSynthesis', { value: synthFake });
window.SpeechSynthesisUtterance = function (t) { this.text = t; };
class FakeRec {
  start() { window.__activeRec = this; }
  abort() { if (window.__activeRec === this) { window.__activeRec = null; this.onerror && this.onerror({ error: 'aborted' }); this.onend && this.onend(); } }
}
window.webkitSpeechRecognition = FakeRec; window.SpeechRecognition = FakeRec;
window.__hear = (alts) => {
  const r = window.__activeRec; if (!r) return false;
  window.__activeRec = null;
  const res = alts.map(t => ({ transcript: t })); res.isFinal = true;
  r.onresult({ resultIndex: 0, results: [res] }); r.onend(); return true;
};
window.__err = (e) => { const r = window.__activeRec; if (!r) return false; window.__activeRec = null; r.onerror({ error: e }); r.onend(); return true; };
"""

fails = []
def check(cond, msg):
    print(('  ok   ' if cond else '  FAIL ') + msg)
    if not cond: fails.append(msg)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}, device_scale_factor=1)
    page = ctx.new_page()
    page.add_init_script(FAKE)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    # fonts may be blocked offline; /api/* is absent on a plain static server (the app then uses its rules)
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text) if not any(k in (m.location or {}).get('url', '') for k in ('fonts', '/api/')) else None)
    page.goto(URL)

    # what Bas Bolo last said (Roman, as on screen); the voice itself gets the Devanagari version
    def last(): return page.evaluate('window.__basbolo.S.lastSay || ""')
    def S(k): return page.evaluate(f'window.__basbolo.S.{k}')
    def listening(): page.wait_for_function('!!window.__activeRec', timeout=12000)
    def hear(*alts):
        listening()
        page.evaluate('a => window.__hear(a)', list(alts))
        page.wait_for_timeout(250)
    def err(e):
        listening(); page.evaluate('e => window.__err(e)', e); page.wait_for_timeout(200)
    def tap(sel, settle=300):
        page.click(sel, force=sel == '#showMe'); page.wait_for_timeout(settle)  # show-me pulses on purpose
    def visible(sel): return page.is_visible(sel)
    def shot(name): page.screenshot(path=f'{SHOTS}/{name}.png')

    print('Flow 1: the notebook conversation, then guided inside the shopping app')
    shot('00-idle')
    tap('#orb')
    check('seva' in last(), 'greeting: ' + last())
    hear('notebook mangwaani thi')
    check(S('stage') == 'budget' and 'Kitne rupaye tak' in last(), 'asks budget: ' + last())
    shot('01-budget')
    hear('50-60 rs ki')
    check(S('stage') == 'searching', 'looks around: ' + last())
    shot('02-searching')
    page.wait_for_function("window.__basbolo.S.stage === 'options'", timeout=12000)
    check('Lekhni' in last() and 'Sahyadri' in last() and page.locator('.opt').count() == 2, 'two options in budget: ' + last())
    shot('03-options')
    hear('quality sayad 100 page wale ki acchi hogi haina')
    check('bilkul sahi' in last() and visible('.compare'), 'quality advice: ' + last())
    shot('04-compare')
    hear('accha haan theek hai 50 wali book karna hai kaise karein')
    check(S('chosen.id') == 'lekhni100' and 'step by step' in last(), 'chooses and offers to guide: ' + last())
    page.wait_for_function("window.__basbolo.S.step === 'search'", timeout=12000)
    check(S('mode') == 'app' and visible('#float') and 'search ka dabba' in last(), 'app opened, Bas Bolo floats: ' + last())
    shot('05-app-open')
    hear('samajh nahi aa raha')
    page.wait_for_selector('#perm', state='visible', timeout=8000)
    check('ijazat' in last(), 'asks overlay permission: ' + last())
    shot('06-permission')
    tap('#permAllow', 700)
    check(visible('#showMe') and 'Mujhe dikhao' in last(), 'show-me button appears: ' + last())
    shot('07-showme')
    tap('#showMe')
    check(visible('#spot') and 'peele rang ka gola' in last(), 'yellow ring on the search box: ' + last())
    shot('08-spotlight')
    hear('achha ye home ke neeche wala na')
    check('Haan haan' in last(), '"is it this one?": ' + last())
    tap('#bzSearch')
    page.wait_for_function("window.__basbolo.S.step === 'result'", timeout=12000)
    check(page.inner_text('#bzQuery') == 'notebook' and 'Lekhni wali copy' in last(), 'search filled for them: ' + last())
    shot('09-results')
    tap('#res-lekhni100')
    check(S('step') == 'add' and visible('#bz-product.on'), 'product page: ' + last())
    shot('10-product')
    tap('#bzAdd')
    check(S('step') == 'gocart' and visible('#bzGoCart'), 'added to cart: ' + last())
    tap('#bzGoCart')
    check(S('step') == 'checkout' and '50 rupaye' in last(), 'cart: ' + last())
    shot('11-cart')
    tap('#bzCheckout')
    check(S('stage') == 'done' and 'PIN ya OTP kabhi nahi' in last() and 'Cash on Delivery' in last(), 'stops before payment: ' + last())
    shot('12-stop-at-payment')
    tap('#floatOrb', 500)
    check(S('mode') == 'assistant' and 'Aur kuch madad' in last() and visible('.done-card'), 'back home: ' + last())
    shot('13-done')

    print('Flow 2: safety, misheard words, pictures, wrong taps')
    hear('mera otp kya hai')
    check('PIN ya OTP kabhi nahi' in last(), 'secret: ' + last())
    hear('chutiya')
    check('Maaf kijiye' in last() and 'chutiya' not in last(), 'abuse: ' + last())
    hear('mujhe saree chahiye')
    check('copy, pen aur chai patti' in last(), 'honest about scope: ' + last())
    err('no-speech')
    check('sun raha' in last(), 'silence: ' + last())
    hear('hmm'); hear('um')
    check(page.locator('.cat').count() == 3, 'pictures after two misses: ' + last())
    tap('[data-cat="pen"]')
    check(S('stage') == 'budget', 'picked by picture')
    tap('.chips button:last-child')
    page.wait_for_function("window.__basbolo.S.stage === 'options'", timeout=12000)
    hear('doosri wali')
    check(S('stage') == 'confirm' and 'madad karoon' in last(), 'confirms the choice: ' + last())
    hear('haan')
    page.wait_for_function("window.__basbolo.S.step === 'search'", timeout=12000)
    check(visible('#showMe'), 'show-me stays on in the app')
    tap('.bz-banner')
    check("'Mujhe dikhao' wala peela button" in last(), 'wrong tap -> points to show-me: ' + last())
    page.wait_for_timeout(2100)
    hear('mujhe dikhao')
    check(visible('#spot'), 'voice "mujhe dikhao" highlights')
    tap('.bz-cats')
    check('Ye nahi' in last(), 'wrong tap with ring: ' + last())
    hear('aap hi kar do')
    check('aap khud dabaiye' in last(), 'does not tap for them: ' + last())
    hear('wapas')
    check('pehla hi kadam' in last(), 'back at first step: ' + last())
    hear('ruko')
    check('ruk gaya' in last(), 'pause: ' + last())

    print('Flow 3: hand tremor — a double tap counts once')
    page.evaluate("const e = document.querySelector('#bzSearch'); e.click(); e.click();")
    page.wait_for_function("window.__basbolo.S.step === 'result'", timeout=12000)
    page.wait_for_timeout(400)
    check(S('step') == 'result', 'double tap moved one step only')

    print('JS errors:', errors or 'none')
    check(not errors, 'no JS errors')
    missing = page.evaluate('window.__basbolo.missingWords()')
    check(not missing, 'every spoken word has a Devanagari form: ' + str(missing))
    spoken_latin = page.evaluate('window.__spoken.filter(t => /[A-Za-z]/.test(t))')
    check(not spoken_latin, 'voice only gets Devanagari: ' + str(spoken_latin[:3]))
    b.close()

print('\nFAILED:' if fails else '\nALL PASSED', len(fails) or '')
sys.exit(1 if fails else 0)
