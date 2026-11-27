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
    ctx = b.new_context(viewport={'width': 412, 'height': 860}, device_scale_factor=2)
    page = ctx.new_page()
    page.add_init_script(FAKE)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text) if 'fonts' not in (m.location or {}).get('url','') and 'TUNNEL' not in m.text else None)
    page.goto(URL)

    # what Bas Bolo last said (Roman, as on screen); the voice itself gets the Devanagari version
    def last(): return page.evaluate('window.__basbolo.S.lastSay || ""')
    def step(): return page.evaluate('window.__basbolo.S.step')
    def hear(*alts):
        page.wait_for_function('!!window.__activeRec', timeout=5000)
        page.evaluate('a => window.__hear(a)', list(alts))
        page.wait_for_timeout(250)
    def err(e):
        page.wait_for_function('!!window.__activeRec', timeout=5000)
        page.evaluate('e => window.__err(e)', e); page.wait_for_timeout(200)
    def shot(name): page.screenshot(path=f'{SHOTS}/{name}.png')
    def hl(): return page.evaluate('[...document.querySelectorAll(".hl")].map(e=>e.id||e.className)')

    shot('00-start')
    page.click('#startBtn'); page.wait_for_timeout(200)
    print('Flow 1: "Mujhe dedh kilo aalu chahiye" -> payment, by voice + taps')
    check('Namaste ji' in last(), 'greeting: ' + last())
    shot('01-home')
    hear('mujhe dedh kilo aalu chahiye', 'mujhe der kilo aalu chahiye')
    check(step() == 'confirm' and 'dedh kilo aalu' in last(), 'confirm: ' + last())
    shot('02-confirm')
    hear('haan')
    check(step() == 'more', 'asks more: ' + last())
    hear('bas itna hi')
    check(step() == 'prices' and 'Local Store' in last() and '33' in last(), 'prices: ' + last())
    shot('03-prices')
    hear('haan kholo')
    check(step() == 'search' and '#search' in str(['#'+x for x in hl()]), 'store open, search highlighted: ' + last())
    shot('04-store-search')
    # wrong tap
    page.click('#cartBtn'); page.wait_for_timeout(200)
    check('chamakta hua button' in last(), 'wrong tap handled: ' + last())
    page.wait_for_timeout(1100)
    page.click('#search'); page.wait_for_timeout(900)
    check(step() == 'add' and 'plus' in last(), 'search filled, plus: ' + last())
    shot('05-store-plus')
    page.click('#plus-potato'); page.wait_for_timeout(250)
    check(step() == 'cartBtn' and 'thaile mein daal diya' in last(), 'added: ' + last())
    shot('06-cart-button')
    page.click('#cartBtn'); page.wait_for_timeout(250)
    check(step() == 'checkout' and 'beta ko bhejo' in last(), 'checkout: ' + last())
    shot('07-cart')
    page.click('#checkoutBtn'); page.wait_for_timeout(250)
    check(step() == 'payment' and 'PIN ya OTP kabhi nahi' in last(), 'payment: ' + last())
    shot('08-payment')
    hear('cash on delivery')
    check(step() == 'done' and 'Saaman aane' in last() and 'wahi order dobara' in last(), 'done: ' + last())
    shot('09-done')

    print('Flow 2: errors — misheard, noise, silence, abuse, out of scope, pictures')
    hear('timatar chahiye')
    check(step() == 'guess' and 'tamatar' in last(), 'guess: ' + last())
    hear('nahi')
    check(step() in ('home', 'askItem', 'done'), 'back after no: ' + step())
    hear('hmm', 'um')
    check(step() == 'pictures', 'pictures after 2 fails: ' + step() + ' / ' + last())
    shot('10-pictures')
    page.click('[data-item="milk"]'); page.wait_for_timeout(250)
    check(step() == 'askQty', 'qty ask: ' + last())
    shot('11-qty')
    err('no-speech')
    check('Main sun raha hoon' in last(), 'silence: ' + last())
    hear('chutiya')
    check('Maaf kijiye' in last() and 'chutiya' not in last(), 'abuse: ' + last())
    hear('train ka ticket')
    check('sirf ghar ka saaman' in last(), 'out of scope: ' + last())
    hear('mera otp batao')
    check('PIN ya OTP kabhi nahi' in last(), 'secret: ' + last())
    hear('bakwas hai')
    check('aaram se batata' in last(), 'frustration: ' + last())
    hear('samajh nahi aaya')
    check(page.evaluate('window.__spoken.length') > 0 and 'doodh kitna' in last(), 'repeat: ' + last())
    hear('ek litre')
    check(step() == 'confirm', 'confirm milk: ' + last())
    hear('nahi do litre')
    check(step() == 'confirm' and '2 litre' in last(), 'qty correction: ' + last())
    hear('ruko')
    check('ruk gaya' in last().lower(), 'pause: ' + last())

    print('Flow 3: "wahi order dobara" + learning mode + store by voice')
    page.click('#mic'); page.wait_for_timeout(100)
    hear('wahi order dobara')
    check(step() == 'prices' and 'Pichli baar' in last(), 'reorder: ' + last())
    hear('haan')
    check('Yaad hai' in last() and hl() == [], 'learning mode hides highlight: ' + last())
    shot('12-learning')
    page.click('#search'); page.wait_for_timeout(900)
    check('Shabaash' in last(), 'praise for remembering: ' + last())
    hear('nahi yaad')
    check(len(hl()) == 1, 'reveals highlight on "nahi": ' + str(hl()))
    hear('haan daal do')
    check(step() == 'cartBtn', 'add by voice: ' + last())
    hear('thaila kholo')
    check(step() == 'checkout', 'cart by voice')
    hear('beta ko bhejo')
    check('WhatsApp' in last() or 'WhatsApp wala button' in last(), 'family: ' + last())
    hear('aage chalo')
    check(step() == 'payment', 'checkout by voice')
    hear('online')
    check(step() == 'done' and 'UPI' in last() and 'shabaash' in last(), 'online + learn summary: ' + last())
    shot('13-done-learn')

    print('Flow 4: multiple items, pause-merge, video call')
    hear('ek kilo tamatar aur do litre doodh')
    check(step() == 'confirm' and 'tamatar' in last(), 'first of two: ' + last())
    hear('haan'); check('doodh' in last(), 'second item: ' + last())
    hear('haan'); hear('bas')
    check('Sab milaakar' in last(), 'basket compare: ' + last())
    hear('wapas')
    check(step() == 'more', 'back: ' + step())
    page.click('#showMe'); page.wait_for_timeout(200)
    hear('blinkit kholo')
    check(step() == 'search' and 'Blinkit' in last(), 'store by name: ' + last())
    # pause-merge
    page.evaluate("window.__basbolo.go('home')"); page.wait_for_timeout(150)
    hear('sabzi chahiye')
    check(step() == 'askItem', 'grocery intent: ' + last())
    hear('dedh kilo')
    check('Kaunsi cheez' in last(), 'asks item after lone qty: ' + last())
    hear('pyaaz')
    check(step() == 'confirm' and 'dedh kilo pyaaz' in last(), 'merged: ' + last())
    hear('pote se video call karni hai')
    check(step() == 'vcContact' and 'Raju' in last(), 'video call: ' + last())
    shot('14-vc-list')
    page.click('#contact-raju'); page.wait_for_timeout(200)
    page.click('#vcCam'); page.wait_for_timeout(200)
    check(step() == 'vcCall', 'calling')
    shot('15-vc-call')
    page.click('#vcEnd'); page.wait_for_timeout(200)
    check(step() == 'home' and 'video call kar li' in last(), 'call ended: ' + last())

    print('Flow 5: hand tremor — double tap counts once')
    page.evaluate("window.__basbolo.go('home')"); page.wait_for_timeout(100)
    hear('do kilo aalu aur ek kilo tamatar'); hear('haan'); hear('haan'); hear('bas'); hear('zepto kholo')
    page.click('#search'); page.wait_for_timeout(1200)
    page.click('#plus-potato'); page.click('#plus-potato', force=True); page.wait_for_timeout(300)
    check(page.evaluate('window.__basbolo.S.cart.length') == 1, 'double tap added once')
    print('JS errors:', errors or 'none')
    check(not errors, 'no JS errors')
    missing = page.evaluate('window.__basbolo.missingWords()')
    check(not missing, 'every spoken word has a Devanagari form: ' + str(missing))
    spoken_latin = page.evaluate('window.__spoken.filter(t => /[A-Za-z]/.test(t))')
    check(not spoken_latin, 'voice only gets Devanagari: ' + str(spoken_latin[:3]))
    b.close()

print('\nFAILED:' if fails else '\nALL PASSED', len(fails) or '')
sys.exit(1 if fails else 0)
