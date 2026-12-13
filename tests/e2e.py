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
// the one-time welcome is tested on its own (last flow); the other flows start after it
if (!window.__onb) try { if (!localStorage.getItem('bb.profile')) localStorage.setItem('bb.profile', JSON.stringify({ done: true, lang: 'hinglish' })); } catch (e) {}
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
    check(visible('#showMe') and 'Screen dikhao' in last(), 'show-me button appears: ' + last())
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
    check('sun rahi' in last(), 'silence: ' + last())
    hear('hmm'); hear('um')
    check(page.locator('.cat').count() == 4, 'pictures after two misses: ' + last())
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
    check("'Screen dikhao' wala peela button" in last(), 'wrong tap -> points to show-me: ' + last())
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
    check('ruk gayi' in last(), 'pause: ' + last())

    print('Flow 3: hand tremor — a double tap counts once')
    page.evaluate("const e = document.querySelector('#bzSearch'); e.click(); e.click();")
    page.wait_for_function("window.__basbolo.S.step === 'result'", timeout=12000)
    page.wait_for_timeout(400)
    check(S('step') == 'result', 'double tap moved one step only')

    print('Flow 4: sabzi — "mummy ko tamatar chahiye", three shops, cheapest opens')
    page.evaluate("window.__basbolo.S.stage = 'ask'; document.body.dataset.mode = 'assistant'; window.__basbolo.S.mode = 'assistant'; document.querySelector('#float').hidden = true")
    page.click('#orb'); page.wait_for_timeout(200)
    if not page.evaluate('!!window.__activeRec'): page.wait_for_timeout(1100); page.click('#orb'); page.wait_for_timeout(200)  # first tap stopped a listen; wait out the double-tap guard
    hear('mummy ko tamatar chahiye')
    check(S('stage') == 'qty' and 'Kitna chahiye' in last(), 'asks how much: ' + last())
    hear('dedh kilo')
    page.wait_for_function("window.__basbolo.S.stage === 'options'", timeout=12000)
    check(page.locator('.shoprow').count() == 3 and 'Jhatpat par sabse sasta' in last() and '30 rupaye' in last(), 'price table, cheapest first: ' + last())
    shot('20-sabzi-prices')
    hear('kaunsi dukaan achhi hai')
    check('Meri salah' in last() or 'salah' in last(), 'advice on shops: ' + last())
    hear('haan kholo')
    page.wait_for_function("window.__basbolo.S.step === 'search'", timeout=12000)
    check(page.inner_text('#bzLogo').startswith('jhatpat'), 'opens the cheapest shop: ' + page.inner_text('#bzLogo'))
    page.click('#bzSearch')
    page.wait_for_function("window.__basbolo.S.step === 'result'", timeout=12000)
    check(page.inner_text('#bzQuery') == 'tamatar' and visible('#res-shop-jhatpat'), 'search typed, the right box: ' + last())
    shot('21-sabzi-shop')
    page.click('#res-shop-jhatpat'); page.wait_for_timeout(300)
    page.click('#bzAdd'); page.wait_for_timeout(300); page.click('#bzGoCart'); page.wait_for_timeout(300)
    check('30 rupaye' in last(), 'cart total: ' + last())

    print('JS errors:', errors or 'none')
    check(not errors, 'no JS errors')
    missing = page.evaluate('window.__basbolo.missingWords()')
    check(not missing, 'every spoken word has a Devanagari form: ' + str(missing))
    spoken_latin = page.evaluate('window.__spoken.filter(t => /[A-Za-z]/.test(t))')
    check(not spoken_latin, 'voice only gets Devanagari: ' + str(spoken_latin[:3]))

    print('Flow 5: home = sabzi, video call, emergency + history (no Claude needed)')
    page.goto(URL); page.wait_for_timeout(600)
    check(page.locator('.tile').count() == 4 and page.locator('.tile.sos').count() == 1, 'three tiles + one more on home')
    shot('30-home-flows')
    tap('[data-flow="1"]')
    page.wait_for_function("window.__basbolo.S.step === 'cContact'", timeout=15000)
    check(visible('#chat') and 'Raju ka naam' in last(), 'video call: Baat-Cheet opens: ' + last())
    shot('31-call-contacts')
    tap('#ct-meena')
    page.wait_for_selector('#perm', state='visible', timeout=8000)
    tap('#permAllow', 700)
    tap('#showMe')
    check(visible('#spot'), 'ring on Raju')
    tap('#ct-raju')
    check(S('step') == 'cCam' and 'camera wala' in last(), 'chat open, camera next: ' + last())
    page.wait_for_timeout(2100)  # wrong taps closer than 2 s are ignored on purpose
    tap('#chPhone')
    check("Screen dikhao" in last(), 'phone button is the wrong one: ' + last())
    page.wait_for_timeout(2100)
    tap('#chCam')
    check(S('step') == 'cCall', 'calling')
    page.wait_for_timeout(2900)
    check('baat ho rahi' in page.inner_text('#chCallState'), 'call connects: ' + page.inner_text('#chCallState'))
    shot('32-call-live')
    tap('#chEnd')
    check(S('stage') == 'done' and 'video call kar li' in last(), 'call ended: ' + last())
    tap('#floatOrb', 500)
    check(S('mode') == 'assistant' and 'Video call ho gayi' in page.inner_text('.done-card'), 'back home after the call')
    missing = page.evaluate('window.__basbolo.missingWords()')
    check(not missing, 'call lines have Devanagari: ' + str(missing))
    page.goto(URL); page.wait_for_timeout(500)
    tap('[data-flow="0"]')
    page.wait_for_function("window.__basbolo.S.stage === 'options'", timeout=15000)
    check('Jhatpat par sabse sasta' in last() and '20 rupaye' in last(), 'sabzi card: ' + last())
    page.goto(URL); page.wait_for_timeout(500)
    check(page.locator('.tile.hist').count() == 1 and 'Raju ko video call' in page.inner_text('.tile.hist'), 'history tile shows the last thing: ' + page.inner_text('.tile.hist'))
    shot('33-home-history')
    page.goto(URL); page.wait_for_timeout(500)
    tap('[data-flow="2"]')
    check(S('stage') == 'sosConfirm' and '112' in last(), 'emergency tile, no helper saved: offers 112: ' + last())
    shot('34-emergency')
    page.goto(URL); page.wait_for_timeout(500)
    page.click('#orb'); listening()
    hear('bhajan sunao')
    check(S('stage') == 'musicWho' and 'bhagwaan' in last() and page.locator('.deity').count() == 8, 'bhajan asks which god: ' + last())
    page.goto(URL); page.wait_for_timeout(500)
    page.click('#orb'); listening()
    hear('notebook mangwaani thi')
    check(S('stage') == 'budget' and 'copy' in last(), 'copy by voice: ' + last())
    print('Flow 6: two things at once, adding one, and changing your mind inside the app')
    page.goto(URL); page.wait_for_timeout(500)
    page.click('#orb'); listening()
    hear('copy aur doodh chahiye')
    check(S('stage') == 'budget' and 'pehle copy' in last() and 'phir doodh' in last(), 'both heard, one after the other: ' + last())
    hear('50 tak')
    page.wait_for_function("window.__basbolo.S.stage === 'options'", timeout=12000)
    hear('Lekhni wali book karni hai kaise karein')
    page.wait_for_function("window.__basbolo.S.step === 'search'", timeout=12000)
    hear('pyaaz bhi chahiye')
    check('copy ke baad pyaaz bhi' in last() and S('queue.length') == 2 and S('step') == 'search', 'added to the list, order kept: ' + last())
    hear('nahi copy nahi chahiye doodh bas kar do')
    check(S('mode') == 'assistant' and S('stage') == 'qty' and 'copy rehne dete hain' in last() and 'doodh' in last().lower(), 'changed mind inside the app: ' + last())
    check(S('queue.length') == 0, '"bas" means only doodh')
    hear('ek litre')
    page.wait_for_function("window.__basbolo.S.stage === 'options'", timeout=12000)
    check('sabse sasta' in last() and '62' in last(), 'doodh prices: ' + last())
    shot('40-changed-mind')
    missing = page.evaluate('window.__basbolo.missingWords()')
    check(not missing, 'change-of-mind lines have Devanagari: ' + str(missing))
    print('  ...and the list carries on by itself after the first thing is done')
    page.goto(URL); page.wait_for_timeout(500)
    page.click('#orb'); listening()
    hear('ek kilo tamatar aur ek pen chahiye')
    page.wait_for_function("window.__basbolo.S.stage === 'options'", timeout=12000)
    check('pehle tamatar' in last() or 'Jhatpat' in last(), 'tamatar first: ' + last())
    hear('haan kholo')
    page.wait_for_function("window.__basbolo.S.step === 'search'", timeout=12000)
    tap('#bzSearch'); page.wait_for_function("window.__basbolo.S.step === 'result'", timeout=12000)
    tap('#res-shop-jhatpat'); tap('#bzAdd'); tap('#bzGoCart'); tap('#bzCheckout')
    page.wait_for_function("window.__basbolo.S.stage === 'budget'", timeout=15000)
    check(S('cat.id') == 'pen' and S('mode') == 'assistant', 'pen starts by itself: ' + last())
    missing = page.evaluate('window.__basbolo.missingWords()')
    check(not missing, 'new lines have Devanagari: ' + str(missing))
    print('Flow 7: one-time welcome (3 steps), all by voice')
    page2 = ctx.new_page()
    page2.add_init_script('window.__onb = true; try { localStorage.removeItem("bb.profile") } catch (e) {}')
    page2.add_init_script(FAKE)
    page2.on('pageerror', lambda e: errors.append(str(e)))
    page2.goto(URL); page2.wait_for_timeout(500)
    def say2(): return page2.evaluate('document.querySelector(".onb-say")?.textContent || ""')
    def hear2(*alts):
        page2.wait_for_function('!!window.__activeRec', timeout=12000)
        page2.evaluate('a => window.__hear(a)', list(alts)); page2.wait_for_timeout(250)
    check(page2.is_visible('#onb') and 'Kadam 1 / 3' in page2.inner_text('#onb'), 'welcome shows on first open')
    page2.evaluate('window.localStorage.removeItem("bb.profile")')
    page2.click('.onb-body', position={'x': 10, 'y': 300})
    hear2('Hinglish')
    check('Aapne Hinglish kaha' in say2(), 'language read back: ' + say2())
    check(page2.get_attribute('[data-lang="hinglish"]', 'aria-checked') == 'true', 'Hinglish card selected')
    hear2('haan')
    page2.wait_for_function('document.querySelector("#onb")?.textContent.includes("Kadam 2 / 3")', timeout=8000)
    hear2('मेरा नाम कमला है', 'mera naam Kamla hai')
    check('कमला' in say2() or 'Kamla' in say2(), 'name read back: ' + say2())
    hear2('haan')
    hear2('saath saal')
    check('60 – 70' in say2(), 'age read back: ' + say2())
    hear2('haan')
    page2.wait_for_function('document.querySelector("#onb")?.textContent.includes("Kadam 3 / 3")', timeout=8000)
    hear2('beti')
    hear2('Priya')
    hear2('haan')
    hear2('nau aath sat chhe paanch', '98765')
    hear2('double four teen do ek', '44321')
    check('9 8 7 6 5 4 4 3 2 1' in say2(), 'number read back digit by digit: ' + say2())
    hear2('haan')
    page2.screenshot(path=f'{SHOTS}/70-welcome-step3.png')
    page2.click('[data-next]'); page2.wait_for_timeout(600)
    prof = page2.evaluate('JSON.parse(localStorage.getItem("bb.profile"))')
    check(prof and prof['helper']['number'] == '9876544321' and prof['helper']['relation'] == 'Beti' and prof['age'] == '60 – 70', 'profile saved: ' + str(prof))
    check(not page2.is_visible('#onb'), 'welcome closes')
    page2.wait_for_function('(window.__basbolo.S.lastSay || "").includes("Namaste")', timeout=8000)
    check('कमला जी!' in page2.evaluate('window.__basbolo.S.lastSay'), 'greets by name: ' + page2.evaluate('window.__basbolo.S.lastSay'))
    missing = page2.evaluate('window.__basbolo.missingWords()')
    missing = [w for w in missing if w not in ('kamla', 'priya')]  # names are the person's own words
    check(not missing, 'welcome lines have Devanagari: ' + str(missing))
    print('Flow 8: real Blinkit + Zepto (Android app), simulated screens: compare, suggest, guide')
    SHOP = r"""
    window.__onb = true; window.BASBOLO_NATIVE = true;
    try { localStorage.setItem('bb.profile', JSON.stringify({ done: true, lang: 'hinglish', name: 'Kamla', helper: { relation: 'Beti', name: 'Priya', number: '9876544321' } })); } catch (e) {}
    window.__shop = { opened: [], rings: [], wa: [] };
    window.BasBoloShop = {
      status: () => JSON.stringify({ guide: true, apps: { blinkit: true, zepto: true, instamart: false }, whatsapp: true }),
      open: (app, q) => { __shop.opened.push(app + ':' + q); return true; },
      ring: (k) => { __shop.rings.push(k); }, refresh() {}, back() {}, onboarded() {}, openGuideSettings() {},
      whatsapp: (n, t) => { __shop.wa.push([n, t]); return true; },
    };
    window.__screen = (s) => window.dispatchEvent(new CustomEvent('bb-shop', { detail: s }));
    """
    page3 = ctx.new_page()
    page3.add_init_script(SHOP); page3.add_init_script(FAKE)
    page3.on('pageerror', lambda e: errors.append(str(e)))
    page3.goto(URL); page3.wait_for_timeout(500)
    def last3(): return page3.evaluate('window.__basbolo.S.lastSay || ""')
    def hear3(*alts):
        page3.wait_for_function('!!window.__activeRec', timeout=12000)
        page3.evaluate('a => window.__hear(a)', list(alts)); page3.wait_for_timeout(250)
    def screen3(s): page3.evaluate('s => window.__screen(s)', s); page3.wait_for_timeout(300)
    def rings(): return page3.evaluate('window.__shop.rings')
    page3.click('#orb'); hear3('ek kilo tamatar chahiye')
    page3.wait_for_function('window.__shop.opened.length > 0', timeout=12000)
    check(page3.evaluate('window.__shop.opened') == ['blinkit:tomato'], 'Blinkit opened first, on its search: ' + str(page3.evaluate('window.__shop.opened')))
    prod = lambda k, name, size, price, **kw: {'key': k, 'name': name, 'size': size, 'price': price, 'mrp': 0, 'ad': kw.get('ad', False), 'left': '', 'qty': kw.get('qty', 0), 'inCart': kw.get('inCart', False), 'options': ''}
    base = [prod('p0', 'Tomato Hybrid', '500 g', 9, ad=True), prod('p1', 'Tomato Ketchup', '950 g', 99),
            prod('p2', 'Desi Tomato (Tamatar)', '500 g', 21), prod('p3', 'Tomato - Hybrid', '1 kg', 45)]
    screen3({'app': 'blinkit', 'screen': 'results', 'products': base, 'cart': None, 'buttons': []})
    page3.wait_for_function('window.__shop.opened.length > 1', timeout=8000)
    check(page3.evaluate('window.__shop.opened')[1] == 'zepto:tomato', 'then Zepto: ' + str(page3.evaluate('window.__shop.opened')))
    zep = [prod('p0', 'Bloom Tomato Local', '450 g - 500 g', 38), prod('p1', 'Tomato Local', '500 g', 27), prod('p2', 'Tomato Hybrid', '500 g', 41)]
    screen3({'app': 'zepto', 'screen': 'results', 'products': zep, 'cart': None, 'buttons': []})
    page3.wait_for_function("window.__basbolo.R.phase === 'recommend'", timeout=8000)
    page3.wait_for_function('!!window.__activeRec', timeout=12000)
    check('Blinkit par' in last3() and '42' in last3() and 'Zepto par 54' in last3() and 'Mere hisaab se aapko Blinkit' in last3() and 'Ketchup' not in last3(), 'compared, suggests Blinkit: ' + last3())
    check(page3.inner_text('#panel').count('₹') >= 2, 'comparison table on screen')
    hear3('haan madad karo')
    page3.wait_for_function('window.__shop.opened.length > 2', timeout=8000)
    check(page3.evaluate('window.__shop.opened')[2] == 'blinkit:tomato', 'opens the suggested shop: ' + str(page3.evaluate('window.__shop.opened')))
    screen3({'app': 'blinkit', 'screen': 'results', 'products': base, 'cart': None, 'buttons': []})
    page3.wait_for_function("window.__basbolo.R.phase === 'add'", timeout=8000)
    check(rings()[-1:] == ['p2.add'], 'ring straight on ADD of the cheapest one: ' + str(rings()))
    check('2 packet' in last3(), 'says it needs 2 packs: ' + last3())
    base[2] = prod('p2', 'Desi Tomato (Tamatar)', '500 g', 21, qty=1, inCart=True)
    screen3({'app': 'blinkit', 'screen': 'results', 'products': base, 'cart': {'label': 'View cart', 'total': 21, 'items': 1}, 'buttons': []})
    check('ek baar aur' in last3(), 'one more tap on plus: ' + last3())
    base[2] = prod('p2', 'Desi Tomato (Tamatar)', '500 g', 21, qty=2, inCart=True)
    screen3({'app': 'blinkit', 'screen': 'results', 'products': base, 'cart': {'label': 'View cart', 'total': 42, 'items': 2}, 'buttons': []})
    check(rings()[-1:] == ['cart'] and 'View cart' in last3(), 'then View cart: ' + last3())
    screen3({'app': 'blinkit', 'screen': 'cart', 'products': [], 'cart': None, 'buttons': [{'key': 'proceed', 'label': 'Choose address at next step'}]})
    page3.wait_for_timeout(300)
    check(rings()[-1:] == ['proceed'] and 'pata' in last3(), 'cart: ring on the green button, address next: ' + last3())
    screen3({'app': 'blinkit', 'screen': 'address', 'products': [], 'cart': None, 'buttons': [{'key': 'addr0', 'label': 'Home Flat 4, Sector 9'}, {'key': 'addr1', 'label': 'Work Tower B'}]})
    page3.wait_for_timeout(300)
    check(rings()[-1:] == ['addr0'] and "'Home'" in last3(), 'address: ring on the saved address: ' + last3())
    screen3({'app': 'blinkit', 'screen': 'cart', 'products': [], 'cart': None, 'buttons': [{'key': 'proceed', 'label': 'Proceed to Pay'}]})
    page3.wait_for_timeout(300)
    check(rings()[-1:] == ['proceed'] and 'payment ka page' in last3(), 'then Proceed to Pay, we stop on the payment page: ' + last3())
    screen3({'app': 'blinkit', 'screen': 'payment', 'products': [], 'cart': None, 'buttons': []})
    page3.wait_for_function("window.__basbolo.R.phase === 'done'", timeout=8000)
    page3.wait_for_function('!!window.__activeRec', timeout=15000)
    check('PIN' in last3() and '42' in last3() and 'Priya' in last3(), 'stops before payment, offers WhatsApp: ' + last3())
    check(rings()[-1:] == [''], 'ring off at the end')
    hear3('haan bhej do')
    wa = page3.evaluate('window.__shop.wa')
    check(wa and wa[0][0] == '9876544321' and 'tamatar' in wa[0][1] and '₹42' in wa[0][1], 'WhatsApp list ready (Send is theirs): ' + str(wa))
    print('  ...and a PIN screen is never read')
    page3.evaluate("window.__basbolo.R.on = true; window.__basbolo.R.said = {}; window.__basbolo.R.phase = 'cart'")
    screen3({'app': 'blinkit', 'screen': 'secure', 'products': [], 'cart': None, 'buttons': []})
    check('PIN' in last3() and rings()[-1:] == [''], 'secure screen: ring off + warning: ' + last3())
    missing = page3.evaluate('window.__basbolo.missingWords()')
    missing = [w for w in missing if w not in ('kamla', 'priya')]  # names are the person's own words
    check(not missing, 'Blinkit lines have Devanagari: ' + str(missing))
    print('Flow 9: real calls (Android app): WhatsApp video call from contacts, phone call to the helper')
    CALLS = r"""
    window.__onb = true; window.BASBOLO_NATIVE = true;
    try { localStorage.setItem('bb.profile', JSON.stringify({ done: true, lang: 'hinglish', name: 'Kamla', helper: { relation: 'Beti', name: 'Priya', number: '9876544321' } })); } catch (e) {}
    window.__call = { wa: [], dial: [], rings: [], asked: 0 };
    window.BasBoloShop = {
      status: () => JSON.stringify({ guide: true, apps: { blinkit: true, zepto: false, instamart: false }, whatsapp: true }),
      open: () => true, refresh() {}, back() {}, onboarded() {}, openGuideSettings() {},
      ring: (k) => { __call.rings.push(k); },
      whatsapp: (n, t) => { __call.wa.push([n, t]); return true; },
      dial: (n) => { __call.dial.push(n); return true; },
      contactsAllowed: () => __call.asked > 0,
      askContacts: () => { __call.asked++; setTimeout(() => window.dispatchEvent(new CustomEvent('bb-contacts', { detail: true })), 50); },
      contacts: () => JSON.stringify([{ name: 'Rahul Sharma', number: '+91 98111 22233' }, { name: 'Rahul Verma', number: '9811144455' }, { name: 'Raju Doodhwala', number: '9000000001' }]),
    };
    """
    page4 = ctx.new_page()
    page4.add_init_script(CALLS); page4.add_init_script(FAKE)
    page4.on('pageerror', lambda e: errors.append(str(e) + ' ' + str(e.stack)[:400]))
    page4.goto(URL); page4.wait_for_timeout(500)
    def last4(): return page4.evaluate('window.__basbolo.S.lastSay || ""')
    def stage4(): return page4.evaluate('window.__basbolo.S.stage')
    def hear4(*alts):
        page4.wait_for_function('!!window.__activeRec', timeout=12000)
        page4.evaluate('a => window.__hear(a)', list(alts)); page4.wait_for_timeout(250)
    page4.click('#orb'); hear4('राहुल को वीडियो कॉल करो')
    page4.wait_for_function("window.__basbolo.S.stage === 'callPick'", timeout=8000)
    check(page4.evaluate('window.__call.asked') == 1, 'asks for contacts once')
    check('Rahul Sharma' in last4() and 'Rahul Verma' in last4(), 'two Rahuls: asks which one: ' + last4())
    second = page4.evaluate('window.__basbolo.C.matches[1]')
    hear4('doosre wale')
    check(stage4() == 'callConfirm' and second['number'][-4:] in last4().replace(' ', '') and 'video call' in last4(), 'confirms the second one with the last digits: ' + last4())
    hear4('haan')
    page4.wait_for_function('window.__call.wa.length > 0', timeout=10000)
    check(page4.evaluate('window.__call.wa')[0][0] == second['number'], 'opens WhatsApp chat of that number')
    page4.evaluate("""window.dispatchEvent(new CustomEvent('bb-shop', { detail: { app: 'whatsapp', screen: 'chat', products: [], cart: null, buttons: [{ key: 'video', label: 'Video call' }, { key: 'voice', label: 'Voice call' }] } }))""")
    page4.wait_for_timeout(300)
    check(page4.evaluate('window.__call.rings')[-1:] == ['video'], 'ring on the video call button: ' + str(page4.evaluate('window.__call.rings')))
    page4.evaluate("""window.dispatchEvent(new CustomEvent('bb-shoptap', { detail: { key: 'video', onTarget: true } }))""")
    page4.wait_for_timeout(300)
    check(stage4() == 'done' and page4.evaluate('window.__call.rings')[-1:] == [''], 'they pressed it: ring off, quiet')
    print('  ...newer WhatsApp: one call button that opens a menu (Voice call / Video call)')
    page4.wait_for_timeout(1100); page4.click('#orb'); hear4('priya ko video call karo')
    page4.wait_for_function("window.__basbolo.S.stage === 'callConfirm'", timeout=8000)
    n_wa = page4.evaluate('window.__call.wa.length')
    hear4('haan')
    page4.wait_for_function(f'window.__call.wa.length > {n_wa}', timeout=10000)
    page4.evaluate("""window.dispatchEvent(new CustomEvent('bb-shop', { detail: { app: 'whatsapp', screen: 'other', products: [], cart: null, buttons: [{ key: 'callmenu', label: 'Call' }] } }))""")
    page4.wait_for_timeout(300)
    check(page4.evaluate('window.__call.rings')[-1:] == ['callmenu'] and 'chhota menu' in last4(), 'ring on the call button, a menu will open: ' + last4())
    page4.evaluate("""window.dispatchEvent(new CustomEvent('bb-shoptap', { detail: { key: 'callmenu', onTarget: true } }))""")
    page4.wait_for_timeout(200)
    check(stage4() == 'calling', 'opening the menu is not the call yet')
    page4.evaluate("""window.dispatchEvent(new CustomEvent('bb-shop', { detail: { app: 'whatsapp', screen: 'other', products: [], cart: null, buttons: [{ key: 'voice', label: 'Voice call' }, { key: 'video', label: 'Video call' }, { key: 'b0', label: 'Send call link' }] } }))""")
    page4.wait_for_timeout(300)
    check(page4.evaluate('window.__call.rings')[-1:] == ['video'] and "'Video call'" in last4(), 'menu: ring on Video call: ' + last4())
    page4.evaluate("""window.dispatchEvent(new CustomEvent('bb-shoptap', { detail: { key: 'video', onTarget: true } }))""")
    page4.wait_for_timeout(300)
    check(stage4() == 'done' and page4.evaluate('window.__call.rings')[-1:] == [''], 'video call started: ring off')
    print('  ...phone call to the helper, by relation')
    page4.wait_for_timeout(1100); page4.click('#orb'); hear4('beti ko phone lagao')
    page4.wait_for_function("window.__basbolo.S.stage === 'callConfirm'", timeout=8000)
    check('Priya' in last4() and '4321' in last4().replace(' ', ''), 'helper from the welcome: ' + last4())
    hear4('haan')
    page4.wait_for_function('window.__call.dial.length > 0', timeout=10000)
    check(page4.evaluate('window.__call.dial') == ['9876544321'], 'dialer opened with the number (call button is theirs)')
    page4.evaluate("""window.dispatchEvent(new CustomEvent('bb-shop', { detail: { app: 'dialer', screen: 'other', products: [], cart: null, buttons: [{ key: 'dial', label: 'Call' }] } }))""")
    page4.wait_for_timeout(300)
    check(page4.evaluate('window.__call.rings')[-1:] == ['dial'], 'ring on the green call button')
    missing = [w for w in page4.evaluate('window.__basbolo.missingWords()') if w not in ('kamla', 'priya', 'rahul', 'sharma', 'verma')]
    check(not missing, 'call lines have Devanagari: ' + str(missing))
    print('  ...emergency: message to the helper, they press Send, then a call')
    page4.wait_for_timeout(1100); page4.click('#orb'); hear4('meri tabiyat kharab hai')
    page4.wait_for_function("window.__basbolo.S.stage === 'sosConfirm'", timeout=8000)
    check('Priya' in last4() and 'emergency message' in last4(), 'asks before writing to the helper: ' + last4())
    n_wa = page4.evaluate('window.__call.wa.length')
    hear4('haan')
    page4.wait_for_function(f'window.__call.wa.length > {n_wa}', timeout=10000)
    wa = page4.evaluate('window.__call.wa')[-1]
    check(wa[0] == '9876544321' and 'Madad chahiye' in wa[1] and 'Kamla' in wa[1], 'WhatsApp opens with the message written: ' + str(wa))
    page4.evaluate("window.dispatchEvent(new CustomEvent('bb-shop', { detail: { app: 'whatsapp', screen: 'chat', products: [], cart: null, buttons: [{ key: 'send', label: 'Send' }] } }))")
    page4.wait_for_timeout(300)
    check(page4.evaluate('window.__call.rings')[-1:] == ['send'], 'ring on Send (they press it, we never send)')
    page4.evaluate("window.dispatchEvent(new CustomEvent('bb-shoptap', { detail: { key: 'send', onTarget: true } }))")
    page4.wait_for_function("window.__basbolo.S.stage === 'sosAfter'", timeout=8000)
    check('phone bhi' in last4(), 'after Send: offers a call too: ' + last4())
    n_dial = page4.evaluate('window.__call.dial.length')
    hear4('haan')
    page4.wait_for_function(f'window.__call.dial.length > {n_dial}', timeout=10000)
    check(page4.evaluate('window.__call.dial')[-1] == '9876544321', 'then calls the helper')
    print('Flow 10: directions (Android app): Google Maps route, ring on Start')
    page4.evaluate("void (window.BasBoloShop.maps = (p, m) => { (window.__call.maps = window.__call.maps || []).push([p, m]); return true; })")
    page4.wait_for_timeout(1100)  # the app ignores a second tap on the same button within 1 s
    page4.click('#orb'); hear4('मुझे इंडिया गेट जाना है')
    page4.wait_for_function("window.__basbolo.S.stage === 'mapConfirm'", timeout=8000)
    check('इंडिया गेट ka raasta' in last4(), 'confirms the place: ' + last4())
    hear4('haan')
    page4.wait_for_function('(window.__call.maps || []).length > 0', timeout=10000)
    check(page4.evaluate('window.__call.maps') == [['इंडिया गेट', 'drive']], 'Google Maps opened with the route: ' + str(page4.evaluate('window.__call.maps')))
    page4.evaluate("""window.dispatchEvent(new CustomEvent('bb-shop', { detail: { app: 'maps', screen: 'other', products: [], cart: null, buttons: [{ key: 'start', label: 'Start' }] } }))""")
    page4.wait_for_timeout(300)
    check(page4.evaluate('window.__call.rings')[-1:] == ['start'] and 'Start' in last4(), 'ring on Start: ' + last4())
    page4.evaluate("""window.dispatchEvent(new CustomEvent('bb-shoptap', { detail: { key: 'start', onTarget: true } }))""")
    page4.wait_for_timeout(300)
    check(page4.evaluate('window.__basbolo.S.stage') == 'done' and page4.evaluate('window.__call.rings')[-1:] == [''], 'they pressed Start: ring off')
    print('  ...no place said: asks where')
    page4.wait_for_timeout(1100); page4.click('#orb'); hear4('kahin jaana hai')
    page4.wait_for_function("window.__basbolo.S.stage === 'mapWhere'", timeout=8000)
    hear4('AIIMS hospital')
    page4.wait_for_function("window.__basbolo.S.stage === 'mapConfirm'", timeout=8000)
    check('AIIMS hospital ka raasta' in last4(), 'then confirms it: ' + last4())
    missing = [w for w in page4.evaluate('window.__basbolo.missingWords()') if w not in ('kamla', 'priya', 'rahul', 'sharma', 'verma', 'aiims')]
    check(not missing, 'maps lines have Devanagari: ' + str(missing))
    print('Flow 11: no internet -> "haan, kar do" -> Bas Bolo switches it on; recipe step by step; bhajan videos (Claude mocked)')
    NET = r"""
    window.__onb = true; window.BASBOLO_NATIVE = true; window.BASBOLO_AI = 'on';
    try { localStorage.setItem('bb.profile', JSON.stringify({ done: true, lang: 'hinglish', name: 'Kamla' })); localStorage.removeItem('bb.yt'); } catch (e) {}
    window.__net = { online: false, on: [], yt: [] };
    window.BasBoloShop = {
      status: () => JSON.stringify({ guide: true, apps: { blinkit: true, zepto: false, instamart: false }, whatsapp: true }),
      open: () => true, refresh() {}, back() {}, onboarded() {}, openGuideSettings() {}, ring() {},
      net: () => JSON.stringify({ online: __net.online, validated: __net.online, wifi: __net.online, data: false }),
      netOn: () => { __net.on.push('wifi'); setTimeout(() => { __net.online = true; }, 1500); return 'wifi'; },
      youtube: (u) => { __net.yt.push(u); return true; },
    };
    """
    import json as _json
    RECIPE = {'found': True, 'dish': 'paneer ki sabzi', 'dish_hi': 'पनीर की सब्ज़ी', 'minutes': 30, 'serves': 3,
              'ingredients': [{'name': 'Paneer', 'qty': '250 gram'}, {'name': 'Pyaaz', 'qty': '2'}, {'name': 'Tamatar', 'qty': '2'}],
              'ingredients_say': 'Chahiye: paneer, pyaaz aur tamatar.', 'ingredients_say_hi': 'चाहिए: पनीर, प्याज़ और टमाटर।',
              'steps': [{'show': 'Pyaaz kaatiye', 'say': 'Pehle pyaaz kaat lijiye.', 'say_hi': 'पहले प्याज़ काट लीजिए।'},
                        {'show': 'Masala bhuniye', 'say': 'Ab masala bhuniye.', 'say_hi': 'अब मसाला भूनिए।'},
                        {'show': 'Paneer daaliye', 'say': 'Ab paneer daaliye.', 'say_hi': 'अब पनीर डालिए।'}],
              'video_query': 'paneer ki sabzi recipe'}
    VIDS = {'videos': [{'id': 'aaaaaaaaaa1', 'title': 'Video ek', 'channel': 'Ghar ka khana'}, {'id': 'aaaaaaaaaa2', 'title': 'Video do', 'channel': 'Rasoi'}]}
    def brain(route):
        req = route.request
        if req.method != 'POST': return route.fulfill(status=200, content_type='application/json', body='{"ok":true}')
        op = (req.post_data_json or {}).get('op')
        out = RECIPE if op == 'recipe' else VIDS if op == 'videos' else {'intent': 'unknown', 'say': '', 'say_hi': ''}
        route.fulfill(status=200, content_type='application/json', body=_json.dumps(out))
    page5 = ctx.new_page()
    page5.add_init_script(FAKE); page5.add_init_script(NET)
    page5.route('**/api/brain', brain)
    page5.on('pageerror', lambda e: errors.append(str(e) + ' ' + str(e.stack)[:400]))
    page5.goto(URL); page5.wait_for_timeout(700)
    def last5(): return page5.evaluate('window.__basbolo.S.lastSay || ""')
    def stage5(): return page5.evaluate('window.__basbolo.S.stage')
    def hear5(*alts):
        page5.wait_for_function('!!window.__activeRec', timeout=12000)
        page5.evaluate('a => window.__hear(a)', list(alts)); page5.wait_for_timeout(300)
    page5.click('#orb'); hear5('ek kilo tamatar chahiye')
    page5.wait_for_function("window.__basbolo.S.stage === 'netOff'", timeout=8000)
    check('internet dheema ya band' in last5() and 'chalu kar doon' in last5(), 'offline: says so, offers to switch it on: ' + last5())
    page5.screenshot(path=os.path.join(SHOTS, '43-net-off.png'))
    hear5('haan tu kar de')
    page5.wait_for_function('window.__net.on.length > 0', timeout=6000)
    check('Wi-Fi chalu' in last5(), 'switches Wi-Fi on: ' + last5())
    page5.wait_for_function("!['netOff', 'netWait', 'ask'].includes(window.__basbolo.S.stage)", timeout=12000)
    check('tamatar' in last5().lower() or stage5() == 'real', 'internet back: carries on with the tamatar: ' + stage5() + ' / ' + last5())
    print('  ...recipe, step by step')
    page5.goto(URL); page5.wait_for_timeout(700)
    page5.evaluate('window.__net.online = true')
    page5.click('#orb'); hear5('paneer ki sabzi kaise banate hain')
    page5.wait_for_function("window.__basbolo.S.stage === 'recipe'", timeout=12000)
    check(page5.locator('.rsteps li').count() == 3 and 'saaman' in last5().lower(), 'recipe card + ingredients first: ' + last5())
    hear5('aage')
    check('Step 1' in last5() and page5.locator('.rsteps li.now').count() == 1, 'step 1: ' + last5())
    hear5('aage')
    check('Step 2' in last5(), 'step 2: ' + last5())
    hear5('phir se')
    check('Step 2' in last5() and 'phir se' in last5(), 'again: ' + last5())
    page5.screenshot(path=os.path.join(SHOTS, '41-recipe.png'))
    page5.click('[data-rc="video"]'); page5.wait_for_timeout(800)
    check(page5.locator('.vid').count() == 2, 'video list shows')
    page5.wait_for_timeout(1100); hear5('pehla wala chalao')
    page5.wait_for_function('window.__net.yt.length > 0', timeout=8000)
    check(page5.evaluate('window.__net.yt')[0] == 'https://www.youtube.com/watch?v=aaaaaaaaaa1', 'opens the first video in YouTube: ' + str(page5.evaluate('window.__net.yt')))
    check(stage5() == 'recipe', 'recipe stays open after the video')
    print('  ...bhajan: asks which god, then videos')
    page5.goto(URL); page5.wait_for_timeout(700)
    page5.evaluate('window.__net.online = true')
    page5.click('#orb'); hear5('bhajan sunao')
    page5.wait_for_function("window.__basbolo.S.stage === 'musicWho'", timeout=8000)
    hear5('hanuman ji ke')
    page5.wait_for_function("window.__basbolo.S.stage === 'videos'", timeout=12000)
    check(page5.locator('.vid').count() == 2 and 'Pehla chalaoon' in last5(), 'bhajan videos: ' + last5())
    page5.screenshot(path=os.path.join(SHOTS, '42-bhajans.png'))
    hear5('haan')
    page5.wait_for_function('window.__net.yt.length > 0', timeout=8000)
    check('aaaaaaaaaa1' in page5.evaluate('window.__net.yt')[0], 'plays the first bhajan')
    missing = [w for w in page5.evaluate('window.__basbolo.missingWords()') if w not in ('kamla',)]
    check(not missing, 'recipe / bhajan / internet lines have Devanagari: ' + str(missing))
    print('Flow 12: food from a restaurant (Android app): Swiggy restaurant -> dish ADD -> customise -> replace cart -> View Cart -> address -> stop before paying')
    FOOD = r"""
    window.__onb = true; window.BASBOLO_NATIVE = true;
    try { localStorage.setItem('bb.profile', JSON.stringify({ done: true, lang: 'hinglish', name: 'Kamla', helper: { relation: 'Beti', name: 'Priya', number: '9876544321' } })); } catch (e) {}
    window.__food = { opened: [], rings: [], typed: [] };
    window.BasBoloShop = {
      status: () => JSON.stringify({ guide: true, apps: { blinkit: true, zepto: false, instamart: false }, food: { swiggy: true, zomato: true }, whatsapp: true }),
      food: (a, d) => { __food.opened.push(a + ':' + d); return true; },
      typeSearch: (t) => { __food.typed.push(t); },
      open: () => true, refresh() {}, back() {}, onboarded() {}, openGuideSettings() {},
      ring: (k) => { __food.rings.push(k); },
      net: () => JSON.stringify({ online: true, validated: true }),
    };
    window.__screen = (s) => window.dispatchEvent(new CustomEvent('bb-shop', { detail: s }));
    window.__tap = (t) => window.dispatchEvent(new CustomEvent('bb-shoptap', { detail: t }));
    """
    page6 = ctx.new_page()
    page6.add_init_script(FOOD); page6.add_init_script(FAKE)
    page6.on('pageerror', lambda e: errors.append(str(e) + ' ' + str(e.stack)[:400]))
    page6.goto(URL); page6.wait_for_timeout(500)
    def last6(): return page6.evaluate('window.__basbolo.S.lastSay || ""')
    def stage6(): return page6.evaluate('window.__basbolo.S.stage')
    def rings6(): return page6.evaluate('window.__food.rings')
    def hear6(*alts):
        page6.wait_for_function('!!window.__activeRec', timeout=12000)
        page6.evaluate('a => window.__hear(a)', list(alts)); page6.wait_for_timeout(250)
    def screen6(s): page6.evaluate('s => window.__screen(s)', s); page6.wait_for_timeout(300)
    page6.click('#orb'); hear6('khana mangwana hai')
    page6.wait_for_function("window.__basbolo.S.stage === 'foodWhat'", timeout=8000)
    check('Kya khana' in last6(), 'asks which dish: ' + last6())
    hear6('biryani')
    page6.wait_for_function('window.__food.opened.length > 0', timeout=12000)
    check(page6.evaluate('window.__food.opened') == ['swiggy:biryani'], 'Swiggy opens on biryani: ' + str(page6.evaluate('window.__food.opened')))
    old_cart = {'label': 'View Cart 2 items • ₹66', 'items': 2, 'total': 66}
    restos = [{'key': 'r0', 'name': 'Biryani Blues', 'rating': '3.9', 'time': '30-35 mins', 'ad': False},
              {'key': 'r1', 'name': 'Paradise Biryani', 'rating': '4.4', 'time': '20-25 mins', 'ad': False},
              {'key': 'r2', 'name': 'Promo Place', 'rating': '4.9', 'time': '20-25 mins', 'ad': True}]
    screen6({'app': 'instamart', 'screen': 'restos', 'products': [], 'restos': restos, 'cart': old_cart, 'buttons': [{'key': 'cart', 'label': old_cart['label']}]})
    page6.wait_for_function("window.__basbolo.F.phase === 'restos'", timeout=8000)
    check(rings6()[-1:] == ['r1'] and 'pehla Paradise Biryani, 4.4 star, 20 se 25 minute mein' in last6() and 'Promo' not in last6(), 'best rated first, no ads: ' + last6())
    hear6('doosra')
    check(rings6()[-1:] == ['r0'] and 'Biryani Blues' in last6(), 'doosra: ring moves: ' + last6())
    page6.evaluate("window.__tap({ key: 'r1', onTarget: false })")
    dishes = [{'key': 'd0', 'name': 'Veg Dum Biryani', 'price': 289, 'custom': True}, {'key': 'd1', 'name': 'Chicken Biryani', 'price': 365, 'custom': True}]
    screen6({'app': 'swiggy', 'screen': 'menu', 'products': [], 'dishes': dishes, 'cart': old_cart, 'buttons': [{'key': 'cart', 'label': old_cart['label']}]})
    page6.wait_for_function("window.__basbolo.F.phase === 'menu'", timeout=8000)
    check(rings6()[-1:] == ['d0.add'] and 'Paradise Biryani ka menu' in last6() and '289 rupaye' in last6(), 'menu: ring on the dish ADD: ' + last6())
    hear6('doosra dikhao')
    check(rings6()[-1:] == ['d1.add'] and 'Chicken Biryani' in last6(), 'next dish: ' + last6())
    page6.evaluate("window.__tap({ key: 'd1.add', onTarget: true })")
    screen6({'app': 'swiggy', 'screen': 'custom', 'products': [], 'dishes': dishes, 'cart': old_cart, 'buttons': [{'key': 'additem', 'label': 'Add Item to cart'}]})
    check(rings6()[-1:] == ['additem'] and 'Add item' in last6(), 'customise sheet: ring on Add item: ' + last6())
    screen6({'app': 'swiggy', 'screen': 'replace', 'products': [], 'cart': None, 'buttons': [{'key': 'b0', 'label': 'No'}, {'key': 'replace', 'label': 'Replace'}]})
    check(rings6()[-1:] == ['replace'] and 'pehle se' in last6(), 'old cart from another restaurant: asks, ring on Replace: ' + last6())
    new_cart = {'label': 'View Cart 1 item • ₹365', 'items': 1, 'total': 365}
    screen6({'app': 'swiggy', 'screen': 'menu', 'products': [], 'dishes': dishes[:1], 'cart': new_cart, 'buttons': [{'key': 'cart', 'label': new_cart['label']}]})
    check(rings6()[-1:] == ['cart'] and 'Chicken Biryani cart mein' in last6(), 'added: ring on View Cart: ' + last6())
    screen6({'app': 'instamart', 'screen': 'cart', 'products': [], 'cart': None, 'buttons': [{'key': 'proceed', 'label': 'Add address to proceed'}]})
    check(rings6()[-1:] == ['proceed'] and 'pata' in last6(), 'cart: ring on the address button: ' + last6())
    screen6({'app': 'instamart', 'screen': 'address', 'products': [], 'cart': None, 'buttons': [{'key': 'addr0', 'label': 'Home Flat 4'}]})
    check(rings6()[-1:] == ['addr0'] and "'Home'" in last6(), 'address: ring on Home: ' + last6())
    n_r = len(rings6())
    screen6({'app': 'instamart', 'screen': 'cart', 'products': [], 'cart': None, 'buttons': [{'key': 'proceed', 'label': 'Place Order | ₹412'}]})
    check(stage6() == 'done' and 'proceed' not in rings6()[n_r:] and rings6()[-1:] == [''] and 'PIN' in last6() and '412' in last6(), 'the order button is theirs: no ring, stop, honest: ' + last6())
    check(page6.evaluate('window.__basbolo.histList()[0].kind') == 'food', 'food goes into the history tile')
    print('  ...Zomato: we type the dish, ring the suggestion')
    page6.wait_for_timeout(1100); page6.click('#orb'); hear6('zomato se pizza order karo')
    page6.wait_for_function('window.__food.opened.length > 1', timeout=12000)
    check(page6.evaluate('window.__food.opened')[-1] == 'zomato:pizza', 'Zomato opened: ' + str(page6.evaluate('window.__food.opened')))
    screen6({'app': 'zomato', 'screen': 'search', 'query': 'Restaurant name or a dish...', 'products': [], 'cart': None, 'buttons': [{'key': 'b0', 'label': 'Restaurant name or a dish...'}]})
    check(page6.evaluate('window.__food.typed') == ['pizza'], 'typed the dish: ' + str(page6.evaluate('window.__food.typed')))
    screen6({'app': 'zomato', 'screen': 'search', 'query': 'pizza', 'products': [], 'cart': None, 'buttons': [{'key': 'b0', 'label': 'pizza'}, {'key': 'b1', 'label': 'Pizza Hut 4.1'}, {'key': 'b2', 'label': 'Pizza See all restaurants'}]})
    check(rings6()[-1:] == ['b2'] and 'likh diya' in last6(), 'ring on "Pizza · See all restaurants": ' + last6())
    print('  ...Home button: drops the food flow, back to the start screen')
    page6.click('#homeBtn'); page6.wait_for_timeout(300)
    check(stage6() == 'idle' and not page6.evaluate('window.__basbolo.F.on') and rings6()[-1:] == [''] and page6.locator('.tile').count() >= 3, 'home: flow stopped, ring off, tiles back')
    check(not page6.is_visible('#homeBtn'), 'Home button hidden on the home screen')
    page6.evaluate("window.__basbolo.handle(['ek kilo tamatar chahiye'])"); page6.wait_for_timeout(400)
    check(page6.is_visible('#homeBtn'), 'Home button shows inside a flow')
    page6.evaluate("window.__basbolo.handle(['home screen par chalo'])"); page6.wait_for_timeout(400)
    check(stage6() == 'idle', 'home by voice')
    check(page6.evaluate('window.__bbBack()') is False, "Android back on home: let the app minimize")
    missing = [w for w in page6.evaluate('window.__basbolo.missingWords()') if w not in ('kamla', 'priya', 'paradise', 'blues', 'veg', 'dum', 'chicken', 'flat')]
    check(not missing, 'food lines have Devanagari: ' + str(missing))
    page6.screenshot(path=os.path.join(SHOTS, '44-home.png'))
    print('JS errors (all flows):', errors or 'none')
    check(not errors, 'no JS errors after the card flows')
    b.close()

print('\nFAILED:' if fails else '\nALL PASSED', len(fails) or '')
sys.exit(1 if fails else 0)
