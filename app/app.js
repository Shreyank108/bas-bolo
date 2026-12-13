// Bas Bolo — a voice-first helper. Three rules:
// 1) what we can do, we do (understand, find, compare, fill the search)
// 2) where we can't, we walk with you (voice + a haldi ring on the exact button, in any app)
// 3) where we shouldn't, we say so (never pays, never asks for a PIN or OTP)
import * as B from './brain.js';
import * as Voice from './voice.js';
import * as N from './nlu.js';
import * as RS from './realshop.js';
import * as Calls from './calls.js';
import * as Maps from './maps.js';
import * as Md from './media.js';
import { runOnboarding, savedProfile } from './onboarding.js';
import * as Ob from './onboarding.js';
import * as Prof from './profile.js';
import * as I from './i18n.js';
const L = I.L;
// words about things, in the person's language (Hindi / Hinglish: exactly as before)
const iname = (it) => I.itemName(it);
const cname = (c) => I.catName(c);
const lineT = (line) => I.lineText(line, N.qtyText);
const qtyT = (item, q) => I.qtyText(item, q, N.qtyText);
const andW = () => L('aur', 'and', 'ಮತ್ತು');

const $ = (s, r = document) => r.querySelector(s);
const body = document.body;
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const greeting = () => (S.name
  ? L(`Namaste ${S.name}! Aaj main aapki kya seva kar sakti hoon?`, `Namaste ${S.name}! How can I help you today?`, `ನಮಸ್ಕಾರ ${S.name} ಅವರೇ! ಇಂದು ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?`)
  : L('Namaste ji! Aaj main aapki kya seva kar sakti hoon?', 'Namaste! How can I help you today?', 'ನಮಸ್ಕಾರ! ಇಂದು ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?'));
// the made-up Bazaar app's button words (the guide's lines name them)
const BZ = () => ({
  add: L('Cart mein daalein', 'Add to cart', 'ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಿ'), go: L('Cart dekhein', 'View cart', 'ಕಾರ್ಟ್ ನೋಡಿ'),
  next: L('Aage badhein', 'Continue', 'ಮುಂದುವರಿಸಿ'), pay: L('Payment chunein', 'Choose payment', 'ಪೇಮೆಂಟ್ ಆರಿಸಿ'),
});
// The fixed words in index.html, in the chosen language. The Hinglish is read from the page the first time,
// so Hindi / Hinglish stays exactly as written there. attr '' = the element's own text (not its icon), 'html' = innerHTML.
// en / kn may be arrays: one per matching element.
const STATIC = [
  ['#homeBtn', 'aria-label', 'Go home', 'ಮುಖಪುಟಕ್ಕೆ ಹೋಗಿ'], ['#homeBtn', '', 'Home', 'ಮುಖಪುಟ'],
  ['#profBtn', 'aria-label', 'See and change my details', 'ನನ್ನ ವಿವರ ನೋಡಿ ಮತ್ತು ಬದಲಿಸಿ'], ['#profBtn', '', 'My details', 'ನನ್ನ ವಿವರ'],
  ['#kbToggle', 'aria-label', 'Test by typing', 'ಟೈಪ್ ಮಾಡಿ ಪರೀಕ್ಷಿಸಿ'], ['#kbToggle', 'title', 'No mic? Type here', 'ಮೈಕ್ ಇಲ್ಲವೇ? ಇಲ್ಲಿ ಬರೆಯಿರಿ'],
  ['#orb', 'aria-label', 'Speak', 'ಮಾತನಾಡಿ'], ['#floatOrb', 'aria-label', 'Talk to Bas Bolo', 'Bas Bolo ಜೊತೆ ಮಾತನಾಡಿ'],
  ['.trust', '', 'Bas Bolo never asks for a PIN or OTP', 'Bas Bolo ಎಂದಿಗೂ PIN ಅಥವಾ OTP ಕೇಳುವುದಿಲ್ಲ'],
  ['#kbInput', 'placeholder', 'Type what you want to say…', 'ಹೇಳಬೇಕಾದದ್ದನ್ನು ಬರೆಯಿರಿ…'],
  ['#showMe', '', 'Show me', 'ತೋರಿಸಿ'],
  ['#bzSearch span', '', 'What are you looking for?', 'ಏನು ಹುಡುಕುತ್ತಿದ್ದೀರಿ?'], ['.bz-loc', '', 'Home · 110001', 'ಮನೆ · 110001'],
  ['.bz-banner small', '', 'FRESH VEGETABLES', 'ತಾಜಾ ತರಕಾರಿ'], ['.bz-banner b', 'html', 'Straight from the market,<br>home in 10 minutes', 'ಮಾರುಕಟ್ಟೆಯಿಂದ ನೇರವಾಗಿ,<br>10 ನಿಮಿಷದಲ್ಲಿ ಮನೆಗೆ'],
  ['.bz-cats span', '', ['Vegetables', 'Fruit', 'Stationery', 'Kitchen'], ['ತರಕಾರಿ', 'ಹಣ್ಣು', 'ಸ್ಟೇಷನರಿ', 'ಅಡುಗೆಮನೆ']],
  ['.bz-h', '', 'For you', 'ನಿಮಗಾಗಿ'], ['.bz-title', '', ['My cart', 'Order details'], ['ನನ್ನ ಕಾರ್ಟ್', 'ಆರ್ಡರ್ ವಿವರ']],
  ['#bzAdd', '', 'Add to cart', 'ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಿ'], ['#bzGoCart', '', 'View cart ', 'ಕಾರ್ಟ್ ನೋಡಿ '],
  ['.bz-total small', '', 'Total', 'ಒಟ್ಟು'], ['#bzCheckout', '', 'Continue', 'ಮುಂದುವರಿಸಿ'], ['#bzPay', '', 'Choose payment', 'ಪೇಮೆಂಟ್ ಆರಿಸಿ'],
  ['.bz-demo', 'title', 'Demo shop: no real order is placed', 'ಡೆಮೊ ಅಂಗಡಿ: ನಿಜವಾದ ಆರ್ಡರ್ ಆಗುವುದಿಲ್ಲ'],
  ['.ch-input span', '', 'Type a message…', 'ಸಂದೇಶ ಬರೆಯಿರಿ…'], ['#chEnd', 'aria-label', 'End call', 'ಕಾಲ್ ಕಟ್ ಮಾಡಿ'],
  ['#permTitle', '', 'Permission to show over other apps', 'ಬೇರೆ ಆ್ಯಪ್‌ಗಳ ಮೇಲೆ ಕಾಣಿಸಲು ಅನುಮತಿ'],
  ['.perm-card > p:not([class])', '', 'So that I can show you the right button in every app. I will never tap anything for you, and never read a PIN or OTP.',
    'ಪ್ರತಿ ಆ್ಯಪ್‌ನಲ್ಲಿ ನಿಮಗೆ ಸರಿಯಾದ ಬಟನ್ ತೋರಿಸಲು. ನಾನು ನಿಮ್ಮ ಬದಲು ಏನನ್ನೂ ಒತ್ತುವುದಿಲ್ಲ, PIN ಅಥವಾ OTP ಎಂದಿಗೂ ಓದುವುದಿಲ್ಲ.'],
  ['.perm-row span:first-child', '', 'Show over other apps', 'ಬೇರೆ ಆ್ಯಪ್‌ಗಳ ಮೇಲೆ ತೋರಿಸಿ'],
  ['#permDeny', '', 'Not now', 'ಈಗ ಬೇಡ'], ['#permAllow', '', 'Allow', 'ಅನುಮತಿಸಿ'],
  ['.perm-note', '', 'Demo: the Android app asks for the real permission like this. In this web prototype Bas Bolo only shows over this demo shop.',
    'ಡೆಮೊ: Android ಆ್ಯಪ್ ನಿಜವಾದ ಅನುಮತಿಯನ್ನು ಹೀಗೆ ಕೇಳುತ್ತದೆ. ಈ ವೆಬ್ ಮಾದರಿಯಲ್ಲಿ Bas Bolo ಈ ಡೆಮೊ ಅಂಗಡಿಯ ಮೇಲೆ ಮಾತ್ರ ಕಾಣಿಸುತ್ತದೆ.'],
];
const STATIC_HI = new Map();
function ownText(el) { // the element's last direct text node with words in it (keeps the icon next to it)
  return [...el.childNodes].reverse().find(n => n.nodeType === 3 && n.data.trim()) || null;
}
function applyStatic() {
  STATIC.forEach(([sel, attr, en, kn], k) => document.querySelectorAll(sel).forEach((el, i) => {
    const id = `${k}.${i}`;
    const node = attr ? null : ownText(el);
    if (!attr && !node) return;
    const now = attr === 'html' ? el.innerHTML : attr ? el.getAttribute(attr) : node.data;
    if (!STATIC_HI.has(id)) STATIC_HI.set(id, now);
    const pick = (v) => (Array.isArray(v) ? v[i] : v);
    const t = L(STATIC_HI.get(id), pick(en), pick(kn));
    if (t == null) return;
    if (attr === 'html') el.innerHTML = t; else if (attr) el.setAttribute(attr, t); else node.data = t;
  }));
}
// from the one-time welcome: name in the greeting; 60+ gets a slower voice and bigger letters
function applyProfile(p) {
  if (!p) return;
  S.lang = I.setLang(p.lang || 'hindi');
  applyStatic();
  const nm = String(p.name || '').trim();
  // "Kamla ji", "आयुषा जी": the respect word in the same script as the name (Kannada: "ಅವರೇ" goes in the greeting)
  S.name = !nm ? '' : S.lang === 'kannada' || /(\bji|जी)$/i.test(nm) ? nm : /[\u0900-\u097F]/.test(nm) ? `${nm} जी` : `${nm} ji`;
  S.slow = ['60 – 70', '70 se zyada'].includes(p.age);
  body.classList.toggle('big', S.slow);
  const pi = document.getElementById('profInit'); // the header button carries their initial
  if (pi && nm) pi.textContent = [...nm][0].toUpperCase();
}

const S = {
  stage: 'idle', gen: 0, lastSay: '', lastRate: 0.85, paused: false, fails: 0, silences: 0,
  cat: null, budget: null, options: [], chosen: null, advised: false, best: null, item: null, qty: null, task: 'shop', person: null, callTimer: null, queue: [], prefix: '',
  mode: 'assistant', bz: 'home', step: null, hl: false, showMeOn: false, permOpen: false, firstHl: true,
  helped: 0, selfTaps: 0, praiseIdx: 0, idleTimer: null, lastWrong: 0,
};

/* =================== listening =================== */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const IS_BRAVE = !!navigator.brave; // Brave ships the API but blocks Google's speech service
const IS_NATIVE = !!window.BASBOLO_NATIVE; // the Android app: speech comes from Android (android/.../bb-native.js)
let rec = null;
function stopListening() {
  if (rec) { try { rec.abort(); } catch { /* already stopped */ } rec = null; }
  if (barge) barge.cancel();
  body.classList.remove('listening');
}

/* =================== interrupting: the person talks over Bas Bolo =================== */
// Like a person would: while Bas Bolo speaks, it keeps an ear open. The microphone hears Bas Bolo too, so the words heard
// are compared with the sentence being spoken (media.js): our own words are echo; new words ("ruko", "nahi, do kilo")
// mean the person is talking. Then Bas Bolo stops mid-sentence and listens to the rest.
// OFF by default (12 Dec): on the phone, starting Android's recognizer while Bas Bolo speaks takes the audio focus
// and beeps, so her voice stuttered and could stop half way ("turbulence"), and then nothing listened. Until a safer
// way exists (mic level, no recognizer), interrupting = tapping the mic while she speaks. BASBOLO_BARGE='on' to try it.
const CAN_BARGE = IS_NATIVE && window.BASBOLO_BARGE === 'on';
let barge = null;
function startBarge(spoken) {
  if (!CAN_BARGE || !SR) return null;
  const b = { spoken, hit: false, done: false, rec: null };
  b.result = new Promise((r) => { b.resolve = (v) => { if (!b.done) { b.done = true; if (barge === b) barge = null; r(v); } }; });
  b.cancel = () => {
    b.stopped = true;
    const r = b.rec; b.rec = null;
    if (r) { try { r.abort(); } catch { /* gone */ } }
    b.resolve({ error: 'aborted' });
  };
  // stop watching, quietly: Bas Bolo finished its sentence without being interrupted
  b.stop = () => { if (!b.hit) b.cancel(); };
  const watch = () => {
    if (b.stopped) return;
    const r = new SR(); b.rec = r;
    r.lang = I.recogLang(); r.continuous = false; r.interimResults = true; r.maxAlternatives = 5; r.quiet = true;
    let finalAlts = null, interim = '';
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalAlts = Array.from(res).map(a => a.transcript); else interim = res[0].transcript;
      }
      const latest = finalAlts?.[0] || interim;
      if (!b.hit && latest && Md.isBargeIn(latest, b.spoken)) {
        b.hit = true;
        Voice.stop(); // stop mid-sentence, like a person who hears "ruko"
        body.classList.remove('speaking'); body.classList.add('listening');
        setStatus(L('Sun rahi hoon… boliye', 'Listening… please speak', 'ಕೇಳುತ್ತಿದ್ದೇನೆ… ಹೇಳಿ'));
      }
      if (b.hit && latest) showHeard(Md.stripEcho(latest, b.spoken), !finalAlts);
    };
    r.onend = () => {
      if (b.rec === r) b.rec = null;
      if (b.hit) {
        body.classList.remove('listening');
        const alts = (finalAlts || (interim ? [interim] : [])).map(a => Md.stripEcho(a, b.spoken)).filter(Boolean);
        return b.resolve(alts.length ? { alts: I.convertAlts(alts), raw: alts } : { error: 'no-speech' });
      }
      if (!b.stopped) setTimeout(watch, 150); // our own sentence ended the session: keep watching while we speak
    };
    try { r.start(); } catch { b.rec = null; }
  };
  barge = b;
  watch();
  return b;
}
function listenOnce() {
  return new Promise(resolve => {
    if (!SR) return resolve({ error: 'unsupported' });
    stopListening();
    const r = new SR(); rec = r;
    r.lang = I.recogLang(); r.continuous = false; r.interimResults = true; r.maxAlternatives = 5;
    let finalAlts = null, interim = '', error = null;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalAlts = Array.from(res).map(a => a.transcript);
        else interim = res[0].transcript;
      }
      if (!finalAlts && interim) showHeard(interim, true);
    };
    r.onerror = (e) => { error = e.error; };
    r.onend = () => {
      if (rec === r) rec = null;
      body.classList.remove('listening');
      if (error === 'aborted') resolve({ error });
      else if (finalAlts) resolve({ alts: I.convertAlts(finalAlts), raw: finalAlts });
      else if (interim) resolve({ alts: I.convertAlts([interim]), raw: [interim] });
      else resolve({ error: error || 'no-speech' });
    };
    try { r.start(); body.classList.add('listening'); setStatus(L('Sun rahi hoon… boliye', 'Listening… please speak', 'ಕೇಳುತ್ತಿದ್ದೇನೆ… ಹೇಳಿ')); }
    catch { resolve({ error: 'start' }); }
  });
}

/* =================== speaking =================== */
// Resolves when the sentence is over. With `bargeIn`, returns the barge-in when the person spoke over us (their
// words come in its .result), else null.
async function speak(text, rate, spoken, bargeIn = false) {
  stopListening();
  body.classList.add('speaking');
  const b = bargeIn ? startBarge(Voice.speechText(spoken || text)) : null;
  if (bargeIn && !b) setStatus(L('Rokna ho to mic dabaiye', 'Tap the mic to stop me', 'ನಿಲ್ಲಿಸಲು ಮೈಕ್ ಒತ್ತಿ'));
  await Voice.speak(text, rate, spoken);
  body.classList.remove('speaking');
  if (!b) return null;
  if (b.hit) return b; // (its result may already be in)
  b.stop();
  return null;
}
function interrupt() {
  S.gen++; stopListening(); Voice.stop(); body.classList.remove('speaking');
  S.paused = false; clearTimeout(S.idleTimer);
}

/* =================== captions =================== */
function restartAnim(el) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; }
function caption(text) {
  const el = S.mode === 'app' ? $('#floatText') : $('#said');
  el.textContent = cap(text);
  restartAnim(S.mode === 'app' ? $('.float-card') : el);
}
// They said a PIN / OTP out loud: never show (or log) its digits, someone may be looking at the phone
const SECRET_WORD = /\b(otp|pin|password|passcode|cvv|upi)\b|ओटीपी|पिन|पासवर्ड|पासकोड/i;
const maskSecret = (t) => (t && SECRET_WORD.test(t) ? String(t).replace(/\d[\d\s-]{2,}\d/g, '••••') : t);
function showHeard(text, interim = false) {
  text = maskSecret(text);
  if (S.mode === 'app') { const h = $('#floatHeard'); h.hidden = !text; h.textContent = text || ''; return; }
  const h = $('#heard'); h.hidden = !text; h.textContent = text || ''; h.classList.toggle('interim', interim);
}
const setStatus = (t) => { $('#status').textContent = t; };
const idleStatus = () => (S.stage === 'idle' ? L('Mic dabaiye aur boliye', 'Tap the mic and speak', 'ಮೈಕ್ ಒತ್ತಿ ಮಾತನಾಡಿ')
  : L('Bolne ke liye mic dabaiye', 'Tap the mic to speak', 'ಮಾತನಾಡಲು ಮೈಕ್ ಒತ್ತಿ'));

/* =================== conversation core =================== */
// `show`: a shorter line for the screen when the spoken sentence is long (people listen, they don't read)
// `speech`: exact Devanagari to read aloud (Claude's answers carry one)
async function say(text, { listen = true, rate = 0.85, show = null, speech = null } = {}) {
  const g = ++S.gen;
  if (S.prefix) {
    text = `${S.prefix} ${text}`;
    if (show) show = `${S.prefix} ${show}`;
    if (speech) speech = `${S.prefix} ${speech}`;
    S.prefix = '';
  }
  text = text.replace(/\s+/g, ' ').trim();
  if (S.slow) rate = Math.min(rate, 0.78);
  S.lastSay = text; S.lastRate = rate; S.lastSayAt = Date.now();
  caption(show || text); setStatus('');
  clearTimeout(S.idleTimer);
  // only a question can be interrupted: a "listen: false" line is part of something already happening
  const b = await speak(text, rate, speech, listen && !S.paused);
  if (g !== S.gen) return false;
  if (b) {
    const res = await b.result;
    if (g !== S.gen || res.error === 'aborted') return false;
    setStatus(idleStatus());
    if (res.alts) { S.silences = 0; S.rawAlts = res.raw || res.alts; showHeard(S.rawAlts[0]); handle(res.alts); return true; }
    hear(g); // a sound but no words: listen properly
    return true;
  }
  if (listen && !S.paused) hear(g); else setStatus(idleStatus());
  return true;
}
async function hear(g = ++S.gen) {
  const res = await listenOnce();
  if (g !== S.gen) return;
  setStatus(idleStatus());
  if (res.error) return onVoiceError(res.error);
  S.silences = 0; S.netRetried = false;
  S.rawAlts = res.raw || res.alts;
  showHeard(S.rawAlts[0]);
  handle(res.alts);
}
function onVoiceError(err) {
  if (err === 'aborted') return;
  if (['netOff', 'netWait'].includes(S.stage)) return setStatus(L('Neeche button dabaiye, ya mic dabakar boliye', 'Tap a button below, or tap the mic and speak', 'ಕೆಳಗಿನ ಬಟನ್ ಒತ್ತಿ, ಅಥವಾ ಮೈಕ್ ಒತ್ತಿ ಹೇಳಿ'));
  if (err === 'no-speech') {
    if (S.stage === 'guide') return armIdle(); // inside the other app: give time, nudge later
    if (S.stage === 'real') return realIdle();
    if (S.stage === 'food') return foodIdle();
    if (S.stage === 'recipe') return setStatus(L("Agla step: 'aage' boliye, ya mic dabaiye", "Next step: say 'next', or tap the mic", "ಮುಂದಿನ ಹಂತ: 'ಮುಂದೆ' ಎಂದು ಹೇಳಿ, ಅಥವಾ ಮೈಕ್ ಒತ್ತಿ")); // cooking: no nagging
    if (S.stage === 'videos' || S.stage === 'musicWho') return setStatus(idleStatus());
    S.silences++;
    if (S.silences <= 1) return say(L('Main sun rahi hoon, aaram se boliye.', 'I am listening. Take your time.', 'ನಾನು ಕೇಳುತ್ತಿದ್ದೇನೆ. ನಿಧಾನವಾಗಿ ಹೇಳಿ.'));
    S.silences = 0;
    return say(L('Jab tayyar hon, mic dabaiye aur boliye.', 'When you are ready, tap the mic and speak.', 'ಸಿದ್ಧರಾದಾಗ ಮೈಕ್ ಒತ್ತಿ ಮಾತನಾಡಿ.'), { listen: false });
  }
  if (err === 'network') {
    if (!netOk()) return netOff(null); // the phone itself is offline: say so, offer to switch it on
    // Chrome's speech service did not answer. Try once more quietly before saying anything.
    if (!S.netRetried) { S.netRetried = true; return hear(); }
    S.netRetried = false;
    $('#kb').hidden = false;
    if (S.stage === 'ask' || S.stage === 'idle') showCats();
    return say(L(`Awaaz pehchaanne wali service se jud nahi paayi.${IS_BRAVE ? ' Brave mein ye nahi chalti, kripya Google Chrome mein kholiye.' : ''} Tab tak screen par dabaakar ya neeche likh kar aage badhiye.`,
      `I could not reach the speech service.${IS_BRAVE ? ' It does not work in Brave, please open this in Google Chrome.' : ''} Until then, tap on the screen or type below.`,
      `ಧ್ವನಿ ಗುರುತಿಸುವ ಸೇವೆಗೆ ಸಂಪರ್ಕ ಆಗಲಿಲ್ಲ.${IS_BRAVE ? ' Brave ನಲ್ಲಿ ಇದು ಕೆಲಸ ಮಾಡುವುದಿಲ್ಲ, ದಯವಿಟ್ಟು Google Chrome ನಲ್ಲಿ ತೆರೆಯಿರಿ.' : ''} ಅಲ್ಲಿಯವರೆಗೆ ಸ್ಕ್ರೀನ್ ಮೇಲೆ ಒತ್ತಿ ಅಥವಾ ಕೆಳಗೆ ಬರೆಯಿರಿ.`), { listen: false });
  }
  if (err === 'not-allowed' || err === 'service-not-allowed') {
    $('#kb').hidden = false;
    return say(IS_NATIVE ? L('Mic ki ijazat nahi mili. Mic dobara dabaiye aur allow kijiye, ya phone ki settings mein Bas Bolo ko mic ki ijazat dijiye.',
      'I do not have permission to use the mic. Tap the mic again and press Allow, or allow the mic for Bas Bolo in the phone settings.',
      'ಮೈಕ್ ಬಳಸಲು ಅನುಮತಿ ಸಿಕ್ಕಿಲ್ಲ. ಮತ್ತೆ ಮೈಕ್ ಒತ್ತಿ Allow ಒತ್ತಿ, ಅಥವಾ ಫೋನ್ ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ Bas Bolo ಗೆ ಮೈಕ್ ಅನುಮತಿ ಕೊಡಿ.')
      : L('Mic ki ijazat nahi mili. Upar address bar mein mic ko allow kijiye.', 'I do not have permission to use the mic. Allow the mic in the address bar above.',
        'ಮೈಕ್ ಅನುಮತಿ ಸಿಕ್ಕಿಲ್ಲ. ಮೇಲಿನ ಅಡ್ರೆಸ್ ಬಾರ್‌ನಲ್ಲಿ ಮೈಕ್ Allow ಮಾಡಿ.'), { listen: false });
  }
  if (err === 'audio-capture') return say(L('Phone ka mic nahi mil raha. Kya koi aur app mic chala raha hai?', 'I cannot find the phone\'s mic. Is another app using it?', 'ಫೋನ್ ಮೈಕ್ ಸಿಗುತ್ತಿಲ್ಲ. ಬೇರೆ ಯಾವುದಾದರೂ ಆ್ಯಪ್ ಮೈಕ್ ಬಳಸುತ್ತಿದೆಯೇ?'), { listen: false });
  if (err === 'unsupported') {
    $('#kb').hidden = false;
    return say(IS_NATIVE ? L('Is phone mein awaaz pehchaanne wali service nahi mili. Tab tak neeche likh kar aage badhiye.',
      'This phone has no speech recognition service. Until then, please type below.', 'ಈ ಫೋನ್‌ನಲ್ಲಿ ಧ್ವನಿ ಗುರುತಿಸುವ ಸೇವೆ ಇಲ್ಲ. ಅಲ್ಲಿಯವರೆಗೆ ಕೆಳಗೆ ಬರೆಯಿರಿ.')
      : L('Is browser mein sunna nahi chalta. Kripya Chrome mein kholiye.', 'Listening does not work in this browser. Please open it in Chrome.', 'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಕೇಳುವುದು ಕೆಲಸ ಮಾಡುವುದಿಲ್ಲ. ದಯವಿಟ್ಟು Chrome ನಲ್ಲಿ ತೆರೆಯಿರಿ.'), { listen: false });
  }
  setStatus(idleStatus());
}

/* =================== Claude (optional): understands anything, finds real products =================== */
// Without ANTHROPIC_API_KEY on the server, /api/brain answers 503 and Bas Bolo uses its built-in rules.
const AI = { ready: false };
if (window.BASBOLO_AI !== 'off') fetch('api/brain').then(r => { AI.ready = r.ok; }).catch(() => {});
async function ai(op, payload, ms = 15000) {
  if (!AI.ready) return null;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch('api/brain', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, lang: I.lang(), ...payload }), signal: ctl.signal });
    return r.ok ? await r.json() : null;
  } catch { return null; } finally { clearTimeout(t); }
}
const brief = (o) => ({ id: o.id, brand: o.brand, title: o.title, spec: meta(o), price: o.price, rating: o.rating || 0, plus: o.strength || o.paper || '', minus: o.weakness || '' });
async function think(alts) {
  const g = ++S.gen; stopListening();
  body.classList.add('thinking'); setStatus(L('Soch rahi hoon…', 'Thinking…', 'ಯೋಚಿಸುತ್ತಿದ್ದೇನೆ…'));
  const r = await ai('turn', { stage: S.stage, heard: alts, product: S.cat?.name || '', budget: S.budget, options: S.options.map(brief), last_said: S.lastSay });
  body.classList.remove('thinking'); setStatus(idleStatus());
  return g === S.gen ? r : 'stale';
}
// Rules first (fast, safe); Claude only where the rules do not understand.
function aiWorthy(u) {
  if (S.stage === 'budget') return !['budget', 'want', 'no', 'quit'].includes(u.type);
  if (S.stage === 'options') return ['askQuality', 'pictures', 'unknown'].includes(u.type);
  if (['confirm', 'qty', 'who'].includes(S.stage)) return false;
  if (S.cat?.shops && S.stage === 'options') return u.type === 'unknown';
  return ['unknownProduct', 'unknown'].includes(u.type);
}
const HOW_RE = /kaise|kese|book|order|mangwa|karna hai|karni hai|le lo|कैसे|बुक|ऑर्डर|मंगवा|करना है|करनी है|ले लो/i;
const budgetOf = (r) => (r.budget_min || r.budget_max ? { min: r.budget_min || undefined, max: r.budget_max || undefined } : null);
function applyAI(r, alts) {
  switch (r.intent) {
    case 'want': {
      if (!r.product) return false;
      const local = B.findCategory(r.product) || B.findCategory(r.search_query || '');
      if (local?.shops) { const f = B.findItem(`${alts.join(' ')} ${r.product}`); want(local, null, f?.item, f?.qty); return true; }
      const name = r.product.toLowerCase();
      const cat = local ? { ...local } : { id: 'ai', name, plural: name, search: r.search_query || r.product, emoji: r.emoji || '🛍️', options: [] };
      Voice.learn(cat.name, r.product_hi);
      want(cat, budgetOf(r));
      return true;
    }
    case 'budget': if (!budgetOf(r)) return false; search(budgetOf(r)); return true;
    case 'choose': {
      const o = S.options.find(x => x.id === r.option_id);
      if (!o) return false;
      choose(o, HOW_RE.test(alts.join(' ')));
      return true;
    }
    case 'ask': {
      if (!r.say) return false;
      const rec = S.options.find(x => x.id === r.recommend_id);
      if (rec) { S.best = rec; S.advised = true; }
      if (S.options.length >= 2) renderCompare();
      say(r.say, { speech: r.say_hi || null });
      return true;
    }
    case 'recipe':
      recipeFlow(alts, r.topic || '', r.topic_hi || '');
      return true;
    case 'music': {
      const m = Md.musicIn(alts) || { kind: /bhajan|aarti|kirtan|भजन|आरती|कीर्तन/i.test(`${alts.join(' ')} ${r.topic}`) ? 'bhajan' : 'song', deity: null, query: null };
      if (r.topic && !m.query) { m.deity = Md.deityIn([r.topic]); m.query = m.deity ? m.deity.query : r.topic; }
      musicFlow(m);
      return true;
    }
    case 'question': case 'outOfScope': case 'unknown':
      if (!r.say) return false;
      say(r.say, { speech: r.say_hi || null });
      return true;
    default: return false; // yes / no / how / quit: the rules handle these
  }
}

const STAGE_FOR_BRAIN = { idle: 'ask', ask: 'ask', who: 'who', qty: 'qty', budget: 'budget', options: 'options', confirm: 'confirm', guide: 'guide', done: 'ask', callConfirm: 'guide', callWho: 'who', callPick: 'guide', calling: 'guide', mapWhere: 'who', mapConfirm: 'guide', recipe: 'ask', musicWho: 'ask', videos: 'ask', netOff: 'confirm', netWait: 'confirm', sosConfirm: 'confirm', sosAfter: 'confirm', foodWhat: 'ask', food: 'guide' };
async function handle(alts) {
  // "home par chalo" works from anywhere, even while a search is running (the search sees the stage change and stops)
  if (Md.goHomeIn(alts) && !(R.on && R.phase === 'checkout') && !(F.on && F.phase === 'checkout')) return goHome();
  if (S.stage === 'searching' || S.stage === 'opening') return;
  if (S.stage === 'idle') { body.classList.remove('idle'); S.stage = 'ask'; renderSuggest(); }
  if (S.stage === 'calling') { // they came back and spoke: the call / route part is over
    C.on = M.on = E.on = false; clearTimeout(C.timer); clearTimeout(M.timer); clearTimeout(E.timer);
    ring('');
    S.stage = 'done';
  }
  const real = S.stage === 'real';
  const u = B.interpret(alts, real ? (R.phase === 'pick' ? 'options' : 'guide') : STAGE_FOR_BRAIN[S.stage] || 'ask',
    { options: real ? R.list : S.options, category: S.cat?.id });
  if (u.type === 'blocked') return again(L('Maaf kijiye, is baat mein main madad nahi kar sakti.', 'Sorry, I cannot help with that.', 'ಕ್ಷಮಿಸಿ, ಇದರಲ್ಲಿ ನಾನು ಸಹಾಯ ಮಾಡಲು ಆಗುವುದಿಲ್ಲ.'));
  if (u.type === 'secret') return again(L('Main PIN ya OTP kabhi nahi poochti. Ye kisi ko mat bataiye, mujhe bhi nahi.', 'I never ask for a PIN or OTP. Do not tell it to anyone, not even me.', 'ನಾನು ಎಂದಿಗೂ PIN ಅಥವಾ OTP ಕೇಳುವುದಿಲ್ಲ. ಅದನ್ನು ಯಾರಿಗೂ ಹೇಳಬೇಡಿ, ನನಗೂ ಹೇಳಬೇಡಿ.'));
  if (u.type === 'pause') return pause();
  if (S.stage === 'editWhat') return editWhatHear(u, alts);
  if (S.stage === 'editVal') return editValHear(u, alts);
  if (S.stage === 'editConfirm') return editConfirmHear(u, alts);
  // "mera naam galat hai", "emergency number badalna hai", "meri jaankari dikhao": never in the middle of an order or a call
  if (!['qty', 'budget', 'real', 'guide', 'food', 'foodWhat'].includes(S.stage) && !/^call|^sos|^map/.test(S.stage)) {
    const ed = Ob.editIn(alts, edHelper().name);
    if (ed) return startEdit(ed);
    if (['idle', 'ask', 'done'].includes(S.stage) && Ob.profileIn(alts)) return openProfile();
  }
  if (S.permOpen) {
    if (u.type === 'yes') return allowPerm();
    if (u.type === 'no') return denyPerm();
  }
  if (S.stage === 'sosConfirm') return sosHear(u, alts);
  if (S.stage === 'sosAfter') return sosAfterHear(u, alts);
  const sos = Md.emergencyIn(alts);
  if (sos === 'strong' || (sos === 'soft' && !['guide', 'real', 'food'].includes(S.stage))) return emergencyFlow(false);
  if (S.stage === 'netOff' || S.stage === 'netWait') return netOffHear(u, alts);
  if (S.stage === 'foodWhat') return foodWhatHear(u, alts);
  if (S.stage === 'food') return foodHear(u, alts);
  if (S.stage === 'recipe') return recipeHear(u, alts);
  if (S.stage === 'musicWho') return musicWhoHear(u, alts);
  if (S.stage === 'videos') return videosHear(u, alts);
  if (S.stage === 'callConfirm') return callConfirmHear(u, alts);
  if (S.stage === 'callRetry') return callRetryHear(u, alts);
  if (S.stage === 'callWho') return u.type === 'no' || u.type === 'quit' ? endChat() : realCall(alts, true);
  if (S.stage === 'callPick') return callPickHear(u, alts);
  if (S.stage === 'mapConfirm') return mapConfirmHear(u, alts);
  if (S.stage === 'mapWhere') return u.type === 'no' || u.type === 'quit' ? endChat() : realRoute(alts, true);
  // A clearly new task in the middle of shopping ("India Gate ka raasta dikhao", "Raju ko call karo"): leave the
  // shop the way Home does, then start the new task. Only strong words count here, so shop talk
  // ("cart mein jaana hai", "phone ka peeche wala button") never pulls them out of an order by mistake.
  if (['qty', 'budget', 'real', 'guide'].includes(S.stage) && newTaskIn(alts)) {
    goHome();
    return handle(alts);
  }
  if (!['qty', 'budget', 'real', 'guide'].includes(S.stage)) {
    const dish = Md.recipeIn(alts);
    if (dish !== null) { S.queue = []; return recipeFlow(alts, dish); }
    const mus = Md.musicIn(alts);
    if (mus) { S.queue = []; return musicFlow(mus); }
    const food = Md.foodIn(alts);
    if (food) { S.queue = []; return foodFlow(food); }
  }
  if (canMaps() && ['idle', 'ask', 'done'].includes(S.stage) && !u.wants?.length && Maps.isRoute(alts)) { S.queue = []; return realRoute(alts); }
  // the broad call words ("phone", "video", "baat") only start a call outside an order: in the middle of a shop guide,
  // room talk like "phone kahan hai" must not pull them out (clear requests like "Raju ko call karo" switch via newTaskIn)
  if (canRealCall() && (u.type === 'call' || Calls.isCall(alts)) && !['qty', 'budget', 'real', 'guide'].includes(S.stage)) { S.queue = []; return realCall(alts); }
  if (u.wants?.length && changeMind(u) !== false) return;
  if (S.stage === 'guide') return guideHear(u);
  if (real) return realHear(u, alts);
  if (u.type === 'call') { S.queue = []; return callFlow(u.person); }
  if (u.type === 'repeat') return say(S.lastSay, { rate: 0.7 });
  if (u.type === 'frustration') return again(L('Koi baat nahi, aaram se. Main yahin hoon.', 'No problem, take it easy. I am right here.', 'ಪರವಾಗಿಲ್ಲ, ನಿಧಾನವಾಗಿ. ನಾನು ಇಲ್ಲೇ ಇದ್ದೇನೆ.'), 0.75);
  if (AI.ready && aiWorthy(u)) {
    const r = await think(alts);
    if (r === 'stale') return;
    if (r && applyAI(r, alts)) return;
  }
  if (S.stage === 'qty') return qtyHear(u);
  if (S.stage === 'budget') return budgetHear(u);
  if (S.stage === 'options') return optionsHear(u);
  if (S.stage === 'confirm') return confirmHear(u);
  return askHear(u);
}

const STRONG_ROUTE = /\b(raasta|rasta|rastaa|direction|navigation|le chalo|google maps?)\b|रास्ता|ले चलो|मैप्स/i;
const STRONG_CALL = /\b(video call|ko call|ko phone|call karo|call kar|call lagao|call laga|phone lagao|phone laga|phone karo|baat karni|baat karna|baat karao)\b|वीडियो कॉल|को कॉल|को फोन|कॉल करो|कॉल लगाओ|फोन लगाओ|बात करनी|बात करना/i;
function newTaskIn(alts) {
  const any = (re) => alts.some(a => re.test(String(a)));
  if (canMaps() && any(STRONG_ROUTE)) return 'route';
  if (canRealCall() && any(STRONG_CALL)) return 'call';
  if (Md.recipeIn(alts) !== null) return 'recipe';
  if (Md.musicIn(alts)) return 'music';
  if (Md.foodIn(alts)?.dish) return 'food';
  return '';
}

/* =================== 13. change the name, age or emergency contact, by voice =================== */
// Same parsers as the welcome screens; every change is read back and confirmed before it is saved.
const ED = { field: '', val: null, tries: 0, then: null };
const edHelper = () => RS.profile().helper || {};
const ED_ASK = {
  name: () => L(`Abhi main aapko ${S.name || 'ji'} bulati hoon. Aapka sahi naam kya hai? Boliye.`,
    `Right now I call you ${S.name || 'by no name'}. What is your correct name? Please say it.`,
    `ಈಗ ನಾನು ನಿಮ್ಮನ್ನು ${S.name || 'ಹೆಸರಿಲ್ಲದೆ'} ಎಂದು ಕರೆಯುತ್ತೇನೆ. ನಿಮ್ಮ ಸರಿಯಾದ ಹೆಸರು ಏನು? ಹೇಳಿ.`),
  age: () => L('Aapki umar kitni hai? Jaise 60 saal, ya 70 saal.', 'How old are you? For example 60, or 70.', 'ನಿಮ್ಮ ವಯಸ್ಸು ಎಷ್ಟು? ಉದಾಹರಣೆಗೆ 60 ಅಥವಾ 70.'),
  helperName: () => L(`Emergency mein main ${edHelper().name || 'kisi'} se madad maangti hoon. Ab kiska naam rakhun? Naam boliye.`,
    `In an emergency I ask ${edHelper().name || 'someone'} for help. Whose name should I keep now? Please say the name.`,
    `ತುರ್ತು ಸಮಯದಲ್ಲಿ ನಾನು ${edHelper().name || 'ಯಾರನ್ನಾದರೂ'} ಸಹಾಯ ಕೇಳುತ್ತೇನೆ. ಈಗ ಯಾರ ಹೆಸರು ಇಡಲಿ? ಹೆಸರು ಹೇಳಿ.`),
  helperNumber: () => L(`${edHelper().name || 'Unka'} ka naya number boliye, ek ek ank karke.`,
    `Please say ${edHelper().name ? `${edHelper().name}'s` : 'their'} new number, one digit at a time.`,
    `${edHelper().name || 'ಅವರ'} ಅವರ ಹೊಸ ನಂಬರ್ ಹೇಳಿ, ಒಂದೊಂದೇ ಅಂಕಿ.`),
};
function startEdit(field) {
  interrupt(); S.queue = []; ED.tries = 0; ED.val = null; ED.then = null;
  if (field === 'any') {
    S.stage = 'editWhat'; ED.field = ''; renderEdit();
    return say(L('Zaroor. Kya badalna hai? Aapka naam, umar, ya emergency wale ka naam ya number?', 'Sure. What would you like to change? Your name, your age, or the emergency contact\'s name or number?',
      'ಖಂಡಿತ. ಏನು ಬದಲಾಯಿಸಬೇಕು? ನಿಮ್ಮ ಹೆಸರು, ವಯಸ್ಸು, ಅಥವಾ ತುರ್ತು ಸಂಪರ್ಕದ ಹೆಸರು ಅಥವಾ ನಂಬರ್?'),
    { show: L('Kya badalna hai? Naam, umar ya emergency number?', 'What to change? Name, age or emergency number?', 'ಏನು ಬದಲಾಯಿಸಬೇಕು? ಹೆಸರು, ವಯಸ್ಸು ಅಥವಾ ತುರ್ತು ನಂಬರ್?') });
  }
  if (field === 'helper') { ED.then = 'helperNumber'; field = 'helperName'; }
  ED.field = field; S.stage = 'editVal'; renderEdit();
  return say(`${L('Zaroor.', 'Sure.', 'ಖಂಡಿತ.')} ${ED_ASK[field]()}`);
}
const NOTHING_CHANGED = () => L('Theek hai, kuch nahi badla.', 'Okay, nothing was changed.', 'ಸರಿ, ಏನೂ ಬದಲಾಗಿಲ್ಲ.');
function editWhatHear(u, alts) {
  if (u.type === 'no' || u.type === 'quit') return editDone(NOTHING_CHANGED());
  const f = Ob.editIn(alts.map(a => `${a} badalna`), edHelper().name); // they named only the field: add the change word
  if (f && f !== 'any') return startEdit(f);
  return say(L('Naam, umar, ya emergency number? Inmein se ek boliye.', 'Name, age, or emergency number? Please say one of these.', 'ಹೆಸರು, ವಯಸ್ಸು, ಅಥವಾ ತುರ್ತು ನಂಬರ್? ಇವುಗಳಲ್ಲಿ ಒಂದನ್ನು ಹೇಳಿ.'));
}
function editValHear(u, alts) {
  if (u.type === 'no' || u.type === 'quit') return editDone(NOTHING_CHANGED());
  const f = ED.field;
  if (u.type === 'yes' && f !== 'helperNumber') return say(ED_ASK[f]()); // "haan" is not a name
  let v = null;
  if (f === 'name' || f === 'helperName') v = Ob.parseName(I.isHindi() ? alts : S.rawAlts || alts); // a name as they said it
  else if (f === 'age') { v = Ob.parseAge(alts); if (v === 'skip') v = ''; }
  else if (f === 'helperNumber') { const d = Ob.parseDigits(alts); v = d && d.length === 10 ? d : null; }
  if (v == null) {
    ED.tries++;
    const hint = f === 'helperNumber' ? L('Number mein 10 ank hone chahiye. Ek ek ank karke phir se boliye.', 'The number needs 10 digits. Please say it again, one digit at a time.', 'ನಂಬರ್‌ನಲ್ಲಿ 10 ಅಂಕಿಗಳು ಇರಬೇಕು. ಒಂದೊಂದೇ ಅಂಕಿ ಮತ್ತೆ ಹೇಳಿ.')
      : SORRY_AGAIN();
    return say(ED.tries >= 2 ? `${hint} ${L('Chahein to upar keyboard wale button se likh bhi sakte hain.', 'You can also type it with the keyboard button at the top.', 'ಬೇಕಿದ್ದರೆ ಮೇಲಿನ ಕೀಬೋರ್ಡ್ ಬಟನ್‌ನಿಂದ ಬರೆಯಲೂಬಹುದು.')}` : hint);
  }
  ED.val = v; S.stage = 'editConfirm'; renderEdit();
  const right = L('sahi hai?', 'is that right?', 'ಸರಿಯೇ?');
  if (f === 'helperNumber') return say(`${Ob.spaced(v)}. ${L('Ye number sahi hai?', 'Is this number right?', 'ಈ ನಂಬರ್ ಸರಿಯೇ?')}`, { show: `${Ob.pretty(v)}, ${right}` });
  if (f === 'age') return say(v ? `${v} ${L('saal', 'years', 'ವರ್ಷ')}, ${right}` : L('Umar nahi rakhni, sahi hai?', 'No age, is that right?', 'ವಯಸ್ಸು ಬೇಡ, ಸರಿಯೇ?'));
  return say(`${v}${f === 'name' && S.lang !== 'kannada' && !/(\bji|जी)$/i.test(v) ? ' ji' : ''}, ${right}`);
}
function editConfirmHear(u, alts) {
  if (u.type === 'no' || u.type === 'quit') { S.stage = 'editVal'; ED.tries = 0; renderEdit(); return say(L('Theek hai, ek baar phir boliye.', 'Okay, please say it once more.', 'ಸರಿ, ಇನ್ನೊಮ್ಮೆ ಹೇಳಿ.')); }
  if (!(u.type === 'yes' || u.type === 'did' || u.type === 'doIt' || saysYes(alts))) return say(L('Sahi hai? Haan ya nahi boliye.', 'Is it right? Please say yes or no.', 'ಸರಿಯೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.'));
  const f = ED.field, v = ED.val;
  const p = Ob.updateProfile(f === 'name' ? { name: v } : f === 'age' ? { age: v } : { helper: f === 'helperName' ? { name: v } : { number: v } });
  applyProfile(p);
  if (ED.then) { const next = ED.then; ED.then = null; ED.field = next; ED.tries = 0; S.stage = 'editVal'; renderEdit(); return say(`${L('Ho gaya.', 'Done.', 'ಆಯ್ತು.')} ${ED_ASK[next]()}`); }
  const line = f === 'name' ? L(`Ho gaya! Ab main aapko ${S.name} bulaungi.`, `Done! Now I will call you ${S.name}.`, `ಆಯ್ತು! ಇನ್ನು ಮುಂದೆ ನಿಮ್ಮನ್ನು ${S.name} ಎಂದು ಕರೆಯುತ್ತೇನೆ.`)
    : f === 'age' ? L('Ho gaya! Umar badal di.', 'Done! Your age is changed.', 'ಆಯ್ತು! ವಯಸ್ಸು ಬದಲಾಯಿಸಿದೆ.')
    : f === 'helperName' ? L(`Ho gaya! Ab emergency mein main ${v} se madad maangungi.`, `Done! In an emergency I will now ask ${v} for help.`, `ಆಯ್ತು! ಇನ್ನು ತುರ್ತು ಸಮಯದಲ್ಲಿ ${v} ಅವರನ್ನು ಸಹಾಯ ಕೇಳುತ್ತೇನೆ.`)
    : L(`Ho gaya! ${edHelper().name || 'Unka'} ka naya number save ho gaya.`, `Done! The new number for ${edHelper().name || 'them'} is saved.`, `ಆಯ್ತು! ${edHelper().name || 'ಅವರ'} ಅವರ ಹೊಸ ನಂಬರ್ ಉಳಿಸಲಾಗಿದೆ.`);
  return editDone(line);
}
function editDone(line) {
  S.stage = 'done'; ED.field = '';
  renderWelcome(); // the home tiles and greeting carry the new name / helper
  return say(line, { listen: false });
}
function renderEdit() {
  const p = RS.profile(); const h = p.helper || {};
  const row = (k, label, val) => `<div class="edit-row${ED.field === k ? ' on' : ''}"><small>${label}</small><b>${esc(val || '—')}</b></div>`;
  const nv = S.stage === 'editConfirm' && ED.val != null ? (ED.field === 'helperNumber' ? Ob.pretty(ED.val) : ED.val || L('nahi rakhni', 'none', 'ಬೇಡ')) : '';
  panel(`<div class="done-card edit-card"><h3>${L('Aapki jaankari', 'Your details', 'ನಿಮ್ಮ ಮಾಹಿತಿ')}</h3>
    ${row('name', L('Naam', 'Name', 'ಹೆಸರು'), p.name)}${row('age', L('Umar', 'Age', 'ವಯಸ್ಸು'), Ob.ageLabel(p.age))}${row('helperName', L('Emergency mein madad', 'Help in an emergency', 'ತುರ್ತು ಸಹಾಯ'), h.name || Ob.relLabel(h.relation))}${row('helperNumber', L('Unka number', 'Their number', 'ಅವರ ನಂಬರ್'), h.number ? Ob.pretty(h.number) : '')}
    ${nv ? `<div class="stats"><span>${L('Naya', 'New', 'ಹೊಸದು')}: ${esc(nv)}</span></div>` : ''}</div>`);
}

// the question we are waiting on, so any detour can come back to it
function question() {
  switch (S.stage) {
    case 'who': return L('Kisse baat karni hai? Raju, Meena ya Suresh?', 'Who would you like to talk to? Raju, Meena or Suresh?', 'ಯಾರ ಜೊತೆ ಮಾತನಾಡಬೇಕು? ರಾಜು, ಮೀನಾ ಅಥವಾ ಸುರೇಶ್?');
    case 'qty': return `${L(`${cap(S.item.name)} kitna chahiye?`, `How much ${iname(S.item)} do you need?`, `${iname(S.item)} ಎಷ್ಟು ಬೇಕು?`)} ${HOW_MUCH()[S.item.kind] || ''}`;
    case 'budget': return L(`${cap(S.cat.name)} kitne rupaye tak ki dekhoon?`, `Up to how many rupees should I look for ${cname(S.cat)}?`, `${cname(S.cat)} ಎಷ್ಟು ರೂಪಾಯಿಯೊಳಗೆ ನೋಡಲಿ?`);
    case 'options': return S.cat?.shops ? L(`Kya main ${bestOpt().brand} kholoon?`, `Shall I open ${bestOpt().brand}?`, `${bestOpt().brand} ತೆರೆಯಲೇ?`) : L('Kaunsi chahiye? Kuch poochhna ho to poochhiye.', 'Which one would you like? Ask me anything you want.', 'ಯಾವುದು ಬೇಕು? ಏನಾದರೂ ಕೇಳಬೇಕಿದ್ದರೆ ಕೇಳಿ.');
    case 'confirm': return L('Kya main ise order karne mein aapki madad karoon?', 'Shall I help you order it?', 'ಇದನ್ನು ಆರ್ಡರ್ ಮಾಡಲು ಸಹಾಯ ಮಾಡಲೇ?');
    case 'guide': return STEPS[S.step] ? STEPS[S.step].say() : '';
    default: return L('Bataiye, kya chahiye?', 'Tell me, what do you need?', 'ಹೇಳಿ, ಏನು ಬೇಕು?');
  }
}
const again = (prefix, rate = 0.85) => say(`${prefix} ${question()}`, { rate });
const SORRY_AGAIN = () => L('Maaf kijiye, theek se samajh nahi paayi. Ek baar phir boliye.', 'Sorry, I did not quite understand. Please say it once more.', 'ಕ್ಷಮಿಸಿ, ಸರಿಯಾಗಿ ಅರ್ಥವಾಗಲಿಲ್ಲ. ಇನ್ನೊಮ್ಮೆ ಹೇಳಿ.');
function miss() {
  S.fails++;
  if (S.fails >= 2 && S.stage === 'ask') { showCats(); return say(L('Koi baat nahi. Jo chahiye, uski tasveer par dabaiye.', 'No problem. Tap the picture of what you need.', 'ಪರವಾಗಿಲ್ಲ. ಬೇಕಾದುದರ ಚಿತ್ರದ ಮೇಲೆ ಒತ್ತಿ.')); }
  if (S.fails >= 2 && S.stage === 'budget') return search({ any: true });
  if (S.fails >= 2 && S.stage === 'qty') return compareShops(1);
  return again(L('Maaf kijiye, theek se samajh nahi paayi.', 'Sorry, I did not quite understand.', 'ಕ್ಷಮಿಸಿ, ಸರಿಯಾಗಿ ಅರ್ಥವಾಗಲಿಲ್ಲ.'));
}
function pause() {
  clearTimeout(S.idleTimer);
  S.paused = true;
  say(L('Theek hai, ruk gayi hoon. Jab tayyar hon, mic dabaiye.', 'Okay, I have stopped. Tap the mic when you are ready.', 'ಸರಿ, ನಿಲ್ಲಿಸಿದ್ದೇನೆ. ಸಿದ್ಧರಾದಾಗ ಮೈಕ್ ಒತ್ತಿ.'), { listen: false });
}

/* =================== several wants, and changing your mind =================== */
const wantName = (w) => (w.kind === 'sabzi' ? iname(w.item) : w.kind === 'call' ? L(`${w.person?.name || ''} ko video call`, `a video call to ${w.person?.name || ''}`, `${w.person?.name || ''} ಅವರಿಗೆ ವಿಡಿಯೋ ಕಾಲ್`).trim() : cname(w.cat));
function sameWant(a, b) {
  if (!a || !b || a.kind !== b.kind) return false;
  if (a.kind === 'sabzi') return a.item?.id === b.item?.id;
  if (a.kind === 'call') return true;
  return a.cat.id === b.cat.id;
}
function currentWant() {
  if (['idle', 'ask', 'done'].includes(S.stage)) return null;
  if (S.task === 'call') return { kind: 'call', person: S.person };
  if (S.cat?.shops) return S.item ? { kind: 'sabzi', item: S.item, qty: S.qty } : null;
  return S.cat ? { kind: 'cat', cat: S.cat } : null;
}
function startWant(w) {
  if (w.kind === 'call') return callFlow(w.person);
  if (w.kind === 'sabzi') return want(B.CATEGORY_BY_ID.sabzi, null, w.item, w.qty);
  return want(w.cat, null);
}
// "copy aur doodh chahiye": one after the other
function wantMany(wants) {
  S.queue = wants.slice(1);
  S.prefix = L(`Theek hai, pehle ${wantName(wants[0])} dekh lete hain, phir ${S.queue.map(wantName).join(' aur ')}.`,
    `Okay, first ${wantName(wants[0])}, then ${S.queue.map(wantName).join(' and ')}.`,
    `ಸರಿ, ಮೊದಲು ${wantName(wants[0])} ನೋಡೋಣ, ನಂತರ ${S.queue.map(wantName).join(' ಮತ್ತು ')}.`);
  return startWant(wants[0]);
}
// Leave whatever is on screen (even the other app) and go to the next thing, or back home.
function leaveTo(prefix, next) {
  interrupt(); clearInterval(S.callTimer);
  if (R.on) { realEnd(); Shop.back(); }
  if (F.on) foodEnd();
  S.step = null; S.hl = false; hideSpot();
  $('#float').hidden = true; $('#perm').hidden = true; S.permOpen = false;
  S.mode = 'assistant'; body.dataset.mode = 'assistant'; showHeard('');
  S.stage = 'ask';
  if (next) { S.prefix = prefix; return startWant(next); }
  renderSuggest();
  return say(`${prefix} ${L('Aur kuch chahiye?', 'Do you need anything else?', 'ಇನ್ನೇನಾದರೂ ಬೇಕೇ?')}`.trim());
}
// The person names something while another thing is going on. Never lose what they said:
// "nahi / bas / nahi chahiye" replaces the current thing; "bhi" adds after it;
// inside the other app a plain mention also adds (so a half-done order is not thrown away).
function changeMind(u) {
  const cur = currentWant();
  if (!cur) return u.wants.length > 1 ? wantMany(u.wants) : false;
  const fresh = u.wants.filter(w => !sameWant(w, cur));
  const saidCur = u.wants.some(w => sameWant(w, cur));
  if (fresh.length) {
    const replace = u.quit || u.only || u.negated || (S.stage !== 'guide' && !u.also);
    if (replace) {
      S.queue = fresh.slice(1);
      return leaveTo(L(`Theek hai, ${wantName(cur)} rehne dete hain. Ab ${wantName(fresh[0])} dekhte hain.`, `Okay, let us leave ${wantName(cur)}. Now let us look at ${wantName(fresh[0])}.`,
        `ಸರಿ, ${wantName(cur)} ಬಿಡೋಣ. ಈಗ ${wantName(fresh[0])} ನೋಡೋಣ.`), fresh[0]);
    }
    S.queue.push(...fresh.filter(w => !S.queue.some(q => sameWant(q, w))));
    return again(L(`Theek hai, ${wantName(cur)} ke baad ${fresh.map(wantName).join(' aur ')} bhi le lenge.`, `Okay, after ${wantName(cur)} we will also get ${fresh.map(wantName).join(' and ')}.`,
      `ಸರಿ, ${wantName(cur)} ನಂತರ ${fresh.map(wantName).join(' ಮತ್ತು ')} ಕೂಡ ತೆಗೆದುಕೊಳ್ಳೋಣ.`));
  }
  if (saidCur && u.quit) return leaveTo(L(`Theek hai, ${wantName(cur)} rehne dete hain.`, `Okay, let us leave ${wantName(cur)}.`, `ಸರಿ, ${wantName(cur)} ಬಿಡೋಣ.`), S.queue.shift() || null);
  return false;
}
// After one thing is done, the next one on the list starts by itself.
async function continueQueue(lead) {
  const next = S.queue.shift();
  await say(`${lead} ${L(`Ab ${wantName(next)} ki baari.`, `Now it is time for ${wantName(next)}.`, `ಈಗ ${wantName(next)} ಸರದಿ.`)}`, { listen: false });
  if (S.stage !== 'done') return;
  leaveTo('', next);
}

/* =================== 1. what do you need =================== */
function askHear(u) {
  if (u.type === 'want') return want(u.category, u.budget, u.item, u.qty);
  if (u.type === 'unknownProduct') return say(L('Maaf kijiye, abhi main sirf copy, pen aur chai patti dhoondh sakti hoon. Inmein se kuch chahiye?',
    'Sorry, right now I can only find vegetables, notebooks, pens and tea. Do you need any of these?', 'ಕ್ಷಮಿಸಿ, ಈಗ ನಾನು ತರಕಾರಿ, ನೋಟ್‌ಬುಕ್, ಪೆನ್ ಮತ್ತು ಟೀ ಪುಡಿ ಮಾತ್ರ ಹುಡುಕಬಲ್ಲೆ. ಇವುಗಳಲ್ಲಿ ಏನಾದರೂ ಬೇಕೇ?'));
  if (u.type === 'yes') return say(L('Ji, boliye. Kya chahiye?', 'Yes, please tell me. What do you need?', 'ಹೇಳಿ. ಏನು ಬೇಕು?'));
  if (u.type === 'no' || u.type === 'quit') return say(L('Theek hai. Jab zaroorat ho, mic dabaiye.', 'Okay. Tap the mic whenever you need me.', 'ಸರಿ. ಬೇಕಾದಾಗ ಮೈಕ್ ಒತ್ತಿ.'), { listen: false });
  return miss();
}
const HOW_MUCH = () => L({ weight: "Jaise 'ek kilo' ya 'aadha kilo'.", volume: "Jaise 'ek litre'.", count: "Jaise 'ek' ya 'do'.", grams: "Jaise 'ek dibba'." },
  { weight: "For example 'one kilo' or 'half a kilo'.", volume: "For example 'one litre'.", count: "For example 'one' or 'two'.", grams: "For example 'one box'." },
  { weight: "ಉದಾಹರಣೆಗೆ 'ಒಂದು ಕಿಲೋ' ಅಥವಾ 'ಅರ್ಧ ಕಿಲೋ'.", volume: "ಉದಾಹರಣೆಗೆ 'ಒಂದು ಲೀಟರ್'.", count: "ಉದಾಹರಣೆಗೆ 'ಒಂದು' ಅಥವಾ 'ಎರಡು'.", grams: "ಉದಾಹರಣೆಗೆ 'ಒಂದು ಡಬ್ಬ'." });
function want(cat, budget, item = null, qty = null) {
  if (!netOk()) return netOff(() => want(cat, budget, item, qty)); // shops, prices and the voice all need the internet
  S.task = 'shop';
  S.cat = cat; S.fails = 0; S.advised = false; S.chosen = null; S.options = []; S.best = null;
  if (cat.shops) {
    S.item = item;
    if (!item) { S.stage = 'ask'; renderItems(); return say(L('Ji zaroor. Kaunsi sabzi chahiye? Jaise tamatar, aalu ya pyaaz.', 'Sure. Which vegetable do you need? For example tomatoes, potatoes or onions.', 'ಖಂಡಿತ. ಯಾವ ತರಕಾರಿ ಬೇಕು? ಉದಾಹರಣೆಗೆ ಟೊಮೆಟೊ, ಆಲೂಗಡ್ಡೆ ಅಥವಾ ಈರುಳ್ಳಿ.')); }
    if (!qty) {
      S.stage = 'qty'; renderQtyChips();
      return say(S.prefix ? L(`${cap(item.name)} kitna chahiye? ${HOW_MUCH()[item.kind]}`, `How much ${iname(item)}? ${HOW_MUCH()[item.kind]}`, `${iname(item)} ಎಷ್ಟು ಬೇಕು? ${HOW_MUCH()[item.kind]}`)
        : L(`Theek hai, ${item.name}. Kitna chahiye? ${HOW_MUCH()[item.kind]}`, `Okay, ${iname(item)}. How much do you need? ${HOW_MUCH()[item.kind]}`, `ಸರಿ, ${iname(item)}. ಎಷ್ಟು ಬೇಕು? ${HOW_MUCH()[item.kind]}`));
    }
    return compareShops(qty);
  }
  if (budget) return search(budget);
  S.stage = 'budget';
  renderWant();
  return say(S.prefix ? L(`${cap(cat.name)} kitne rupaye tak ki dekhoon?`, `Up to how many rupees should I look for ${cname(cat)}?`, `${cname(cat)} ಎಷ್ಟು ರೂಪಾಯಿಯೊಳಗೆ ನೋಡಲಿ?`)
    : L(`Theek hai, ${cat.name}. Kitne rupaye tak ki dekhoon?`, `Okay, ${cname(cat)}. Up to how many rupees should I look?`, `ಸರಿ, ${cname(cat)}. ಎಷ್ಟು ರೂಪಾಯಿಯೊಳಗೆ ನೋಡಲಿ?`));
}

/* =================== 2. budget, then look around (on the web, when Claude is on) =================== */
function budgetHear(u) {
  if (u.type === 'budget') return search(u.budget);
  if (u.type === 'want') return want(u.category, u.budget, u.item, u.qty);
  if (u.type === 'no' || u.type === 'quit') return endChat();
  return miss();
}
function qtyHear(u) {
  if (u.type === 'qty') { const q = N.qtyForItem(S.item, u.loneQty); if (q) return compareShops(q); }
  if (u.type === 'want') return want(u.category, u.budget, u.item, u.qty);
  if (u.type === 'no' || u.type === 'quit') return endChat();
  return miss();
}
// Rule 1, "what we can do, we do": the same sabzi at three shops, cheapest first.
async function compareShops(qty, sample = false) {
  if (!sample && realReady() !== 'no') { S.qty = qty; return realShop(sabziSpec(S.item, qty)); }
  S.qty = qty; S.stage = 'searching'; S.fails = 0;
  const item = S.item, line = { item, qty };
  renderSearching();
  body.classList.add('thinking');
  const t0 = Date.now();
  await say(L('Ji zaroor, bas ek minute. Teen dukaanon mein daam dekh rahi hoon.', 'Sure, just a minute. I am checking prices in three shops.', 'ಖಂಡಿತ, ಒಂದು ನಿಮಿಷ. ಮೂರು ಅಂಗಡಿಗಳಲ್ಲಿ ಬೆಲೆ ನೋಡುತ್ತಿದ್ದೇನೆ.'), { listen: false });
  await wait(Math.max(400, 2600 - (Date.now() - t0)));
  body.classList.remove('thinking');
  if (S.stage !== 'searching') return;
  S.options = B.SHOPS.map((sh, i) => ({
    id: `shop-${sh.id}`, shop: true, shopIndex: i, brand: sh.name, alias: sh.alias, eta: sh.eta, rating: sh.rating,
    title: `${cap(iname(item))} · ${qtyT(item, qty)}`, spec: `${qtyT(item, qty)} · ${etaT(sh.eta)}`, emoji: item.emoji, etaSay: etaT(sh.eta),
    price: N.priceLine(line, i), paper: L(`${sh.eta} mein ghar tak`, `home in ${sh.eta}s`, `${sh.eta} ಒಳಗೆ ಮನೆಗೆ`), nameSay: L(`${sh.name} se ${N.lineText(line)}`, `${lineT(line)} from ${sh.name}`, `${sh.name} ನಿಂದ ${lineT(line)}`), cover: COVERS[i],
  }));
  S.best = S.options.reduce((a, b) => (b.price < a.price ? b : a));
  S.stage = 'options';
  renderShopTable();
  const b = S.best, others = S.options.filter(o => o !== b);
  say(L(`${b.brand} par sabse sasta hai: ${N.lineText(line)}, ${b.price} rupaye, ${b.eta} mein. ${others.map(o => `${o.brand} par ${o.price}`).join(' aur ')}. Kya main ${b.brand} kholoon?`,
    `${b.brand} is the cheapest: ${lineT(line)}, ${b.price} rupees, ${b.etaSay}. ${others.map(o => `${o.brand}: ${o.price}`).join(' and ')}. Shall I open ${b.brand}?`,
    `${b.brand} ನಲ್ಲಿ ಅತಿ ಕಡಿಮೆ ಬೆಲೆ: ${lineT(line)}, ${b.price} ರೂಪಾಯಿ, ${b.etaSay}. ${others.map(o => `${o.brand} ನಲ್ಲಿ ${o.price}`).join(' ಮತ್ತು ')}. ${b.brand} ತೆರೆಯಲೇ?`),
    { show: L(`${b.brand} par sabse sasta: ₹${b.price}, ${b.eta} mein. Kholoon?`, `Cheapest at ${b.brand}: ₹${b.price}, ${b.etaSay}. Open it?`, `${b.brand} ನಲ್ಲಿ ಅಗ್ಗ: ₹${b.price}, ${b.etaSay}. ತೆರೆಯಲೇ?`) });
}
const COVERS = ['#1F4E8C', '#B23A2E', '#2E7D5B', '#7A4FB5'];
// "10 minute" (a sample shop's time) said in their language
const etaT = (eta) => L(`${eta} mein`, `in ${eta}s`, `${eta} ಒಳಗೆ`);
function fromWeb(res) {
  const opts = res.options.map((o, i) => {
    const pages = /(\d{2,4})\s*(page|pg|पेज)/i.exec(`${o.spec} ${o.title}`);
    const nameSay = o.name_say || `${o.brand} wali`;
    Voice.learn(nameSay, o.name_hi);
    return { id: `web${i}`, ai: true, brand: o.brand, title: o.title, spec: o.spec, price: o.price, rating: o.rating || 0,
      strength: o.strength, weakness: o.weakness, paper: o.strength, nameSay, pages: pages ? +pages[1] : null, cover: COVERS[i % COVERS.length] };
  });
  S.best = opts[res.best_index] || opts[0];
  return opts;
}
async function search(budget, sample = false) {
  if (!sample && realReady() !== 'no') { S.budget = budget; return realShop(catSpec(S.cat, budget)); }
  S.budget = budget; S.stage = 'searching'; S.fails = 0;
  renderSearching();
  body.classList.add('thinking');
  const t0 = Date.now();
  const web = ai('search', { product: S.cat.name, query: S.cat.search, budget_min: budget?.min || 0, budget_max: budget?.max || 0 }, 45000);
  await say(L('Ji zaroor, bas ek minute dijiye. Main dekh kar batati hoon ki kaun kaun si available hain.', 'Sure, give me a minute. I will check what is available and tell you.', 'ಖಂಡಿತ, ಒಂದು ನಿಮಿಷ ಕೊಡಿ. ಯಾವುದು ಸಿಗುತ್ತದೆ ಎಂದು ನೋಡಿ ಹೇಳುತ್ತೇನೆ.'),
    { listen: false, show: L('Ji zaroor, bas ek minute… dekh kar batati hoon.', 'Sure, just a minute… checking.', 'ಖಂಡಿತ, ಒಂದು ನಿಮಿಷ… ನೋಡುತ್ತಿದ್ದೇನೆ.') });
  const filler = setTimeout(() => {
    if (S.stage === 'searching') say(L('Bas thoda sa aur. Alag alag dukaanon ke daam mila rahi hoon.', 'Just a little more. I am comparing prices across shops.', 'ಇನ್ನು ಸ್ವಲ್ಪ. ಬೇರೆ ಬೇರೆ ಅಂಗಡಿಗಳ ಬೆಲೆ ಹೋಲಿಸುತ್ತಿದ್ದೇನೆ.'),
      { listen: false, show: L('Bas thoda sa aur… daam mila rahi hoon.', 'A little more… comparing prices.', 'ಇನ್ನು ಸ್ವಲ್ಪ… ಬೆಲೆ ಹೋಲಿಸುತ್ತಿದ್ದೇನೆ.') });
  }, 7000);
  const res = await web;
  clearTimeout(filler);
  await wait(Math.max(400, 3000 - (Date.now() - t0)));
  body.classList.remove('thinking');
  if (S.stage !== 'searching') return;
  if (res?.options?.length) return showOptions(fromWeb(res));
  if (S.cat.options?.length) { S.best = null; return showOptions(B.withinBudget(S.cat, S.budget)); }
  S.stage = 'ask'; panel('');
  return say(L(`Maaf kijiye, abhi ${S.cat.name} ke daam nahi mil paaye. Thodi der baad phir koshish kijiye, ya kuch aur boliye.`,
    `Sorry, I could not find prices for ${cname(S.cat)} right now. Please try again in a while, or ask for something else.`,
    `ಕ್ಷಮಿಸಿ, ಈಗ ${cname(S.cat)} ಬೆಲೆ ಸಿಗಲಿಲ್ಲ. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ, ಅಥವಾ ಬೇರೆ ಏನಾದರೂ ಹೇಳಿ.`));
}
const kaKi = () => (S.cat.id === 'pen' ? 'ka' : 'ki'); // "pack" is masculine
// "Lekhni ki 100 page wali" / "the Lekhni 100-page one"
const oname = (o) => (I.isHindi() || o.ai || o.shop ? o.nameSay || B.optionName(S.cat, o)
  : o.pages ? L('', `the ${o.brand} ${o.pages} page one`, `${o.brand} ${o.pages} ಪುಟದ್ದು`) : o.count ? L('', `the ${o.brand} pack of ${o.count}`, `${o.brand} ${o.count} ಪೆನ್ ಪ್ಯಾಕ್`)
    : o.grams ? L('', `the ${o.brand} ${o.grams} gram one`, `${o.brand} ${o.grams} ಗ್ರಾಂ`) : o.brand);
const priceSay = (o) => L(`${o.price} rupaye ${o.ai || o.shop ? 'mein' : kaKi()}`, `for ${o.price} rupees`, `${o.price} ರೂಪಾಯಿ`);
const bestOpt = () => S.best || B.bestOf(S.options);
const inBudget = (o) => !S.budget || S.budget.any || S.budget.cheap || (o.price >= (S.budget.min ?? 0) - 5 && o.price <= (S.budget.max ?? Infinity) + 5);
function showOptions(opts) {
  S.options = opts;
  S.stage = 'options'; S.fails = 0;
  renderOptions();
  const parts = S.options.map(o => `${oname(o)}, ${priceSay(o)}`);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join('. ')}. ${cap(andW())} ${parts[parts.length - 1]}.` : `${parts[0]}.`;
  const lead = S.options.every(inBudget) ? L('Mil gayi!', 'Found them!', 'ಸಿಕ್ಕಿತು!') : L('Aapke budget mein theek wali nahi mili. Sabse paas ye hain:', 'Nothing good fits your budget. These are the closest:', 'ನಿಮ್ಮ ಬಜೆಟ್‌ನಲ್ಲಿ ಸರಿಯಾದದ್ದು ಸಿಗಲಿಲ್ಲ. ಹತ್ತಿರದವು ಇವು:');
  const found = S.options.length > 1 ? L(`${S.options.length} vikalp mile.`, `Found ${S.options.length} options.`, `${S.options.length} ಆಯ್ಕೆಗಳು ಸಿಕ್ಕಿವೆ.`) : L('Ek achha vikalp mila.', 'Found one good option.', 'ಒಂದು ಒಳ್ಳೆಯ ಆಯ್ಕೆ ಸಿಕ್ಕಿದೆ.');
  const which = L('Kaunsi chahiye?', 'Which one would you like?', 'ಯಾವುದು ಬೇಕು?');
  say(`${lead} ${L('Humare paas', 'We have:', 'ನಮ್ಮಲ್ಲಿ:')} ${list} ${which} ${L('Kuch poochhna ho to poochhiye.', 'Ask me anything you want.', 'ಏನಾದರೂ ಕೇಳಬೇಕಿದ್ದರೆ ಕೇಳಿ.')}`, { show: `${S.options.every(inBudget) ? found : lead} ${which}` });
}

/* =================== 3. advice and choosing =================== */
function optionsHear(u) {
  switch (u.type) {
    case 'askQuality': return advise(u.option);
    case 'pictures': return advise(u.option);
    case 'choose': return choose(u.option, u.how);
    case 'how': return say(L("Zaroor. Pehle bataiye, kaunsi wali? Uska daam boliye, jaise '50 wali', ya us par dabaiye.", "Sure. First tell me which one. Say its price, like 'the 50 one', or tap it.", "ಖಂಡಿತ. ಮೊದಲು ಯಾವುದು ಎಂದು ಹೇಳಿ. ಅದರ ಬೆಲೆ ಹೇಳಿ, ಉದಾಹರಣೆಗೆ '50 ರದ್ದು', ಅಥವಾ ಅದರ ಮೇಲೆ ಒತ್ತಿ."));
    case 'want': return want(u.category, u.budget, u.item, u.qty);
    case 'budget': return search(u.budget);
    case 'yes': return S.cat.shops ? choose(bestOpt(), true) : say(L("Kaunsi wali? Uska daam boliye, jaise '50 wali', ya us par dabaiye.", "Which one? Say its price, like 'the 50 one', or tap it.", "ಯಾವುದು? ಅದರ ಬೆಲೆ ಹೇಳಿ, ಉದಾಹರಣೆಗೆ '50 ರದ್ದು', ಅಥವಾ ಅದರ ಮೇಲೆ ಒತ್ತಿ."));
    case 'back': return want(S.cat);
    case 'no': case 'quit': return endChat();
    default: return miss();
  }
}
function reason(best, other) {
  if (S.cat.shops) {
    return L(`Teeno dukaanon par ek jaise ${S.item.name} milte hain, farak sirf daam aur time ka hai. ${best.brand} sabse sasti hai, ${best.price} rupaye, aur ${best.eta} mein pahunchati hai. Meri salah hai ${best.brand} se mangwaiye.`,
      `All three shops sell the same ${iname(S.item)}; only the price and the time differ. ${best.brand} is the cheapest, ${best.price} rupees, and delivers ${best.etaSay}. My advice: order from ${best.brand}.`,
      `ಮೂರೂ ಅಂಗಡಿಗಳಲ್ಲಿ ಒಂದೇ ರೀತಿಯ ${iname(S.item)} ಸಿಗುತ್ತದೆ, ವ್ಯತ್ಯಾಸ ಬೆಲೆ ಮತ್ತು ಸಮಯದಲ್ಲಿ ಮಾತ್ರ. ${best.brand} ಅತಿ ಅಗ್ಗ, ${best.price} ರೂಪಾಯಿ, ${best.etaSay} ತಲುಪಿಸುತ್ತದೆ. ನನ್ನ ಸಲಹೆ: ${best.brand} ನಿಂದ ತರಿಸಿ.`);
  }
  if (S.cat.id === 'notebook' && best.gsm) {
    const plus = other.pages > best.pages ? L('mein page zyada hain', 'has more pages', 'ಯಲ್ಲಿ ಪುಟಗಳು ಹೆಚ್ಚು') : other.price < best.price ? L('thodi sasti hai', 'is a little cheaper', 'ಸ್ವಲ್ಪ ಅಗ್ಗ') : L('bhi theek hai', 'is also fine', 'ಕೂಡ ಪರವಾಗಿಲ್ಲ');
    return L(`Dono alag alag company ki hain. ${best.brand} ki ${best.pages} page wali ka kaagaz mota hai, syahi peeche nahi aati, aur log ise 5 mein se ${best.rating} star dete hain. ${other.brand} wali ${plus}, par kaagaz patla hai. Achhi quality chahiye to ${best.pages} page wali lijiye.`,
      `They are from different companies. The ${best.brand} ${best.pages} page one has thick paper, the ink does not show through, and people give it ${best.rating} stars out of 5. The ${other.brand} one ${plus}, but its paper is thin. For good quality, take the ${best.pages} page one.`,
      `ಎರಡೂ ಬೇರೆ ಬೇರೆ ಕಂಪನಿಯವು. ${best.brand} ${best.pages} ಪುಟದ ನೋಟ್‌ಬುಕ್ ಕಾಗದ ದಪ್ಪ, ಶಾಯಿ ಹಿಂದೆ ಕಾಣುವುದಿಲ್ಲ, ಜನರು 5 ರಲ್ಲಿ ${best.rating} ಸ್ಟಾರ್ ಕೊಡುತ್ತಾರೆ. ${other.brand} ನೋಟ್‌ಬುಕ್${plus}, ಆದರೆ ಕಾಗದ ತೆಳ್ಳಗಿದೆ. ಒಳ್ಳೆಯ ಗುಣಮಟ್ಟ ಬೇಕಾದರೆ ${best.pages} ಪುಟದ್ದು ತೆಗೆದುಕೊಳ್ಳಿ.`);
  }
  return L(`Log ${best.brand} wali ko 5 mein se ${best.rating} star dete hain, aur ${other.brand} wali ko ${other.rating}. ${best.paper}. Meri salah hai ${best.brand} wali lijiye.`,
    `People give ${best.brand} ${best.rating} stars out of 5, and ${other.brand} ${other.rating}. My advice: take the ${best.brand} one.`,
    `ಜನರು ${best.brand} ಗೆ 5 ರಲ್ಲಿ ${best.rating} ಸ್ಟಾರ್ ಕೊಡುತ್ತಾರೆ, ${other.brand} ಗೆ ${other.rating}. ನನ್ನ ಸಲಹೆ: ${best.brand} ತೆಗೆದುಕೊಳ್ಳಿ.`);
}
function advise(ref) {
  const best = bestOpt();
  const other = S.options.find(o => o !== best) || best;
  S.advised = true;
  if (S.cat.shops) renderShopTable(); else renderCompare();
  const lead = S.cat.shops ? L('Ji.', 'Sure.', 'ಸರಿ.') : !ref ? L('Meri salah suniye.', 'Here is my advice.', 'ನನ್ನ ಸಲಹೆ ಕೇಳಿ.') : ref === best ? L('Ji, bilkul sahi kaha.', 'Yes, you are quite right.', 'ಹೌದು, ನೀವು ಸರಿಯಾಗಿ ಹೇಳಿದಿರಿ.')
    : L(`Sach kahun to quality mein ${best.brand} wali behtar hai.`, `To be honest, ${best.brand} is better in quality.`, `ನಿಜ ಹೇಳಬೇಕೆಂದರೆ, ಗುಣಮಟ್ಟದಲ್ಲಿ ${best.brand} ಉತ್ತಮ.`);
  const short = S.cat.shops ? L(`Meri salah: ${best.brand}, ₹${best.price}, ${best.eta} mein.`, `My advice: ${best.brand}, ₹${best.price}, ${best.etaSay}.`, `ನನ್ನ ಸಲಹೆ: ${best.brand}, ₹${best.price}, ${best.etaSay}.`)
    : `${ref ? lead : ''} ${L('Meri salah', 'My advice', 'ನನ್ನ ಸಲಹೆ')}: ${oname(best)}.${I.isHindi() ? ` ${best.paper}.` : ''}`.trim();
  const tail = S.cat.shops ? L(`Kya main ${best.brand} kholoon?`, `Shall I open ${best.brand}?`, `${best.brand} ತೆರೆಯಲೇ?`) : L('Main aapko dono ki tasveer dikha rahi hoon.', 'I am showing you pictures of both.', 'ಎರಡರ ಚಿತ್ರಗಳನ್ನೂ ತೋರಿಸುತ್ತಿದ್ದೇನೆ.');
  say(`${lead} ${reason(best, other)} ${tail}`, { show: short });
}
function choose(o, how) {
  S.chosen = o;
  const name = `${oname(o)}, ${priceSay(o)}`;
  const stepByStep = L('Main aapko step by step le chalti hoon.', 'I will take you through it step by step.', 'ನಾನು ನಿಮಗೆ ಹಂತ ಹಂತವಾಗಿ ತೋರಿಸುತ್ತೇನೆ.');
  if (how) return startGuide(`${L('Ji zaroor.', 'Sure.', 'ಖಂಡಿತ.')} ${cap(name)}. ${stepByStep}`);
  S.stage = 'confirm';
  if (S.cat.shops) renderShopTable(); else renderOptions();
  return say(`${cap(name)}. ${L('Kya main ise order karne mein aapki madad karoon?', 'Shall I help you order it?', 'ಇದನ್ನು ಆರ್ಡರ್ ಮಾಡಲು ಸಹಾಯ ಮಾಡಲೇ?')}`);
}
function confirmHear(u) {
  if (u.type === 'yes') return startGuide(`${L('Ji zaroor.', 'Sure.', 'ಖಂಡಿತ.')} ${L('Main aapko step by step le chalti hoon.', 'I will take you through it step by step.', 'ನಾನು ನಿಮಗೆ ಹಂತ ಹಂತವಾಗಿ ತೋರಿಸುತ್ತೇನೆ.')}`);
  if (u.type === 'no') { S.stage = 'options'; S.chosen = null; renderOptions(); return say(L('Theek hai. Koi aur dekhiye, ya kuch poochhiye.', 'Okay. Look at another one, or ask me something.', 'ಸರಿ. ಬೇರೆಯದನ್ನು ನೋಡಿ, ಅಥವಾ ಏನಾದರೂ ಕೇಳಿ.')); }
  if (u.type === 'want') return want(u.category, u.budget, u.item, u.qty);
  return again(L('Ji?', 'Yes?', 'ಹೇಳಿ?'));
}
function endChat() {
  S.stage = 'ask'; renderSuggest();
  return say(L('Theek hai. Kuch aur chahiye to mic dabaiye.', 'Okay. Tap the mic if you need anything else.', 'ಸರಿ. ಇನ್ನೇನಾದರೂ ಬೇಕಿದ್ದರೆ ಮೈಕ್ ಒತ್ತಿ.'), { listen: false });
}

/* =================== video call: the same guide, a different app =================== */
// Proof that Bas Bolo is not a shopping app: it walks with you in any app.
function callFlow(person) {
  S.task = 'call'; S.fails = 0;
  if (!person) { S.stage = 'who'; renderPeople(); return say(`${L('Zaroor.', 'Sure.', 'ಖಂಡಿತ.')} ${question()}`); }
  S.person = person;
  return startGuide(L(`Zaroor, ${person.name} se video call karte hain. Main aapko step by step le chalti hoon.`, `Sure, let us video call ${person.name}. I will take you through it step by step.`,
    `ಖಂಡಿತ, ${person.name} ಅವರಿಗೆ ವಿಡಿಯೋ ಕಾಲ್ ಮಾಡೋಣ. ನಾನು ನಿಮಗೆ ಹಂತ ಹಂತವಾಗಿ ತೋರಿಸುತ್ತೇನೆ.`));
}

/* =================== 4. walk with them inside another app =================== */
const STEPS = {
  cContact: { app: 'chat', view: 'list', target: () => `#ct-${S.person.id}`, say: () => L(`Ye Baat-Cheet app hai. Isme ${S.person.name} ka naam dhoondhiye, aur us par dabaiye.`,
    `This is the Baat-Cheet app. Find ${S.person.name}'s name here, and tap it.`, `ಇದು Baat-Cheet ಆ್ಯಪ್. ಇದರಲ್ಲಿ ${S.person.name} ಅವರ ಹೆಸರು ಹುಡುಕಿ, ಅದರ ಮೇಲೆ ಒತ್ತಿ.`) },
  cCam: { app: 'chat', view: 'chat', target: () => '#chCam', say: () => L('Ab upar right mein camera wala button dabaiye. Phone wala nahi, camera wala.',
    'Now tap the camera button at the top right. Not the phone one, the camera one.', 'ಈಗ ಮೇಲೆ ಬಲಭಾಗದಲ್ಲಿರುವ ಕ್ಯಾಮೆರಾ ಬಟನ್ ಒತ್ತಿ. ಫೋನ್ ಬಟನ್ ಅಲ್ಲ, ಕ್ಯಾಮೆರಾ ಬಟನ್.') },
  cCall: { app: 'chat', view: 'call', target: () => '#chEnd', say: () => L(`${S.person.name} ko video call ja rahi hai. Baat khatam ho jaaye, to neeche laal button dabaiye.`,
    `The video call to ${S.person.name} is going through. When you finish talking, tap the red button below.`, `${S.person.name} ಅವರಿಗೆ ವಿಡಿಯೋ ಕಾಲ್ ಹೋಗುತ್ತಿದೆ. ಮಾತು ಮುಗಿದ ಮೇಲೆ ಕೆಳಗಿನ ಕೆಂಪು ಬಟನ್ ಒತ್ತಿ.`) },
  search: { view: 'home', target: () => '#bzSearch', say: () => L('Aapko upar search ka dabba dikh raha hai? Us par dabaiye.', 'Can you see the search box at the top? Tap it.', 'ಮೇಲೆ ಸರ್ಚ್ ಬಾಕ್ಸ್ ಕಾಣುತ್ತಿದೆಯೇ? ಅದರ ಮೇಲೆ ಒತ್ತಿ.') },
  result: { view: 'search', target: () => `#res-${S.chosen.id}`, say: () => L(`Maine ${query()} likh diya hai. Ab ${S.chosen.shop ? `${N.lineText({ item: S.item, qty: S.qty })} wale dabbe` : `${S.chosen.brand} wali ${S.cat.name}`} par dabaiye.`,
    `I have typed ${query()}. Now tap the ${S.chosen.shop ? iname(S.item) : `${S.chosen.brand} ${cname(S.cat)}`} box.`,
    `ನಾನು ${query()} ಎಂದು ಬರೆದಿದ್ದೇನೆ. ಈಗ ${S.chosen.shop ? iname(S.item) : `${S.chosen.brand} ${cname(S.cat)}`} ಡಬ್ಬದ ಮೇಲೆ ಒತ್ತಿ.`) },
  add: { view: 'product', target: () => '#bzAdd', say: () => L(`${S.chosen.shop ? '' : `Ye rahi aapki ${S.cat.name}. `}Neeche 'Cart mein daalein' ka button hai, us par dabaiye.`,
    `${S.chosen.shop ? '' : `Here is your ${cname(S.cat)}. `}There is an '${BZ().add}' button below. Tap it.`, `${S.chosen.shop ? '' : `ಇದೋ ನಿಮ್ಮ ${cname(S.cat)}. `}ಕೆಳಗೆ '${BZ().add}' ಬಟನ್ ಇದೆ, ಅದರ ಮೇಲೆ ಒತ್ತಿ.`) },
  gocart: { view: 'product', target: () => '#bzGoCart', say: () => L("Cart mein daal diya! Ab neeche 'Cart dekhein' dabaiye.", `Added to the cart! Now tap '${BZ().go}' below.`, `ಕಾರ್ಟ್‌ಗೆ ಸೇರಿಸಲಾಗಿದೆ! ಈಗ ಕೆಳಗೆ '${BZ().go}' ಒತ್ತಿ.`) },
  checkout: { view: 'cart', target: () => '#bzCheckout', say: () => L(`Yahan kul daam dikh raha hai, ${S.chosen.price} rupaye. Ab 'Aage badhein' dabaiye.`,
    `Here you can see the total, ${S.chosen.price} rupees. Now tap '${BZ().next}'.`, `ಇಲ್ಲಿ ಒಟ್ಟು ಬೆಲೆ ಕಾಣುತ್ತಿದೆ, ${S.chosen.price} ರೂಪಾಯಿ. ಈಗ '${BZ().next}' ಒತ್ತಿ.`) },
};
const query = () => (S.chosen?.shop ? (I.isHindi() ? S.item.name : RS.SHOP_TERM[S.item.id] || S.item.name) : S.cat.search);
const appName = () => (S.task === 'call' ? 'Baat-Cheet' : S.chosen?.shop ? S.chosen.brand : 'Bazaar');
const PREV = { cCam: 'cContact', result: 'search', add: 'result', gocart: 'result', checkout: 'gocart' };
const target = () => (STEPS[S.step] ? $(STEPS[S.step].target()) : null);
const PRAISE = () => L(['Badhiya!', 'Shabaash!', 'Bilkul sahi!'], ['Great!', 'Well done!', 'Perfect!'], ['ಚೆನ್ನಾಗಿದೆ!', 'ಶಭಾಷ್!', 'ಸರಿಯಾಗಿದೆ!']);
const nextPraise = () => PRAISE()[S.praiseIdx++ % 3];

async function startGuide(lead) {
  S.stage = 'opening'; S.step = null;
  if (S.task === 'call') renderHandoff(); else renderOptions();
  await say(`${lead} ${L(`Main ${appName()} app kholti hoon.`, `I will open the ${appName()} app.`, `${appName()} ಆ್ಯಪ್ ತೆರೆಯುತ್ತೇನೆ.`)}`, { listen: false });
  renderHandoff();
  await wait(700);
  openApp();
  await wait(800);
  S.stage = 'guide';
  Voice.prefetch(I.isHindi() ? GUIDE_LINES : []);
  step(S.task === 'call' ? 'cContact' : 'search');
}
function openApp() {
  interrupt();
  S.mode = 'app'; body.dataset.mode = 'app'; body.dataset.app = S.task === 'call' ? 'chat' : 'shop';
  $('#float').hidden = false; $('#floatHeard').hidden = true; $('#floatText').textContent = '';
  $('#showMe').hidden = !S.showMeOn;
  if (S.task === 'call') { renderContacts(); setChat('list'); return; }
  $('#bzLogo').innerHTML = `${esc(appName().toLowerCase())}<i>.</i>`;
  renderBzHome(); renderResults(false); setBz('home');
  $('#bzAdd').hidden = false; $('#bzGoCart').hidden = true; $('#bzCartBadge').hidden = true; $('#bzQuery').textContent = '';
  $('#float').hidden = false; $('#floatHeard').hidden = true; $('#floatText').textContent = '';
  $('#showMe').hidden = !S.showMeOn;
}
function closeApp() {
  interrupt();
  S.mode = 'assistant'; body.dataset.mode = 'assistant';
  $('#float').hidden = true; hideSpot();
  showHeard('');
  renderDone();
  S.stage = 'ask'; S.fails = 0; S.step = null;
  say(S.task === 'call' ? L('Aapne khud video call kar li, shabaash! Aur kuch madad karoon?', 'You made the video call yourself, well done! Can I help with anything else?', 'ನೀವೇ ವಿಡಿಯೋ ಕಾಲ್ ಮಾಡಿದಿರಿ, ಶಭಾಷ್! ಇನ್ನೇನಾದರೂ ಸಹಾಯ ಮಾಡಲೇ?')
    : L('Aap khud order ke aakhri kadam tak pahunch gaye, shabaash! Aur kuch madad karoon?', 'You reached the last step of the order yourself, well done! Can I help with anything else?', 'ನೀವೇ ಆರ್ಡರ್‌ನ ಕೊನೆಯ ಹಂತ ತಲುಪಿದಿರಿ, ಶಭಾಷ್! ಇನ್ನೇನಾದರೂ ಸಹಾಯ ಮಾಡಲೇ?'));
}
function step(id, prefix = '') {
  S.step = id; S.hl = false;
  hideSpot(); showHeard('');
  if (STEPS[id].app === 'chat') setChat(STEPS[id].view); else setBz(STEPS[id].view);
  placeFloat(target());
  const b = $('#showMe'); b.hidden = !S.showMeOn; b.classList.remove('nudge');
  return say(`${prefix} ${STEPS[id].say()}`);
}
async function advance() {
  clearTimeout(S.idleTimer);
  const id = S.step;
  const praise = S.hl ? L('Shabaash!', 'Well done!', 'ಶಭಾಷ್!') : nextPraise();
  if (!S.hl) S.selfTaps++;
  hideSpot(); S.hl = false;
  switch (id) {
    case 'cContact': renderChat(); return step('cCam', praise);
    case 'cCam': startCallScreen(); return step('cCall', praise);
    case 'cCall': return finishCall();
    case 'search': {
      S.step = 'typing'; setBz('search'); renderResults(false);
      await Promise.all([say(L('Main aapke liye likh deti hoon.', 'I will type it for you.', 'ನಿಮಗಾಗಿ ನಾನು ಬರೆಯುತ್ತೇನೆ.'), { listen: false }), typeQuery(query())]);
      renderResults(true);
      await wait(350);
      return step('result', praise);
    }
    case 'result': renderProduct(S.chosen); return step('add', praise);
    case 'add': addToCart(); return step('gocart');
    case 'gocart': renderCart(); return step('checkout', praise);
    case 'checkout': renderCheckout(); return finish();
  }
}
async function finish() {
  S.step = null; S.stage = 'done'; hideSpot();
  if (S.item) histAdd({ kind: 'sabzi', title: N.lineText({ item: S.item, qty: S.qty }), sub: S.chosen?.brand || '', say: `${N.lineText({ item: S.item, qty: S.qty })} chahiye` });
  else if (S.cat) histAdd({ kind: 'shop', title: S.chosen?.title || cap(S.cat.name), sub: appName(), say: `${S.cat.name} chahiye` });
  $('#showMe').hidden = true;
  setBz('checkout'); placeFloat(null);
  if (S.queue.length) return continueQueue(L('Bahut badhiya! Payment aap baad mein khud chuniyega.', 'Very good! You can choose the payment yourself later.', 'ತುಂಬಾ ಚೆನ್ನಾಗಿದೆ! ಪೇಮೆಂಟ್ ಅನ್ನು ನಂತರ ನೀವೇ ಆರಿಸಿ.'));
  await say(L("Bahut badhiya! Aap order ke aakhri kadam tak khud pahunch gaye. Ab sirf paise dene ka kadam bacha hai. Woh aap khud chuniye, Cash on Delivery ya UPI. Main PIN ya OTP kabhi nahi poochungi. Wapas jaane ke liye mujhe dabaiye.",
    'Very good! You reached the last step of the order yourself. Only the payment is left. Choose it yourself, Cash on Delivery or UPI. I will never ask for a PIN or OTP. Tap me to go back.',
    'ತುಂಬಾ ಚೆನ್ನಾಗಿದೆ! ನೀವೇ ಆರ್ಡರ್‌ನ ಕೊನೆಯ ಹಂತ ತಲುಪಿದಿರಿ. ಈಗ ಹಣ ಕೊಡುವ ಹಂತ ಮಾತ್ರ ಉಳಿದಿದೆ. ಅದನ್ನು ನೀವೇ ಆರಿಸಿ, Cash on Delivery ಅಥವಾ UPI. ನಾನು ಎಂದಿಗೂ PIN ಅಥವಾ OTP ಕೇಳುವುದಿಲ್ಲ. ಹಿಂದೆ ಹೋಗಲು ನನ್ನನ್ನು ಒತ್ತಿ.'),
    { listen: false, show: L('Bahut badhiya! Ab sirf payment bacha hai, woh aap khud chuniye. Main PIN ya OTP kabhi nahi poochungi.', 'Very good! Only the payment is left; choose it yourself. I will never ask for a PIN or OTP.', 'ತುಂಬಾ ಚೆನ್ನಾಗಿದೆ! ಪೇಮೆಂಟ್ ಮಾತ್ರ ಉಳಿದಿದೆ, ನೀವೇ ಆರಿಸಿ. ನಾನು ಎಂದಿಗೂ PIN ಅಥವಾ OTP ಕೇಳುವುದಿಲ್ಲ.') });
}
async function finishCall() {
  clearInterval(S.callTimer);
  if (S.person) histAdd({ kind: 'call', title: `${S.person.name} ko video call`, sub: 'Baat-Cheet', say: `${S.person.name} ko video call karni hai` });
  S.step = null; S.stage = 'done'; hideSpot();
  $('#showMe').hidden = true;
  setChat('list'); placeFloat(null);
  if (S.queue.length) return continueQueue(L('Call khatam, shabaash!', 'Call over, well done!', 'ಕಾಲ್ ಮುಗಿಯಿತು, ಶಭಾಷ್!'));
  await say(L("Call khatam. Aapne khud video call kar li, shabaash! Agli baar bas boliye, 'Raju ko video call'. Wapas jaane ke liye mujhe dabaiye.",
    "Call over. You made the video call yourself, well done! Next time just say, 'video call Raju'. Tap me to go back.",
    "ಕಾಲ್ ಮುಗಿಯಿತು. ನೀವೇ ವಿಡಿಯೋ ಕಾಲ್ ಮಾಡಿದಿರಿ, ಶಭಾಷ್! ಮುಂದಿನ ಸಲ 'ರಾಜುಗೆ ವಿಡಿಯೋ ಕಾಲ್ ಮಾಡಿ' ಎಂದು ಹೇಳಿ. ಹಿಂದೆ ಹೋಗಲು ನನ್ನನ್ನು ಒತ್ತಿ."),
    { listen: false, show: L('Call khatam. Aapne khud video call kar li, shabaash!', 'Call over. You made the video call yourself, well done!', 'ಕಾಲ್ ಮುಗಿಯಿತು. ನೀವೇ ವಿಡಿಯೋ ಕಾಲ್ ಮಾಡಿದಿರಿ, ಶಭಾಷ್!') });
}
function guideHear(u) {
  switch (u.type) {
    case 'repeat': case 'stuck': case 'frustration': return stuck();
    case 'show': return showMeAction();
    case 'confirmQ': return S.hl ? say(L('Haan haan, wahi! Us par dabaiye.', 'Yes, that one! Tap it.', 'ಹೌದು ಹೌದು, ಅದೇ! ಅದರ ಮೇಲೆ ಒತ್ತಿ.')) : showMeAction();
    case 'did': return S.hl ? say(L('Abhi dabaa nahi lagta. Peele gole ke andar ek baar halke se dabaiye.', 'It does not look pressed yet. Tap gently once inside the yellow circle.', 'ಇನ್ನೂ ಒತ್ತಿದಂತೆ ಕಾಣುತ್ತಿಲ್ಲ. ಹಳದಿ ವೃತ್ತದ ಒಳಗೆ ಒಮ್ಮೆ ನಿಧಾನವಾಗಿ ಒತ್ತಿ.')) : stuck();
    case 'doIt': return S.showMeOn ? highlight(L('Ye button aap khud dabaiye, taaki agli baar yaad rahe. Main dikha deti hoon.', 'Please press this button yourself, so you remember it next time. I will show you where.', 'ಈ ಬಟನ್ ಅನ್ನು ನೀವೇ ಒತ್ತಿ, ಮುಂದಿನ ಸಲ ನೆನಪಿರುತ್ತದೆ. ನಾನು ತೋರಿಸುತ್ತೇನೆ.')) : stuck();
    case 'back': return goBackStep();
    case 'yes': return S.hl ? say(L('Ji, peele gole wale button par dabaiye.', 'Yes, tap the button in the yellow circle.', 'ಹೌದು, ಹಳದಿ ವೃತ್ತದಲ್ಲಿರುವ ಬಟನ್ ಒತ್ತಿ.')) : again(L('Ji.', 'Yes.', 'ಸರಿ.'));
    case 'no': return again(L('Koi baat nahi.', 'No problem.', 'ಪರವಾಗಿಲ್ಲ.'));
    default: return again(L('Maaf kijiye, theek se sun nahi paayi.', 'Sorry, I did not hear that properly.', 'ಕ್ಷಮಿಸಿ, ಸರಿಯಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ.'));
  }
}
function goBackStep() {
  const prev = PREV[S.step];
  if (!prev) return again(L('Ye pehla hi kadam hai.', 'This is the first step.', 'ಇದೇ ಮೊದಲ ಹಂತ.'));
  return step(prev, L('Theek hai, ek kadam peeche.', 'Okay, one step back.', 'ಸರಿ, ಒಂದು ಹಂತ ಹಿಂದೆ.'));
}
function armIdle() {
  clearTimeout(S.idleTimer);
  const st = S.step;
  S.idleTimer = setTimeout(() => {
    if (S.stage === 'guide' && S.step === st && !S.hl && !S.permOpen) stuck();
  }, 9000);
}
// The person is stuck: switch on "Screen dikhao", or point at it.
function stuck() {
  S.helped++;
  if (!S.showMeOn) return activateShowMe();
  if (!S.hl) { $('#showMe').classList.add('nudge'); return say(L("Koi baat nahi. 'Screen dikhao' wala peela button dabaiye, main dikhati hoon.", `No problem. Tap the yellow '${SHOW_ME()}' button and I will show you.`, `ಪರವಾಗಿಲ್ಲ. ಹಳದಿ '${SHOW_ME()}' ಬಟನ್ ಒತ್ತಿ, ನಾನು ತೋರಿಸುತ್ತೇನೆ.`)); }
  return say(L('Koi baat nahi. Peele gole ke andar wale button par dabaiye.', 'No problem. Tap the button inside the yellow circle.', 'ಪರವಾಗಿಲ್ಲ. ಹಳದಿ ವೃತ್ತದ ಒಳಗಿನ ಬಟನ್ ಒತ್ತಿ.'), { rate: 0.7 });
}
async function activateShowMe() {
  S.permOpen = true;
  await say(L("Theek hai, main 'Screen dikhao' button chalu karti hoon.", `Okay, I will turn on the '${SHOW_ME()}' button.`, `ಸರಿ, '${SHOW_ME()}' ಬಟನ್ ಆನ್ ಮಾಡುತ್ತೇನೆ.`), { listen: false });
  if (!S.permOpen) return;
  $('#permSwitch').classList.remove('on');
  $('#perm').hidden = false;
  say(L("Iske liye mujhe doosre apps ke upar dikhne ki ijazat chahiye. 'Ijazat dein' dabaiye.", "For this I need permission to show over other apps. Tap 'Allow'.", "ಇದಕ್ಕಾಗಿ ಬೇರೆ ಆ್ಯಪ್‌ಗಳ ಮೇಲೆ ಕಾಣಿಸಿಕೊಳ್ಳಲು ಅನುಮತಿ ಬೇಕು. 'ಅನುಮತಿ ಕೊಡಿ' ಒತ್ತಿ."));
}
async function allowPerm() {
  interrupt();
  $('#permSwitch').classList.add('on');
  await wait(450);
  $('#perm').hidden = true; S.permOpen = false; S.showMeOn = true;
  const b = $('#showMe'); b.hidden = false; b.classList.add('nudge');
  say(L("Ho gaya! Ab aap jis bhi page par hon, wahan 'Screen dikhao' ka peela button dikhega. Abhi us par dabaiye.", `Done! Now on every page you will see the yellow '${SHOW_ME()}' button. Tap it now.`,
    `ಆಯ್ತು! ಈಗ ನೀವು ಯಾವ ಪುಟದಲ್ಲಿದ್ದರೂ ಹಳದಿ '${SHOW_ME()}' ಬಟನ್ ಕಾಣುತ್ತದೆ. ಈಗ ಅದನ್ನು ಒತ್ತಿ.`));
}
function denyPerm() {
  interrupt();
  $('#perm').hidden = true; S.permOpen = false;
  again(L('Koi baat nahi. Main bolkar batata rahungi.', 'No problem. I will keep telling you by voice.', 'ಪರವಾಗಿಲ್ಲ. ನಾನು ಮಾತಿನಲ್ಲೇ ಹೇಳುತ್ತಿರುತ್ತೇನೆ.'));
}
function showMeAction() {
  if (!S.showMeOn) return activateShowMe();
  return highlight();
}
function highlight(line) {
  const el = target();
  if (!el) return;
  S.hl = true; S.helped++;
  $('#showMe').classList.remove('nudge');
  el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  placeSpot(el); setTimeout(() => S.hl && placeSpot(el), 400);
  placeFloat(el);
  if (!line) line = S.firstHl ? L('Accha, aapko ek peele rang ka gola dikh raha hai? Uske andar wale button par dabaiye.', 'Okay, can you see a yellow circle? Tap the button inside it.', 'ಸರಿ, ಹಳದಿ ಬಣ್ಣದ ವೃತ್ತ ಕಾಣುತ್ತಿದೆಯೇ? ಅದರ ಒಳಗಿನ ಬಟನ್ ಒತ್ತಿ.')
    : IN_RING();
  S.firstHl = false;
  return say(line);
}
function wrongTap() {
  if (Date.now() - S.lastWrong < 2000 || S.permOpen) return;
  S.lastWrong = Date.now();
  interrupt();
  if (S.hl) return say(`${L('Ye nahi.', 'Not that one.', 'ಅದಲ್ಲ.')} ${IN_RING()}`);
  stuck();
}
const IN_RING = () => L('Peele gole ke andar wale button par dabaiye.', 'Tap the button inside the yellow circle.', 'ಹಳದಿ ವೃತ್ತದ ಒಳಗಿನ ಬಟನ್ ಒತ್ತಿ.');
const SHOW_ME = () => L('Screen dikhao', 'Show on screen', 'ಸ್ಕ್ರೀನ್ ತೋರಿಸಿ');

/* =================== 5. the real shops: compare Blinkit / Zepto / Instamart, then guide with the haldi ring =================== */
// Android app only. GuideService (an accessibility service) reads the shop's screen and draws the ring;
// we decide what to say and which button to ring. Rule 2: the person taps every button themselves.
// Rule 3: we stop before payment, and never look at a screen with a PIN/OTP/password box.
// Without the app, the service, a shop app or internet, the sample shops (Jhatpat etc.) are the backup.
const Shop = window.BasBoloShop || null;
// The haldi ring in the other app. Remembered for "Screen dikhao"; data-guiding shows that button on the bubble.
function ring(key) {
  S.ringKey = key || '';
  const on = !!key || R.on || C.on || M.on || E.on || F.on;
  if (on) body.dataset.guiding = '1'; else delete body.dataset.guiding;
  try { Shop?.ring?.(key || ''); } catch { /* app gone */ }
}
// "Screen dikhao" on the bubble: the ring again, and the step said again
function showMeReal() {
  if (!(R.on || C.on || M.on || E.on || F.on)) return;
  interrupt();
  if (S.ringKey) ring(S.ringKey);
  try { Shop?.refresh?.(); } catch { /* app gone */ }
  const look = L('Ye dekhiye.', 'Look here.', 'ಇಲ್ಲಿ ನೋಡಿ.');
  if (R.on && ['add', 'cart', 'checkout'].includes(R.phase)) return realRepeat(look);
  if (F.on) return foodRepeat(look);
  const line = S.lastSay || L('Main dekh rahi hoon.', 'I am looking.', 'ನೋಡುತ್ತಿದ್ದೇನೆ.');
  const here = L('Ye dekhiye, peela gola yahan hai.', 'Look, the yellow circle is here.', 'ನೋಡಿ, ಹಳದಿ ವೃತ್ತ ಇಲ್ಲಿದೆ.');
  return say(S.ringKey && !line.startsWith(here) ? `${here} ${line}` : line, { listen: false });
}
window.addEventListener('bb-showme', showMeReal);
const R = { on: false, phase: null, list: [], pick: null, spec: null, askedGuide: false, pending: null, app: null, results: {}, compare: [] };
let shopNow = null;
const APPS = { blinkit: 'Blinkit', zepto: 'Zepto', instamart: 'Instamart' };
const appLabel = (a) => APPS[a] || 'Blinkit';
const ADD_WORD = () => L({ blinkit: "'ADD' button", zepto: 'gulaabi plus button', instamart: "'ADD' button" },
  { blinkit: "'ADD' button", zepto: 'pink plus button', instamart: "'ADD' button" }, { blinkit: "'ADD' ಬಟನ್", zepto: 'ಗುಲಾಬಿ ಪ್ಲಸ್ ಬಟನ್', instamart: "'ADD' ಬಟನ್" });
const joinAnd = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} ${andW()} ${xs[xs.length - 1]}` : xs[0] || '');
function shopApps() {
  try { const st = JSON.parse(Shop.status()); return Object.keys(APPS).filter(a => st.apps?.[a]); } catch { return []; }
}
function realReady() {
  if (!IS_NATIVE || !Shop || !navigator.onLine) return 'no';
  let st = {};
  try { st = JSON.parse(Shop.status()); } catch { /* old app */ }
  if (!Object.keys(APPS).some(a => st.apps?.[a])) return 'no';
  if (st.guide) return 'yes';
  if (st.guideAvailable === false) return 'no'; // lite APK: no ring service, so the sample shops (never ask for it)
  return R.askedGuide ? 'no' : 'needGuide';
}
const sabziSpec = (item, qty) => ({
  id: item.id, emoji: item.emoji, label: lineT({ item, qty }), hiLabel: N.lineText({ item, qty }), query: RS.SHOP_TERM[item.id] || item.name,
  need: RS.needOf(item, qty), budget: null, fallback: () => compareShops(qty, true),
});
const catSpec = (cat, budget) => ({
  id: cat.id, emoji: cat.emoji, label: cname(cat), hiLabel: cat.name, query: RS.SHOP_TERM[cat.id] || cat.search,
  need: RS.needOf(null, 1), budget, fallback: () => search(budget, true),
});
const PHASE_HINT = () => L({
  comparing: 'Dukaanon mein asli daam dekh rahi hoon…', recommend: 'Haan boliye, ya kisi aur dukaan ka naam',
  opening: 'Dukaan khul rahi hai…', pick: 'Pehla ya doosra? Boliye, ya dabaiye.',
  add: 'Peele gole wale button par dabaiye', cart: "Ab 'View cart' dabaiye",
  login: 'Phone number aur OTP aap khud daaliye', done: 'Payment aap khud chuniye. PIN kabhi nahi.',
}, {
  comparing: 'Checking real prices in the shops…', recommend: 'Say yes, or the name of another shop',
  opening: 'The shop is opening…', pick: 'First or second? Say it, or tap.',
  add: 'Tap the button in the yellow circle', cart: "Now tap 'View cart'",
  login: 'Enter the phone number and OTP yourself', done: 'Choose the payment yourself. Never a PIN.',
}, {
  comparing: 'ಅಂಗಡಿಗಳಲ್ಲಿ ನಿಜವಾದ ಬೆಲೆ ನೋಡುತ್ತಿದ್ದೇನೆ…', recommend: 'ಹೌದು ಎಂದು ಹೇಳಿ, ಅಥವಾ ಬೇರೆ ಅಂಗಡಿಯ ಹೆಸರು',
  opening: 'ಅಂಗಡಿ ತೆರೆಯುತ್ತಿದೆ…', pick: 'ಮೊದಲನೆಯದು ಅಥವಾ ಎರಡನೆಯದು? ಹೇಳಿ, ಅಥವಾ ಒತ್ತಿ.',
  add: 'ಹಳದಿ ವೃತ್ತದ ಬಟನ್ ಒತ್ತಿ', cart: "ಈಗ 'View cart' ಒತ್ತಿ",
  login: 'ಫೋನ್ ನಂಬರ್ ಮತ್ತು OTP ನೀವೇ ಹಾಕಿ', done: 'ಪೇಮೆಂಟ್ ನೀವೇ ಆರಿಸಿ. PIN ಎಂದಿಗೂ ಇಲ್ಲ.',
});
const YOUR_LIST = () => L('Aapki list', 'Your list', 'ನಿಮ್ಮ ಪಟ್ಟಿ');
const CHEAPEST = () => L('Sabse sasta', 'Cheapest', 'ಅತಿ ಅಗ್ಗ');
// a real product's pack, said in their language
const packT = (o) => (I.isHindi() || !o.pack ? o.packText : o.pack.kind === 'piece'
  ? L('', `${o.pack.packs} pieces, about ${o.pack.grams} grams`, `${o.pack.packs} ಪೀಸ್, ಸುಮಾರು ${o.pack.grams} ಗ್ರಾಂ`)
  : o.pack.packs > 1 ? L('', `${o.pack.packs} packets of ${I.sizeSay(o.size, RS.sizeSay)}`, `${I.sizeSay(o.size, RS.sizeSay)} ನ ${o.pack.packs} ಪ್ಯಾಕೆಟ್`) : I.sizeSay(o.size, RS.sizeSay));
function renderReal() {
  const sp = R.spec;
  const head = `<div class="shop-head"><span class="want-ic">${esc(sp.emoji || '🛒')}</span><span><small>${YOUR_LIST()}</small><b>${esc(cap(sp.label))}</b></span></div>`;
  if (R.phase === 'comparing' || R.phase === 'recommend') {
    const best = R.compare[0]?.app;
    const rows = Object.keys(R.results).concat(R.phase === 'comparing' && R.app && !(R.app in R.results) ? [R.app] : []).map((a) => {
      const l = R.results[a];
      const o = l?.[0];
      const state = !(a in R.results) ? L('dekh rahi hoon…', 'checking…', 'ನೋಡುತ್ತಿದ್ದೇನೆ…') : o ? `${o.say} · ${packT(o)}` : L('nahi mila', 'not found', 'ಸಿಗಲಿಲ್ಲ');
      return `<button class="shoprow${a === best ? ' best' : ''}" data-shop="${a}"><span class="mono" style="background:#1F2A6B14;color:#1F2A6B">${esc(appLabel(a)[0])}</span>
        <span class="nm">${esc(appLabel(a))}<small>${esc(state)}</small></span>${a === best ? `<span class="tag">${CHEAPEST()}</span>` : ''}<span class="amt">${o ? `₹${o.total}` : ''}</span></button>`;
    }).join('');
    return panel(`${head}<p class="opt-label">${L('Asli daam', 'Real prices', 'ನಿಜವಾದ ಬೆಲೆ')} · ${esc(joinAnd(shopApps().map(appLabel)))}</p>${rows}<p class="hint">${esc(PHASE_HINT()[R.phase] || '')}</p>`);
  }
  const rows = R.list.map((o, i) => `<button class="shoprow${i === 0 ? ' best' : ''}${o === R.pick ? ' chosen' : ''}" data-real="${i}">
      <span class="mono" style="background:#F2B7051f;color:#7A5B00">${i + 1}</span>
      <span class="nm">${esc(o.say)}<small>${esc(packT(o))}</small></span>
      ${i === 0 ? `<span class="tag">${CHEAPEST()}</span>` : ''}<span class="amt">₹${o.total}</span></button>`).join('');
  panel(`${head}<p class="opt-label">${esc(appLabel(R.app))} · ${L('asli daam', 'real prices', 'ನಿಜವಾದ ಬೆಲೆ')}</p>${rows}<p class="hint">${esc(PHASE_HINT()[R.phase] || '')}</p>`);
}
const alive = (spec) => R.on && R.spec === spec && S.stage === 'real';
function pollRefresh(test) { [2500, 5000, 8000, 11000].forEach(ms => setTimeout(() => { if (test()) Shop.refresh(); }, ms)); }

// Rule 1, "what we can do, we do": the same thing in every shop app on the phone, then one honest suggestion.
async function realShop(spec) {
  const ready = realReady();
  if (ready === 'no') return spec.fallback();
  S.task = 'shop'; S.fails = 0; S.chosen = null;
  if (ready === 'needGuide') {
    // once: ask for the accessibility permission; GuideService tells us (bb-guide) when it is on, or not
    R.askedGuide = true; R.pending = spec; S.stage = 'opening';
    R.spec = spec; R.list = []; R.phase = null; R.app = 'blinkit'; renderReal();
    await say(L("Main aapke liye asli Blinkit aur Zepto mein daam dekhna chahti hoon, aur sahi button par peela gola dikhana. Iske liye ek baar ijazat chahiye. Agli screen par 'Bas Bolo: button dikhana' chalu kijiye, phir wapas aaiye.",
      "I want to check real prices on Blinkit and Zepto for you, and show a yellow circle on the right button. For this I need permission once. On the next screen turn on 'Bas Bolo: button dikhana', then come back.",
      "ನಿಮಗಾಗಿ ನಿಜವಾದ Blinkit ಮತ್ತು Zepto ಬೆಲೆ ನೋಡಿ, ಸರಿಯಾದ ಬಟನ್ ಮೇಲೆ ಹಳದಿ ವೃತ್ತ ತೋರಿಸಬೇಕು. ಇದಕ್ಕೆ ಒಮ್ಮೆ ಅನುಮತಿ ಬೇಕು. ಮುಂದಿನ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ 'Bas Bolo: button dikhana' ಆನ್ ಮಾಡಿ, ನಂತರ ಹಿಂದೆ ಬನ್ನಿ."),
      { listen: false, show: L('Dukaanon mein daam dekhne ke liye ek baar ijazat chahiye.', 'I need permission once to check shop prices.', 'ಅಂಗಡಿ ಬೆಲೆ ನೋಡಲು ಒಮ್ಮೆ ಅನುಮತಿ ಬೇಕು.') });
    if (R.pending === spec) Shop.openGuideSettings();
    return;
  }
  const apps = shopApps();
  Object.assign(R, { on: true, spec, phase: 'comparing', app: null, results: {}, compare: [], list: [], pick: null, want: null, total: 0, lastQty: 0, sheet: null, said: {}, wrongAt: 0, nudges: 0 });
  S.stage = 'real';
  renderReal();
  const names = joinAnd(apps.map(appLabel));
  await say(L(apps.length > 1
    ? `Ji zaroor. Main ${names} mein ${spec.label} ke daam dekhti hoon. Phone par dukaanein ek ek karke khulengi. Bas ek minute.`
    : `Ji zaroor. Main ${names} mein ${spec.label} ke daam dekhti hoon. Bas ek minute.`,
  `Sure. I will check the price of ${spec.label} on ${names}.${apps.length > 1 ? ' The shops will open one by one on the phone.' : ''} Just a minute.`,
  `ಖಂಡಿತ. ${names} ನಲ್ಲಿ ${spec.label} ಬೆಲೆ ನೋಡುತ್ತೇನೆ.${apps.length > 1 ? ' ಫೋನ್‌ನಲ್ಲಿ ಅಂಗಡಿಗಳು ಒಂದೊಂದಾಗಿ ತೆರೆಯುತ್ತವೆ.' : ''} ಒಂದು ನಿಮಿಷ.`),
  { listen: false, show: L(`${names} mein daam dekh rahi hoon…`, `Checking prices on ${names}…`, `${names} ನಲ್ಲಿ ಬೆಲೆ ನೋಡುತ್ತಿದ್ದೇನೆ…`) });
  for (const app of apps) {
    if (!alive(spec)) return;
    R.app = app; renderReal();
    shopNow = null;
    R.results[app] = Shop.open(app, spec.query) ? await waitShop(app, 14000) : null;
    renderReal();
  }
  if (!alive(spec)) return;
  Shop.back();
  await wait(700);
  if (alive(spec)) realRecommend();
}
// Resolves with the ranked products of `app` once its results are on screen, or null.
function waitShop(app, ms) {
  return new Promise((res) => {
    const w = { app, tries: 0 };
    w.done = (v) => { if (R.waiter !== w) return; R.waiter = null; clearTimeout(w.t); res(v); };
    R.waiter = w;
    w.t = setTimeout(() => w.done(null), ms);
    pollRefresh(() => R.waiter === w);
  });
}
function realRecommend() {
  const sp = R.spec;
  const got = Object.entries(R.results).filter(([, l]) => l?.length).map(([app, list]) => ({ app, o: list[0], list }));
  if (!got.length) return realNoResults(true);
  got.sort((a, b) => a.o.total - b.o.total);
  R.compare = got; R.app = got[0].app; R.phase = 'recommend';
  renderReal();
  const best = got[0], name = appLabel(best.app);
  const others = got.slice(1).map(g => L(`${appLabel(g.app)} par ${g.o.total}`, `${appLabel(g.app)}: ${g.o.total}`, `${appLabel(g.app)} ನಲ್ಲಿ ${g.o.total}`));
  const missing = Object.keys(R.results).filter(a => !got.some(g => g.app === a)).map(appLabel);
  const tail = [others.length ? `${joinAnd(others)} ${L('rupaye', 'rupees', 'ರೂಪಾಯಿ')}.` : '',
    missing.length ? L(`${joinAnd(missing)} mein nahi mila.`, `Not found on ${joinAnd(missing)}.`, `${joinAnd(missing)} ನಲ್ಲಿ ಸಿಗಲಿಲ್ಲ.`) : ''].filter(Boolean).join(' ');
  const advice = got.length > 1 ? L(`Mere hisaab se aapko ${name} se order karna chahiye.`, `I think you should order from ${name}.`, `ನನ್ನ ಪ್ರಕಾರ ನೀವು ${name} ನಿಂದ ಆರ್ಡರ್ ಮಾಡಬೇಕು.`) : '';
  return say(L(`${name} par ${sp.label} sabse saste hain: ${best.o.say}, ${best.o.packText}, ${best.o.total} rupaye. ${tail} ${advice} Kya main ${name} se order karne mein aapki madad karoon?`,
    `${sp.label} is cheapest on ${name}: ${best.o.say}, ${packT(best.o)}, ${best.o.total} rupees. ${tail} ${advice} Shall I help you order from ${name}?`,
    `${name} ನಲ್ಲಿ ${sp.label} ಅತಿ ಅಗ್ಗ: ${best.o.say}, ${packT(best.o)}, ${best.o.total} ರೂಪಾಯಿ. ${tail} ${advice} ${name} ನಿಂದ ಆರ್ಡರ್ ಮಾಡಲು ಸಹಾಯ ಮಾಡಲೇ?`),
    { show: L(`${name} par sabse sasta: ₹${best.o.total}.${got[1] ? ` ${appLabel(got[1].app)}: ₹${got[1].o.total}.` : ''} Order mein madad karoon?`,
      `Cheapest on ${name}: ₹${best.o.total}.${got[1] ? ` ${appLabel(got[1].app)}: ₹${got[1].o.total}.` : ''} Help you order?`,
      `${name} ನಲ್ಲಿ ಅಗ್ಗ: ₹${best.o.total}.${got[1] ? ` ${appLabel(got[1].app)}: ₹${got[1].o.total}.` : ''} ಆರ್ಡರ್‌ಗೆ ಸಹಾಯ ಮಾಡಲೇ?`) });
}
// "haan" (or another shop's name): open that shop and go straight to the product we found there
async function realOrder(app) {
  const g = R.compare.find(x => x.app === app);
  if (!g) return;
  const spec = R.spec;
  Object.assign(R, { app, list: g.list.slice(0, 2), want: g.o, pick: null, phase: 'opening', said: {}, total: 0 });
  renderReal();
  await say(L(`Theek hai, ${appLabel(app)} kholti hoon.`, `Okay, opening ${appLabel(app)}.`, `ಸರಿ, ${appLabel(app)} ತೆರೆಯುತ್ತೇನೆ.`), { listen: false });
  if (!alive(spec)) return;
  shopNow = null;
  if (!Shop.open(app, spec.query)) return realNoResults();
  clearTimeout(R.timer);
  R.timer = setTimeout(() => realNoResults(), 15000);
  pollRefresh(() => alive(spec) && R.phase === 'opening');
}
function realEnd() {
  R.on = false; R.phase = null; R.waiter = null; clearTimeout(R.timer); clearTimeout(R.idle);
  ring('');
}
async function realNoResults(everywhere = false) {
  if (!R.on || !(R.phase === 'opening' || everywhere)) return;
  const sp = R.spec, where = everywhere ? L('dukaanon', 'the shops', 'ಅಂಗಡಿಗಳಲ್ಲಿ') : appLabel(R.app);
  realEnd(); Shop.back();
  S.stage = 'searching';
  await say(L(`Maaf kijiye, ${where} mein ${sp.label} abhi nahi dikh raha. Shayad internet dheema hai. Tab tak namoone ki dukaanon ke daam dikhati hoon.`,
    `Sorry, I cannot see ${sp.label} on ${where} right now. Maybe the internet is slow. Meanwhile I will show prices from sample shops.`,
    `ಕ್ಷಮಿಸಿ, ${where} ${sp.label} ಈಗ ಕಾಣುತ್ತಿಲ್ಲ. ಇಂಟರ್ನೆಟ್ ನಿಧಾನವಿರಬಹುದು. ಅಲ್ಲಿಯವರೆಗೆ ಮಾದರಿ ಅಂಗಡಿಗಳ ಬೆಲೆ ತೋರಿಸುತ್ತೇನೆ.`), { listen: false });
  sp.fallback();
}

function onShop(scr) {
  shopNow = scr;
  if (E.on && scr && scr.app === 'whatsapp') return onSosScreen(scr);
  if (C.on && scr && (scr.app === 'whatsapp' || scr.app === 'dialer')) return onCallScreen(scr);
  if (M.on && scr && scr.app === 'maps') return onMapScreen(scr);
  if (F.on && scr) { // Swiggy's food screens we could not tell from Instamart come as 'instamart'
    const fa = scr.app === 'instamart' ? 'swiggy' : scr.app;
    if (fa === F.app) return onFoodScreen({ ...scr, app: fa });
    return;
  }
  if (!R.on || !scr || scr.app === 'whatsapp') return;
  if (scr.screen === 'secure') {
    ring('');
    if (!R.said.secure) { R.said.secure = true; say(SECURE_LINE(), { listen: false }); }
    return;
  }
  if (R.phase === 'comparing') {
    const w = R.waiter;
    if (!w || scr.app !== w.app) return;
    if (scr.screen === 'login') return w.done(null); // this shop wants a login first: skip it
    if ((scr.screen === 'results' || scr.screen === 'sheet') && scr.products.length) {
      const list = RS.rank(scr.products, { id: R.spec.id, need: R.spec.need, budget: R.spec.budget });
      if (list.length) w.done(list); else if (++w.tries >= 3) w.done([]); // the list may still be loading
    }
    return;
  }
  if (R.app && scr.app !== R.app) return; // another app on screen: not the shop we are guiding in
  if (scr.cart?.total) R.total = scr.cart.total;
  if (scr.screen === 'payment') return realFinish('payment');
  if (scr.screen === 'login' && !['login', 'done', 'recommend'].includes(R.phase)) {
    R.phase = 'login'; ring(''); renderReal();
    return say(LOGIN_LINE(appLabel(R.app)), { listen: false });
  }
  if (R.phase === 'opening' && (scr.screen === 'results' || scr.screen === 'sheet') && scr.products.length) return realResults(scr);
  if (R.phase === 'add') return realAdd(scr);
  if (['cart', 'checkout'].includes(R.phase) && ['cart', 'address'].includes(scr.screen)) return realCheckout(scr);
}

const SECURE_LINE = () => L('Is screen par main kuch nahi dekhti. PIN, OTP ya password sirf aap khud daaliye, kisi ko mat bataiye, mujhe bhi nahi.',
  'I do not look at anything on this screen. Enter the PIN, OTP or password only yourself. Do not tell it to anyone, not even me.',
  'ಈ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ ನಾನು ಏನನ್ನೂ ನೋಡುವುದಿಲ್ಲ. PIN, OTP ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್ ನೀವೇ ಹಾಕಿ, ಯಾರಿಗೂ ಹೇಳಬೇಡಿ, ನನಗೂ ಹೇಳಬೇಡಿ.');
const LOGIN_LINE = (app) => L(`${app} pehle aapka phone number maang raha hai. Ye sirf ek baar hota hai. Number aur OTP aap khud daaliye, ya ghar mein kisi se madad lijiye. OTP main kabhi nahi padhti.`,
  `${app} is asking for your phone number first. This happens only once. Enter the number and OTP yourself, or ask someone at home for help. I never read the OTP.`,
  `${app} ಮೊದಲು ನಿಮ್ಮ ಫೋನ್ ನಂಬರ್ ಕೇಳುತ್ತಿದೆ. ಇದು ಒಮ್ಮೆ ಮಾತ್ರ. ನಂಬರ್ ಮತ್ತು OTP ನೀವೇ ಹಾಕಿ, ಅಥವಾ ಮನೆಯಲ್ಲಿ ಯಾರನ್ನಾದರೂ ಸಹಾಯ ಕೇಳಿ. ನಾನು ಎಂದಿಗೂ OTP ಓದುವುದಿಲ್ಲ.`);
function realResults(scr) {
  const sp = R.spec;
  const list = RS.rank(scr.products, { id: sp.id, need: sp.need, budget: sp.budget });
  if (!list.length) {
    if (R.said.none) return;
    R.said.none = true; // the list may still be loading: wait for the next screen before giving up
    return;
  }
  clearTimeout(R.timer);
  const found = R.want && list.find(o => RS.same(o, R.want));
  if (found) return realChoose(found); // the product we already compared
  R.list = list.slice(0, 2); R.phase = 'pick';
  renderReal();
  const line = (o) => `${o.say}, ${packT(o)}, ${o.total} ${L('rupaye', 'rupees', 'ರೂಪಾಯಿ')}`;
  const [a, b] = R.list, name = appLabel(R.app);
  if (!b) return say(L(`${name} par mil gaya: ${line(a)}. Kya yahi le lein?`, `Found it on ${name}: ${line(a)}. Shall we take this?`, `${name} ನಲ್ಲಿ ಸಿಕ್ಕಿತು: ${line(a)}. ಇದನ್ನೇ ತೆಗೆದುಕೊಳ್ಳೋಣವೇ?`),
    { show: L(`${name}: ${a.say}, ₹${a.total}. Le lein?`, `${name}: ${a.say}, ₹${a.total}. Take it?`, `${name}: ${a.say}, ₹${a.total}. ತೆಗೆದುಕೊಳ್ಳೋಣವೇ?`) });
  return say(L(`${name} par ${sp.label} ke liye sabse sasta: ${line(a)}. Doosra: ${line(b)}. Kaunsa lena hai? Pehla ya doosra?`,
    `On ${name}, the cheapest for ${sp.label}: ${line(a)}. The second: ${line(b)}. Which one? The first or the second?`,
    `${name} ನಲ್ಲಿ ${sp.label} ಗೆ ಅತಿ ಅಗ್ಗ: ${line(a)}. ಎರಡನೆಯದು: ${line(b)}. ಯಾವುದು ಬೇಕು? ಮೊದಲನೆಯದೋ ಎರಡನೆಯದೋ?`),
    { show: L(`Sabse sasta: ${a.say}, ₹${a.total}. Pehla ya doosra?`, `Cheapest: ${a.say}, ₹${a.total}. First or second?`, `ಅತಿ ಅಗ್ಗ: ${a.say}, ₹${a.total}. ಮೊದಲನೆಯದೋ ಎರಡನೆಯದೋ?`) });
}
function realChoose(o) {
  if (!o) return;
  R.pick = o; R.phase = 'add'; R.lastQty = o.qty; R.sheet = null; R.nudges = 0;
  S.chosen = { title: `${o.say} · ${packT(o)}`, price: o.total };
  // already in the cart (an earlier visit): pressing "+" would buy double, so go straight to the cart
  if (o.inCart && (o.qty || 0) >= (o.packs || 1)) return realToCart(true);
  renderReal();
  ring(`${o.key}.add`);
  const times = o.packs > 1 ? L(` ${R.spec.label} ke liye ${o.packs} packet chahiye. Pehle ek baar dabaiye, phir main batati hoon.`,
    ` For ${R.spec.label} you need ${o.packs} packets. Tap once first, then I will tell you.`, ` ${R.spec.label} ಗೆ ${o.packs} ಪ್ಯಾಕೆಟ್ ಬೇಕು. ಮೊದಲು ಒಮ್ಮೆ ಒತ್ತಿ, ನಂತರ ಹೇಳುತ್ತೇನೆ.`) : '';
  const btn = ADD_WORD()[R.app] || ADD_WORD().blinkit;
  const timesW = (n) => (n > 1 ? L(`${n} baar`, `${n} times`, `${n} ಸಲ`) : L('ek baar', 'once', 'ಒಮ್ಮೆ'));
  if (o.inCart && o.qty > 0) { // part of it is already in the cart: the button now shows "+"
    const left = o.packs - o.qty;
    return say(L(`Theek hai, ${o.say}. ${o.qty === 1 ? 'Ek packet' : `${o.qty} packet`} pehle se cart mein hai. Plus wale button par peela gola hai, us par ${left > 1 ? `${left} baar` : 'ek baar'} dabaiye.`,
      `Okay, ${o.say}. ${o.qty === 1 ? 'One packet is' : `${o.qty} packets are`} already in the cart. The yellow circle is on the plus button; tap it ${timesW(left)}.`,
      `ಸರಿ, ${o.say}. ${o.qty} ಪ್ಯಾಕೆಟ್ ಈಗಾಗಲೇ ಕಾರ್ಟ್‌ನಲ್ಲಿದೆ. ಪ್ಲಸ್ ಬಟನ್ ಮೇಲೆ ಹಳದಿ ವೃತ್ತವಿದೆ, ಅದನ್ನು ${timesW(left)} ಒತ್ತಿ.`),
      { show: L(`${o.say}: plus par ${left > 1 ? `${left} baar` : 'ek baar'} dabaiye.`, `${o.say}: tap plus ${timesW(left)}.`, `${o.say}: ಪ್ಲಸ್ ${timesW(left)} ಒತ್ತಿ.`) });
  }
  return say(L(`Theek hai, ${o.say}. ${appLabel(R.app)} mein iske ${btn} par peela gola dikh raha hai. Us par dabaiye.${times}`,
    `Okay, ${o.say}. In ${appLabel(R.app)} there is a yellow circle on its ${btn}. Tap it.${times}`,
    `ಸರಿ, ${o.say}. ${appLabel(R.app)} ನಲ್ಲಿ ಅದರ ${btn} ಮೇಲೆ ಹಳದಿ ವೃತ್ತ ಕಾಣುತ್ತಿದೆ. ಅದರ ಮೇಲೆ ಒತ್ತಿ.${times}`),
    { show: L(`${o.say}: peele gole wale button par dabaiye.`, `${o.say}: tap the button in the yellow circle.`, `${o.say}: ಹಳದಿ ವೃತ್ತದ ಬಟನ್ ಒತ್ತಿ.`) });
}
function realAdd(scr) {
  const o = R.pick;
  if (scr.screen === 'sheet') {
    // "2 options": Pack of 1 / Pack of 2. Ring the one that covers the need for the least money.
    const v = RS.bestVariant(scr.products, R.spec.need);
    if (!v) return;
    if (!R.sheet || !RS.same(R.sheet, v)) {
      R.sheet = v; R.lastQty = v.qty;
      ring(`${v.key}.add`);
      const n = v.packs > 1 ? L(` Ise ${v.packs} baar dabana hai.`, ` Tap it ${v.packs} times.`, ` ಇದನ್ನು ${v.packs} ಸಲ ಒತ್ತಬೇಕು.`) : '';
      const press = v.qty > 0 ? L('plus wale button', 'plus button', 'ಪ್ಲಸ್ ಬಟನ್') : "'ADD'"; // already in the cart: the sheet shows "−  1  +"
      return say(L(`Yahan alag alag packet hain. ${RS.sizeSay(v.size)} wala ${v.price} rupaye ka sahi rahega. Uske ${press} par dabaiye.${n}`,
        `There are different packets here. The ${I.sizeSay(v.size, RS.sizeSay)} one for ${v.price} rupees is right. Tap its ${press}.${n}`,
        `ಇಲ್ಲಿ ಬೇರೆ ಬೇರೆ ಪ್ಯಾಕೆಟ್‌ಗಳಿವೆ. ${v.price} ರೂಪಾಯಿಯ ${I.sizeSay(v.size, RS.sizeSay)} ಸರಿಯಾಗುತ್ತದೆ. ಅದರ ${press} ಒತ್ತಿ.${n}`));
    }
    const cur = scr.products.find(p => RS.same(p, R.sheet));
    if (!cur) return;
    if (cur.key !== R.sheet.key) { R.sheet.key = cur.key; ring(`${cur.key}.add`); }
    if (cur.inCart && cur.qty >= R.sheet.packs) {
      if (R.said.sheetDone) return;
      R.said.sheetDone = true; R.total = R.total || cur.price * cur.qty;
      ring('');
      return say(`${nextPraise()} ${SHEET_CLOSE()}`);
    }
    if (cur.inCart && cur.qty > R.lastQty) { R.lastQty = cur.qty; return say(`${nextPraise()} ${L('Ek aur baar plus par dabaiye.', 'Tap plus once more.', 'ಇನ್ನೊಮ್ಮೆ ಪ್ಲಸ್ ಒತ್ತಿ.')}`); }
    return;
  }
  if (R.sheet && R.said.sheetDone) return realToCart(); // the sheet is closed and the packs are in
  const cur = scr.products.find(p => RS.same(p, o));
  if (!cur) return;
  if (cur.key !== o.key) { o.key = cur.key; ring(`${cur.key}.add`); }
  if (cur.inCart && cur.qty >= o.packs) return realToCart();
  if (cur.inCart && cur.qty > R.lastQty) {
    R.lastQty = cur.qty;
    const left = o.packs - cur.qty;
    return say(`${nextPraise()} ${L(`Ab usi peele gole wale plus par ${left > 1 ? `${left} baar aur` : 'ek baar aur'} dabaiye.`,
      `Now tap the same plus in the yellow circle ${left > 1 ? `${left} more times` : 'once more'}.`, `ಈಗ ಅದೇ ಹಳದಿ ವೃತ್ತದ ಪ್ಲಸ್ ಅನ್ನು ${left > 1 ? `ಇನ್ನೂ ${left} ಸಲ` : 'ಇನ್ನೊಮ್ಮೆ'} ಒತ್ತಿ.`)}`);
  }
}
const SHEET_CLOSE = () => L('Ho gaya. Ab is parde ke upar khaali jagah par dabaiye, ya phone ka peeche wala button.', 'Done. Now tap the empty space above this sheet, or the phone\'s back button.',
  'ಆಯ್ತು. ಈಗ ಈ ಪರದೆಯ ಮೇಲಿನ ಖಾಲಿ ಜಾಗದಲ್ಲಿ ಒತ್ತಿ, ಅಥವಾ ಫೋನ್‌ನ ಹಿಂದಿನ ಬಟನ್.');
function realToCart(already = false) {
  R.phase = 'cart'; R.nudges = 0;
  renderReal();
  ring('cart');
  if (already) return say(L(`${cap(R.spec.label)} pehle se aapke cart mein hai, dobara daalne ki zaroorat nahi. Ab neeche hare 'View cart' button par dabaiye.`,
    `${cap(R.spec.label)} is already in your cart, no need to add it again. Now tap the green 'View cart' button below.`,
    `${R.spec.label} ಈಗಾಗಲೇ ನಿಮ್ಮ ಕಾರ್ಟ್‌ನಲ್ಲಿದೆ, ಮತ್ತೆ ಸೇರಿಸುವ ಅಗತ್ಯವಿಲ್ಲ. ಈಗ ಕೆಳಗಿನ ಹಸಿರು 'View cart' ಬಟನ್ ಒತ್ತಿ.`),
    { show: L("Ye pehle se cart mein hai. Ab 'View cart' dabaiye.", "It is already in the cart. Now tap 'View cart'.", "ಇದು ಈಗಾಗಲೇ ಕಾರ್ಟ್‌ನಲ್ಲಿದೆ. ಈಗ 'View cart' ಒತ್ತಿ.") });
  return say(`${nextPraise()} ${L(`${cap(R.spec.label)} cart mein aa gaya. Ab neeche hare 'View cart' button par dabaiye.`, `${cap(R.spec.label)} is in the cart. Now tap the green 'View cart' button below.`,
    `${R.spec.label} ಕಾರ್ಟ್‌ಗೆ ಬಂತು. ಈಗ ಕೆಳಗಿನ ಹಸಿರು 'View cart' ಬಟನ್ ಒತ್ತಿ.`)}`,
    { show: L("Cart mein aa gaya! Ab 'View cart' dabaiye.", "It is in the cart! Now tap 'View cart'.", "ಕಾರ್ಟ್‌ಗೆ ಬಂತು! ಈಗ 'View cart' ಒತ್ತಿ.") });
}
// After 'View cart': walk them to the payment page, one button at a time (they press every button themselves).
function realCheckout(scr) {
  if (R.phase !== 'checkout') { R.phase = 'checkout'; R.said.addr = ''; R.said.proceed = ''; R.nudges = 0; renderReal(); }
  if (scr.screen === 'address') {
    const rows = (scr.buttons || []).filter(b => /^addr\d/.test(b.key));
    if (!rows.length || R.said.addr === 'shown') return;
    R.said.addr = 'shown'; R.said.proceed = '';
    ring('addr0');
    const name = String(rows[0].label || '').split(/[\s,]+/)[0] || 'Home';
    return say(L(`Ab pata chuniye. Pehla saved pata '${name}' hai, us par peela gola hai.${rows.length > 1 ? ' Agar aapka pata neeche wala hai, to us par dabaiye.' : ''} Naya pata daalna ho to ghar mein kisi se madad lijiye.`,
      `Now choose the address. The first saved address is '${name}'; the yellow circle is on it.${rows.length > 1 ? ' If your address is the one below, tap that.' : ''} To add a new address, ask someone at home for help.`,
      `ಈಗ ವಿಳಾಸ ಆರಿಸಿ. ಮೊದಲ ಉಳಿಸಿದ ವಿಳಾಸ '${name}', ಅದರ ಮೇಲೆ ಹಳದಿ ವೃತ್ತವಿದೆ.${rows.length > 1 ? ' ನಿಮ್ಮ ವಿಳಾಸ ಕೆಳಗಿನದಾದರೆ ಅದರ ಮೇಲೆ ಒತ್ತಿ.' : ''} ಹೊಸ ವಿಳಾಸ ಹಾಕಬೇಕಿದ್ದರೆ ಮನೆಯಲ್ಲಿ ಯಾರನ್ನಾದರೂ ಸಹಾಯ ಕೇಳಿ.`),
      { listen: false, show: L(`Apna pata chuniye: '${name}' par peela gola hai`, `Choose your address: the yellow circle is on '${name}'`, `ನಿಮ್ಮ ವಿಳಾಸ ಆರಿಸಿ: '${name}' ಮೇಲೆ ಹಳದಿ ವೃತ್ತವಿದೆ`) });
  }
  const btn = (scr.buttons || []).find(b => b.key === 'proceed');
  if (!btn) return;
  const kind = /address|pata/i.test(btn.label) ? 'addr' : 'pay';
  if (R.said.proceed === kind) return;
  R.said.proceed = kind;
  if (kind === 'addr') R.said.addr = '';
  ring('proceed');
  const total = R.total ? L(`, kul ${R.total} rupaye`, `, ${R.total} rupees in total`, `, ಒಟ್ಟು ${R.total} ರೂಪಾಯಿ`) : '';
  const green = L(`Neeche hara button dabaiye: '${btn.label}'`, `Tap the green button below: '${btn.label}'`, `ಕೆಳಗಿನ ಹಸಿರು ಬಟನ್ ಒತ್ತಿ: '${btn.label}'`);
  if (kind === 'addr') {
    return say(`${nextPraise()} ${L(`Ye aapka cart hai${total}. Ab neeche hare button par dabaiye, phir ghar ka pata chunenge.`, `This is your cart${total}. Now tap the green button below, then we will choose your home address.`,
      `ಇದು ನಿಮ್ಮ ಕಾರ್ಟ್${total}. ಈಗ ಕೆಳಗಿನ ಹಸಿರು ಬಟನ್ ಒತ್ತಿ, ನಂತರ ಮನೆಯ ವಿಳಾಸ ಆರಿಸೋಣ.`)}`, { listen: false, show: green });
  }
  return say(L(`Pata ho gaya${total}. Ab neeche hare button par dabaiye. Uske baad payment ka page aayega, wahan main ruk jaungi. Payment aap khud chunenge.`,
    `The address is set${total}. Now tap the green button below. After that the payment page comes; I will stop there. You choose the payment yourself.`,
    `ವಿಳಾಸ ಆಯ್ತು${total}. ಈಗ ಕೆಳಗಿನ ಹಸಿರು ಬಟನ್ ಒತ್ತಿ. ನಂತರ ಪೇಮೆಂಟ್ ಪುಟ ಬರುತ್ತದೆ, ಅಲ್ಲಿ ನಾನು ನಿಲ್ಲುತ್ತೇನೆ. ಪೇಮೆಂಟ್ ನೀವೇ ಆರಿಸಿ.`), { listen: false, show: green });
}
async function realFinish(where) {
  if (R.phase === 'done') return;
  R.phase = 'done'; clearTimeout(R.timer); clearTimeout(R.idle);
  ring('');
  histAdd({ kind: 'sabzi', title: R.spec.label, sub: appLabel(R.app), say: `${R.spec.hiLabel || R.spec.label} chahiye` });
  renderReal();
  const total = R.total ? L(`, kul ${R.total} rupaye`, `, ${R.total} rupees in total`, `, ಒಟ್ಟು ${R.total} ರೂಪಾಯಿ`) : '';
  const h = RS.profile().helper;
  const wa = h?.number ? L(` Kya main ${h.name || 'unhe'} ko WhatsApp par ye list taiyaar kar doon? Bhejne ke liye Send aap khud dabayenge.`,
    ` Shall I write this list on WhatsApp for ${h.name || 'them'}? You press Send yourself.`, ` ಈ ಪಟ್ಟಿಯನ್ನು ${h.name || 'ಅವರಿಗೆ'} WhatsApp ನಲ್ಲಿ ಬರೆದು ಇಡಲೇ? ಕಳುಹಿಸಲು Send ನೀವೇ ಒತ್ತುತ್ತೀರಿ.`)
    : L(' Wapas aane ke liye mujhe dabaiye.', ' Tap me to come back.', ' ಹಿಂದೆ ಬರಲು ನನ್ನನ್ನು ಒತ್ತಿ.');
  const lead = where === 'payment' ? L(`Yahan payment ka kadam hai${total}.`, `This is the payment step${total}.`, `ಇದು ಪೇಮೆಂಟ್ ಹಂತ${total}.`)
    : L(`Bahut badhiya! Cart mein ${R.spec.label} aa gaya${total}. Ab sirf pata aur payment bacha hai.`, `Very good! ${cap(R.spec.label)} is in the cart${total}. Only the address and payment are left.`,
      `ತುಂಬಾ ಚೆನ್ನಾಗಿದೆ! ${R.spec.label} ಕಾರ್ಟ್‌ಗೆ ಬಂತು${total}. ಈಗ ವಿಳಾಸ ಮತ್ತು ಪೇಮೆಂಟ್ ಮಾತ್ರ ಉಳಿದಿದೆ.`);
  await say(`${lead} ${PAY_YOURSELF()}${wa}`,
    { listen: !!h?.number, show: L(`${where === 'payment' ? 'Payment' : 'Ab sirf pata aur payment'} aap khud chuniye. PIN kabhi nahi.${h?.number ? ` ${h.name || 'Helper'} ko WhatsApp karein?` : ''}`,
      `Choose the ${where === 'payment' ? 'payment' : 'address and payment'} yourself. Never a PIN.${h?.number ? ` WhatsApp ${h.name || 'your helper'}?` : ''}`,
      `${where === 'payment' ? 'ಪೇಮೆಂಟ್' : 'ವಿಳಾಸ ಮತ್ತು ಪೇಮೆಂಟ್'} ನೀವೇ ಆರಿಸಿ. PIN ಎಂದಿಗೂ ಇಲ್ಲ.${h?.number ? ` ${h.name || 'ಸಹಾಯಕರಿಗೆ'} WhatsApp ಮಾಡಲೇ?` : ''}`) });
}
const PAY_YOURSELF = () => L('Payment aap khud chuniye, Cash on Delivery ya UPI. Main PIN ya OTP kabhi nahi poochungi.', 'Choose the payment yourself, Cash on Delivery or UPI. I will never ask for a PIN or OTP.',
  'ಪೇಮೆಂಟ್ ನೀವೇ ಆರಿಸಿ, Cash on Delivery ಅಥವಾ UPI. ನಾನು ಎಂದಿಗೂ PIN ಅಥವಾ OTP ಕೇಳುವುದಿಲ್ಲ.');
function realWhatsApp() {
  const h = RS.profile().helper || {};
  const tot = R.total || R.pick?.total;
  const text = I.isHindi() ? RS.waText({ list: R.spec.label, shop: appLabel(R.app), total: tot })
    : L('', `My list: ${R.spec.label}, on ${appLabel(R.app)}${tot ? ` ₹${tot}` : ''}. Is that okay?`, `ನನ್ನ ಪಟ್ಟಿ: ${R.spec.label}, ${appLabel(R.app)} ನಲ್ಲಿ${tot ? ` ₹${tot}` : ''}. ಸರಿಯೇ?`);
  const sent = Shop?.whatsapp ? Shop.whatsapp(h.number, text) : !!window.open(RS.waLink(h.number, text) || '', '_blank');
  realEnd();
  S.stage = 'done';
  if (!sent) return say(L('Maaf kijiye, WhatsApp nahi khul paaya.', 'Sorry, WhatsApp did not open.', 'ಕ್ಷಮಿಸಿ, WhatsApp ತೆರೆಯಲಿಲ್ಲ.'), { listen: false });
  return say(L('WhatsApp khul gaya, list likh di hai. Theek lage to neeche hare Send button ko aap khud dabaiye.', 'WhatsApp is open and the list is written. If it looks right, press the green Send button below yourself.',
    'WhatsApp ತೆರೆದಿದೆ, ಪಟ್ಟಿ ಬರೆದಿದ್ದೇನೆ. ಸರಿ ಎನಿಸಿದರೆ ಕೆಳಗಿನ ಹಸಿರು Send ಬಟನ್ ನೀವೇ ಒತ್ತಿ.'), { listen: false });
}
function realHear(u, alts) {
  clearTimeout(R.idle); R.nudges = 0;
  if (R.phase === 'recommend') {
    const said = alts.join(' ').toLowerCase();
    const named = [['instamart', /instamart|insta mart|swiggy|इंस्टा|स्विगी/], ['zepto', /zepto|zapto|jepto|ज़ेप्टो|जेप्टो|जैप्टो/], ['blinkit', /blinkit|blink it|blinket|ब्लिंकिट|ब्लिंकेट|ब्लैंकेट/]]
      .find(([a, re]) => re.test(said) && R.compare.some(g => g.app === a));
    if (named) return realOrder(named[0]);
    if (u.type === 'yes' || u.type === 'did' || u.type === 'doIt') return realOrder(R.app);
    if (u.type === 'no' || u.type === 'quit') return realQuit();
    return say(L(`Kya main ${appLabel(R.app)} se order karne mein madad karoon? Haan ya nahi boliye.`, `Shall I help you order from ${appLabel(R.app)}? Please say yes or no.`, `${appLabel(R.app)} ನಿಂದ ಆರ್ಡರ್ ಮಾಡಲು ಸಹಾಯ ಮಾಡಲೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.`));
  }
  if (R.phase === 'pick') {
    const picked = alts.map(a => B.pickOption(a, R.list)).find(Boolean) || (u.type === 'choose' ? u.option : null);
    if (picked) return realChoose(picked);
    if (u.type === 'yes') return realChoose(R.list[0]);
    if (u.type === 'no' || u.type === 'quit') return realQuit();
    return say(L("Pehla ya doosra? Ya uska daam boliye, jaise 'pachchees wala'.", "The first or the second? Or say its price, like 'the 25 rupee one'.", "ಮೊದಲನೆಯದೋ ಎರಡನೆಯದೋ? ಅಥವಾ ಅದರ ಬೆಲೆ ಹೇಳಿ, ಉದಾಹರಣೆಗೆ '25 ರೂಪಾಯಿಯದು'."));
  }
  if (R.phase === 'done') {
    if (u.type === 'yes') return realWhatsApp();
    if (u.type === 'no' || u.type === 'quit') { realEnd(); S.stage = 'done'; return say(L('Theek hai. Wapas aane ke liye mujhe dabaiye.', 'Okay. Tap me to come back.', 'ಸರಿ. ಹಿಂದೆ ಬರಲು ನನ್ನನ್ನು ಒತ್ತಿ.'), { listen: false }); }
    return say(L('WhatsApp par list bhejoon? Haan ya nahi boliye.', 'Shall I put the list on WhatsApp? Please say yes or no.', 'ಪಟ್ಟಿಯನ್ನು WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಲೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.'));
  }
  if (u.type === 'quit' || (u.type === 'no' && R.phase !== 'add')) return realQuit();
  if (u.type === 'did') { Shop.refresh(); return say(LOOKING(), { listen: true }); }
  return realRepeat();
}
const LOOKING = () => L('Achha, dekh rahi hoon.', 'Okay, let me look.', 'ಸರಿ, ನೋಡುತ್ತಿದ್ದೇನೆ.');
const NO_PROBLEM = () => L('Koi baat nahi.', 'No problem.', 'ಪರವಾಗಿಲ್ಲ.');
const IM_HERE = () => L('Main yahin hoon.', 'I am right here.', 'ನಾನು ಇಲ್ಲೇ ಇದ್ದೇನೆ.');
const WHAT_NOW = () => L('Bataiye, main kya karoon?', 'Tell me, what should I do?', 'ಹೇಳಿ, ನಾನು ಏನು ಮಾಡಲಿ?');
// "kahan hai?", "dikhao", silence: say the current instruction again, and make sure the ring is there
function realRepeat(prefix = NO_PROBLEM()) {
  Shop.refresh();
  if (R.phase === 'add') {
    if (R.sheet && R.said.sheetDone) { ring(''); return say(`${prefix} ${SHEET_CLOSE().replace(/^(Ho gaya|Done|ಆಯ್ತು)\. /, '')}`); }
    const k = R.sheet && !R.said.sheetDone ? R.sheet.key : R.pick.key;
    ring(`${k}.add`);
    return say(`${prefix} ${L(`${appLabel(R.app)} mein peela gola dekhiye. Uske andar wale button par dabaiye.`, `Look for the yellow circle in ${appLabel(R.app)}. Tap the button inside it.`, `${appLabel(R.app)} ನಲ್ಲಿ ಹಳದಿ ವೃತ್ತ ನೋಡಿ. ಅದರ ಒಳಗಿನ ಬಟನ್ ಒತ್ತಿ.`)}`);
  }
  if (R.phase === 'cart') { ring('cart'); return say(`${prefix} ${L("Neeche hare patte par 'View cart' likha hai. Peele gole ke andar dabaiye.", "The green bar below says 'View cart'. Tap inside the yellow circle.", "ಕೆಳಗಿನ ಹಸಿರು ಪಟ್ಟಿಯಲ್ಲಿ 'View cart' ಎಂದಿದೆ. ಹಳದಿ ವೃತ್ತದ ಒಳಗೆ ಒತ್ತಿ.")}`); }
  if (R.phase === 'checkout') { if (S.ringKey) ring(S.ringKey); return say(`${prefix} ${LOOK_RING()}`); }
  if (R.phase === 'opening' || R.phase === 'comparing') return say(L('Dukaan khul rahi hai, bas ek pal.', 'The shop is opening, just a moment.', 'ಅಂಗಡಿ ತೆರೆಯುತ್ತಿದೆ, ಒಂದು ಕ್ಷಣ.'), { listen: false });
  return say(`${prefix} ${WHAT_NOW()}`);
}
const LOOK_RING = () => L('Peela gola dekhiye, uske andar wale button par dabaiye.', 'Look for the yellow circle and tap the button inside it.', 'ಹಳದಿ ವೃತ್ತ ನೋಡಿ, ಅದರ ಒಳಗಿನ ಬಟನ್ ಒತ್ತಿ.');
function realIdle() {
  clearTimeout(R.idle);
  if (!R.on || !['add', 'cart', 'checkout'].includes(R.phase)) return;
  R.idle = setTimeout(() => {
    if (!R.on || R.nudges >= 2) return;
    // she just gave a new instruction (timers can also fire late, in a batch): never talk over it
    if (Date.now() - (S.lastSayAt || 0) < 8000) return realIdle();
    R.nudges++;
    realRepeat(IM_HERE());
  }, 9000);
}
const LEAVE_IT = () => L('Theek hai, rehne dete hain.', 'Okay, let us leave it.', 'ಸರಿ, ಬಿಡೋಣ.');
function realQuit() {
  realEnd(); Shop.back();
  return leaveTo(LEAVE_IT(), S.queue.shift() || null);
}
function onShopTap(t) {
  if (E.on && t && (t.onTarget || t.key === 'send')) return sosSent();
  if (M.on && t && (t.onTarget || t.key === 'start')) return routeStarted();
  if (C.on && t && t.key === 'callmenu') return; // the menu is opening: the next step comes with the next screen
  if (C.on && t && (t.onTarget || (t.key && t.key === (C.kind === 'video' ? 'video' : 'dial')))) return callStarted();
  if (F.on && t) return foodTap(t);
  if (!R.on || !t) return;
  // in the list: tapping a product's ADD themselves = choosing it
  if (R.phase === 'pick' && /^p\d+(\.add)?$/.test(t.key || '')) {
    const p = shopNow?.products.find(x => x.key === t.key.replace('.add', ''));
    if (p) { interrupt(); const o = RS.asOption(p, R.spec.need); R.list = [o, ...R.list.filter(x => !RS.same(x, o))].slice(0, 2); return realChoose(o); }
  }
  if (t.onTarget || !['add', 'cart'].includes(R.phase)) return;
  if (!t.key || Date.now() - R.wrongAt < 4000) return; // scrolling, or one slip: let it be
  R.wrongAt = Date.now();
  interrupt();
  say(`${L('Ye nahi.', 'Not that one.', 'ಅದಲ್ಲ.')} ${IN_RING()}`, { rate: 0.75 });
}
window.addEventListener('bb-shop', (e) => onShop(e.detail));
window.addEventListener('bb-shoptap', (e) => onShopTap(e.detail));
// the call screen itself opened (native): the call is on, whatever tap we may have missed
window.addEventListener('bb-callup', () => { if (C.on) callStarted(); });
// the call screen closed: bring Bas Bolo back, and offer to try again if nobody picked up
window.addEventListener('bb-calldown', (e) => callEnded(e.detail || {}));
function callEnded({ status = '', talked = 'null' } = {}) {
  if (!C.live) return; // not a call we started (they called someone on their own)
  C.live = false;
  try { Shop.back(); } catch { /* old app */ }
  const name = C.person?.name || '';
  setTimeout(() => {
    if (talked === 'true') {
      S.stage = 'done'; renderCallCard(true, true);
      return say(L(`${name} se baat ho gayi. Aur kuch madad chahiye to boliye.`, `You talked to ${name}. Tell me if you need anything else.`, `${name} ಅವರ ಜೊತೆ ಮಾತಾಯಿತು. ಇನ್ನೇನಾದರೂ ಬೇಕಿದ್ದರೆ ಹೇಳಿ.`),
        { show: L('Baat ho gayi. Aur kuch chahiye?', 'Call done. Anything else?', 'ಮಾತಾಯಿತು. ಇನ್ನೇನಾದರೂ ಬೇಕೇ?') });
    }
    S.stage = 'callRetry'; renderCallCard(false);
    const why = talked === 'false' ? L(`${name} ne call nahi uthaya.`, `${name} did not pick up.`, `${name} ಅವರು ಕಾಲ್ ತೆಗೆಯಲಿಲ್ಲ.`) : L('Call band ho gayi.', 'The call ended.', 'ಕಾಲ್ ಮುಗಿಯಿತು.');
    return say(`${why} ${L('Kya main dobara call lagaun?', 'Shall I call again?', 'ಮತ್ತೆ ಕಾಲ್ ಮಾಡಲೇ?')}`, { show: `${why} ${L('Dobara lagaun?', 'Call again?', 'ಮತ್ತೆ ಮಾಡಲೇ?')}` });
  }, 700); // let Bas Bolo come to the front first, so the question is heard on its own screen
}
function callRetryHear(u, alts = []) {
  if (u.type === 'yes' || u.type === 'did' || u.type === 'doIt' || saysYes(alts)) return startRealCall();
  if (u.type === 'no' || u.type === 'quit') { S.stage = 'done'; return say(L('Theek hai. Jab baat karni ho, bas boliye.', 'Okay. Whenever you want to talk, just tell me.', 'ಸರಿ. ಮಾತನಾಡಬೇಕಾದಾಗ ಹೇಳಿ.')); }
  return say(L('Dobara call lagaun? Haan ya nahi boliye.', 'Shall I call again? Please say yes or no.', 'ಮತ್ತೆ ಕಾಲ್ ಮಾಡಲೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.'));
}
window.addEventListener('bb-guide', async (e) => {
  if (G.wait) return G.wait(e.detail); // a call / Maps asked for it (ensureGuide)
  const sp = R.pending;
  if (!sp) return;
  R.pending = null;
  if (e.detail) { Shop.back(); await wait(700); return realShop(sp); }
  S.stage = 'searching';
  await say(L('Koi baat nahi. Tab tak namoone ki dukaanon ke daam dikhati hoon.', 'No problem. Meanwhile I will show prices from sample shops.', 'ಪರವಾಗಿಲ್ಲ. ಅಲ್ಲಿಯವರೆಗೆ ಮಾದರಿ ಅಂಗಡಿಗಳ ಬೆಲೆ ತೋರಿಸುತ್ತೇನೆ.'), { listen: false });
  sp.fallback();
});

/* =================== 6. real calls (Android app): WhatsApp video call, phone call =================== */
// "Rahul ko video call karo", "beti ko phone lagao". We find the number (the helper from the welcome screens,
// or the phone's contacts), read the last digits back, open WhatsApp / the phone app, and ring the call button.
// The person presses it. Once the call starts we go quiet.
const C = { on: false, kind: 'voice', person: null, matches: [], pending: null, ringed: false };
const canRealCall = () => IS_NATIVE && !!Shop?.dial;
const digitsSay = (d) => String(d).split('').join(' ');
async function realCall(alts, nameOnly = false) {
  const want = Calls.parseCall(alts);
  if (nameOnly && C.kind) want.kind = C.kind; // "kisse?" -> "Rahul": keep the kind of call asked first
  S.task = 'call'; S.fails = 0; C.kind = want.kind;
  const h = RS.profile().helper || {};
  let person = null;
  if (h.number && want.relation && want.relation === h.relation) person = { name: h.name || h.relation, number: h.number };
  if (!person && h.number && want.name && h.name && Calls.nameKey(want.name) === Calls.nameKey(h.name)) person = { name: h.name, number: h.number };
  if (!person && (want.name || want.relation)) {
    if (!Shop.contactsAllowed()) {
      C.pending = alts; S.stage = 'opening';
      await say(L('Phone ke contacts mein naam dhoondhne ke liye ek baar ijazat chahiye. Agle dabbe mein Allow dabaiye.', 'To find the name in your phone contacts I need permission once. Tap Allow in the next box.',
        'ಫೋನ್ ಕಾಂಟ್ಯಾಕ್ಟ್‌ಗಳಲ್ಲಿ ಹೆಸರು ಹುಡುಕಲು ಒಮ್ಮೆ ಅನುಮತಿ ಬೇಕು. ಮುಂದಿನ ಡಬ್ಬದಲ್ಲಿ Allow ಒತ್ತಿ.'), { listen: false });
      if (C.pending === alts) Shop.askContacts();
      return;
    }
    let list = [];
    try { list = JSON.parse(Shop.contacts() || '[]'); } catch { /* none */ }
    let m = Calls.matchContacts(want.name || want.relation, list);
    if (!m.length && want.name && want.relation) m = Calls.matchContacts(want.relation, list); // saved as "Beta", "Papa"…
    if (m.length === 1 || (m.length > 1 && m[0].score > m[1].score)) person = m[0];
    else if (m.length > 1) {
      C.matches = m.slice(0, 3); S.stage = 'callPick'; renderCallPick();
      return say(L(`Contacts mein ${C.matches.length} naam mile: ${joinAnd(C.matches.map(c => c.name))}. Kaunse wale? Pehla, doosra ya teesra boliye.`,
        `I found ${C.matches.length} names in your contacts: ${joinAnd(C.matches.map(c => c.name))}. Which one? Say first, second or third.`,
        `ಕಾಂಟ್ಯಾಕ್ಟ್‌ಗಳಲ್ಲಿ ${C.matches.length} ಹೆಸರುಗಳು ಸಿಕ್ಕಿವೆ: ${joinAnd(C.matches.map(c => c.name))}. ಯಾರು? ಮೊದಲನೆಯವರು, ಎರಡನೆಯವರು ಅಥವಾ ಮೂರನೆಯವರು ಎಂದು ಹೇಳಿ.`),
        { show: L(`${C.matches.length} naam mile. Kaunse wale?`, `${C.matches.length} names found. Which one?`, `${C.matches.length} ಹೆಸರುಗಳು ಸಿಕ್ಕಿವೆ. ಯಾರು?`) });
    }
  }
  if (!person) {
    S.stage = 'callWho'; renderCallWho();
    if (!want.name && !want.relation) return say(L('Zaroor. Kisse baat karni hai? Unka naam boliye.', 'Sure. Who would you like to talk to? Please say their name.', 'ಖಂಡಿತ. ಯಾರ ಜೊತೆ ಮಾತನಾಡಬೇಕು? ಅವರ ಹೆಸರು ಹೇಳಿ.'));
    const who = want.name || Ob.relLabel(want.relation) || want.relation;
    return say(L(`Maaf kijiye, ${want.name || want.relation} naam ka number contacts mein nahi mila. Naam ek baar phir boliye, jaise contacts mein likha hai.`,
      `Sorry, I could not find a number for ${who} in your contacts. Please say the name once more, the way it is saved.`,
      `ಕ್ಷಮಿಸಿ, ${who} ಹೆಸರಿನ ನಂಬರ್ ಕಾಂಟ್ಯಾಕ್ಟ್‌ಗಳಲ್ಲಿ ಸಿಗಲಿಲ್ಲ. ಕಾಂಟ್ಯಾಕ್ಟ್‌ನಲ್ಲಿ ಇರುವಂತೆ ಹೆಸರನ್ನು ಇನ್ನೊಮ್ಮೆ ಹೇಳಿ.`));
  }
  return callConfirm(person);
}
function callConfirm(p) {
  C.person = p; S.stage = 'callConfirm'; renderCallCard();
  const last = Calls.lastDigits(p.number);
  const how = C.kind === 'video' ? 'WhatsApp par video call' : 'phone';
  const vid = C.kind === 'video';
  return say(L(`${p.name} ko ${how} karoon? Unka number ${digitsSay(last)} par khatam hota hai.`,
    `Shall I ${vid ? 'WhatsApp video call' : 'phone'} ${p.name}? Their number ends in ${digitsSay(last)}.`,
    `${p.name} ಅವರಿಗೆ ${vid ? 'WhatsApp ವಿಡಿಯೋ ಕಾಲ್' : 'ಫೋನ್ ಕಾಲ್'} ಮಾಡಲೇ? ಅವರ ನಂಬರ್ ${digitsSay(last)} ನಲ್ಲಿ ಕೊನೆಯಾಗುತ್ತದೆ.`),
    { show: L(`${p.name} ko ${C.kind === 'video' ? 'video call' : 'phone'} karoon? Number …${last}`, `${vid ? 'Video call' : 'Phone'} ${p.name}? Number …${last}`, `${p.name} ಅವರಿಗೆ ${vid ? 'ವಿಡಿಯೋ ಕಾಲ್' : 'ಕಾಲ್'} ಮಾಡಲೇ? ನಂಬರ್ …${last}`) });
}
function callConfirmHear(u, alts = []) {
  if (u.type === 'yes' || u.type === 'did' || u.type === 'doIt' || saysYes(alts)) return startRealCall();
  if (u.type === 'no' || u.type === 'quit') { S.stage = 'callWho'; renderCallWho(); return say(L('Theek hai. Kisse baat karni hai? Naam boliye.', 'Okay. Who would you like to talk to? Please say the name.', 'ಸರಿ. ಯಾರ ಜೊತೆ ಮಾತನಾಡಬೇಕು? ಹೆಸರು ಹೇಳಿ.')); }
  return say(L('Call lagaun? Haan ya nahi boliye.', 'Shall I call? Please say yes or no.', 'ಕಾಲ್ ಮಾಡಲೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.'));
}
function callPickHear(u, alts) {
  const opts = C.matches.map((c, i) => ({ ...c, id: `c${i}`, brand: c.name, price: -1 }));
  const picked = alts.map(a => B.pickOption(a, opts)).find(Boolean)
    || C.matches.find(c => alts.some(a => Calls.nameKey(a).length > 2 && Calls.nameKey(c.name).includes(Calls.nameKey(a).split(' ').pop())));
  if (picked) return callConfirm(C.matches.find(c => c.name === picked.name) || picked);
  if (u.type === 'no' || u.type === 'quit') return endChat();
  return say(L('Pehla, doosra ya teesra? Ya poora naam boliye.', 'First, second or third? Or say the full name.', 'ಮೊದಲನೆಯವರು, ಎರಡನೆಯವರು ಅಥವಾ ಮೂರನೆಯವರು? ಅಥವಾ ಪೂರ್ತಿ ಹೆಸರು ಹೇಳಿ.'));
}
async function startRealCall() {
  const p = C.person;
  if (C.kind === 'video' && !netOk()) return netOff(() => startRealCall()); // WhatsApp video needs the internet; a phone call does not
  C.ringed = false; S.stage = 'calling';
  renderCallCard(true);
  // the haldi ring on the call button needs the guide service: ask for it now if it is off
  const ringOk = await ensureGuide(C.kind === 'video' ? 'WhatsApp' : L('Phone ke app', 'the Phone app', 'ಫೋನ್ ಆ್ಯಪ್'));
  if (S.stage !== 'calling') return;
  if (C.kind === 'video') {
    await say(ringOk ? L('Theek hai, WhatsApp kholti hoon. Upar call wale button par peela gola dikhaungi.', 'Okay, opening WhatsApp. I will show a yellow circle on the call button at the top.', 'ಸರಿ, WhatsApp ತೆರೆಯುತ್ತೇನೆ. ಮೇಲಿನ ಕಾಲ್ ಬಟನ್ ಮೇಲೆ ಹಳದಿ ವೃತ್ತ ತೋರಿಸುತ್ತೇನೆ.')
      : L("Theek hai, WhatsApp kholti hoon. Wahan upar right mein phone wala button dabaiye, phir 'Video call' chuniye.", "Okay, opening WhatsApp. There, tap the phone button at the top right, then choose 'Video call'.",
        "ಸರಿ, WhatsApp ತೆರೆಯುತ್ತೇನೆ. ಅಲ್ಲಿ ಮೇಲೆ ಬಲಭಾಗದ ಫೋನ್ ಬಟನ್ ಒತ್ತಿ, ನಂತರ 'Video call' ಆರಿಸಿ."), { listen: false });
    if (S.stage !== 'calling') return;
    if (Shop.whatsapp(p.number, '')) { C.on = true; armCallTimeout(); return; }
    C.kind = 'voice'; // no WhatsApp: a normal call instead
  }
  await say(ringOk ? L('Theek hai, phone ka app kholti hoon. Number likh diya hai. Hare call button par peela gola dikhaungi.', 'Okay, opening the phone app. The number is typed in. I will show a yellow circle on the green call button.',
    'ಸರಿ, ಫೋನ್ ಆ್ಯಪ್ ತೆರೆಯುತ್ತೇನೆ. ನಂಬರ್ ಬರೆದಿದ್ದೇನೆ. ಹಸಿರು ಕಾಲ್ ಬಟನ್ ಮೇಲೆ ಹಳದಿ ವೃತ್ತ ತೋರಿಸುತ್ತೇನೆ.')
    : L('Theek hai, phone ka app kholti hoon. Number likh diya hai. Neeche hara call button dabaiye.', 'Okay, opening the phone app. The number is typed in. Tap the green call button below.',
      'ಸರಿ, ಫೋನ್ ಆ್ಯಪ್ ತೆರೆಯುತ್ತೇನೆ. ನಂಬರ್ ಬರೆದಿದ್ದೇನೆ. ಕೆಳಗಿನ ಹಸಿರು ಕಾಲ್ ಬಟನ್ ಒತ್ತಿ.'), { listen: false });
  if (S.stage !== 'calling') return;
  if (!Shop.dial(p.number)) return say(PHONE_FAIL(), { listen: false });
  C.on = true; armCallTimeout();
}
function armCallTimeout() {
  clearTimeout(C.timer);
  C.timer = setTimeout(() => { if (C.on) { C.on = false; ring(''); S.stage = 'done'; } }, 45000);
}
function onCallScreen(scr) {
  const has = (k) => scr.buttons?.some(b => b.key === k);
  if (scr.app === 'whatsapp' && C.kind === 'video') {
    if (has('video')) {
      if (C.ringed === 'video') return;
      const menu = C.ringed === 'menu';
      C.ringed = 'video'; ring('video');
      return say(menu ? L("Ek chhota menu khula hai. Usme 'Video call' par peela gola hai. Use dabaiye.", "A small menu has opened. The yellow circle is on 'Video call'. Tap it.", "ಒಂದು ಚಿಕ್ಕ ಮೆನು ತೆರೆದಿದೆ. ಅದರಲ್ಲಿ 'Video call' ಮೇಲೆ ಹಳದಿ ವೃತ್ತವಿದೆ. ಅದನ್ನು ಒತ್ತಿ.")
        : L('WhatsApp mein upar video call wale button par peela gola hai. Use dabaiye, video call lag jaayegi.', 'In WhatsApp, the yellow circle is on the video call button at the top. Tap it and the video call will start.',
          'WhatsApp ನಲ್ಲಿ ಮೇಲಿನ ವಿಡಿಯೋ ಕಾಲ್ ಬಟನ್ ಮೇಲೆ ಹಳದಿ ವೃತ್ತವಿದೆ. ಅದನ್ನು ಒತ್ತಿ, ವಿಡಿಯೋ ಕಾಲ್ ಶುರುವಾಗುತ್ತದೆ.'), { listen: false });
    }
    // newer WhatsApp: one phone button at the top that opens a little menu
    if (has('callmenu') && C.ringed !== 'menu') {
      const again = C.ringed === 'video'; // the menu closed without a choice
      C.ringed = 'menu'; ring('callmenu');
      return say(again ? L("Upar phone wale button ko phir se dabaiye, aur 'Video call' chuniye.", "Tap the phone button at the top again, and choose 'Video call'.", "ಮೇಲಿನ ಫೋನ್ ಬಟನ್ ಮತ್ತೆ ಒತ್ತಿ, 'Video call' ಆರಿಸಿ.")
        : WA_MENU(), { listen: false });
    }
    return;
  }
  const key = scr.app === 'dialer' ? 'dial' : has('voice') ? 'voice' : 'callmenu';
  if (!has(key) || C.ringed === key || (C.ringed && !(C.ringed === 'callmenu' && key === 'voice'))) return;
  const fromMenu = C.ringed === 'callmenu';
  C.ringed = key;
  ring(key);
  if (key === 'callmenu') return say(WA_MENU(), { listen: false });
  say(fromMenu ? L("Ek chhota menu khula hai. Usme 'Voice call' par peela gola hai. Use dabaiye.", "A small menu has opened. The yellow circle is on 'Voice call'. Tap it.", "ಒಂದು ಚಿಕ್ಕ ಮೆನು ತೆರೆದಿದೆ. ಅದರಲ್ಲಿ 'Voice call' ಮೇಲೆ ಹಳದಿ ವೃತ್ತವಿದೆ. ಅದನ್ನು ಒತ್ತಿ.")
    : L('Neeche hare call button par peela gola hai. Use dabaiye, call lag jaayegi.', 'The yellow circle is on the green call button below. Tap it and the call will go through.', 'ಕೆಳಗಿನ ಹಸಿರು ಕಾಲ್ ಬಟನ್ ಮೇಲೆ ಹಳದಿ ವೃತ್ತವಿದೆ. ಅದನ್ನು ಒತ್ತಿ, ಕಾಲ್ ಹೋಗುತ್ತದೆ.'), { listen: false });
}
const WA_MENU = () => L('WhatsApp khul gaya. Upar right mein phone wale button par peela gola hai. Use dabaiye, ek chhota menu khulega.', 'WhatsApp is open. The yellow circle is on the phone button at the top right. Tap it and a small menu will open.',
  'WhatsApp ತೆರೆದಿದೆ. ಮೇಲೆ ಬಲಭಾಗದ ಫೋನ್ ಬಟನ್ ಮೇಲೆ ಹಳದಿ ವೃತ್ತವಿದೆ. ಅದನ್ನು ಒತ್ತಿ, ಒಂದು ಚಿಕ್ಕ ಮೆನು ತೆರೆಯುತ್ತದೆ.');
const PHONE_FAIL = () => L('Maaf kijiye, phone ka app nahi khul paaya.', 'Sorry, the phone app did not open.', 'ಕ್ಷಮಿಸಿ, ಫೋನ್ ಆ್ಯಪ್ ತೆರೆಯಲಿಲ್ಲ.');
function callStarted() {
  C.on = false; clearTimeout(C.timer); ring('');
  const p = C.person;
  if (p && !p.sos) histAdd({ kind: 'call', title: L(`${p.name} ko ${C.kind === 'video' ? 'video call' : 'phone'}`, `${C.kind === 'video' ? 'Video call' : 'Phone'} ${p.name}`, `${p.name} ಅವರಿಗೆ ${C.kind === 'video' ? 'ವಿಡಿಯೋ ಕಾಲ್' : 'ಕಾಲ್'}`), sub: C.kind === 'video' ? 'WhatsApp' : 'Phone',
    say: C.kind === 'video' ? `${p.name} ko video call karni hai` : `${p.name} ko phone lagao` });
  interrupt(); S.stage = 'done'; C.live = true; renderCallCard(true, true);
  caption(''); showHeard(''); // quiet and out of the way: nothing of ours may cover their video call
}
function renderCallCard(going = false, started = false) {
  const p = C.person;
  if (!p) return;
  panel(`<div class="done-card"><div class="tick" style="background:${C.kind === 'video' ? '#25D366' : '#1F2A6B'}"><svg class="ic"><use href="#i-${C.kind === 'video' ? 'video' : 'call'}"/></svg></div>
    <h3>${esc(p.name)}</h3><p>${C.kind === 'video' ? 'WhatsApp video call' : 'Phone call'} · …${esc(Calls.lastDigits(p.number))}</p>
    <div class="stats"><span>${started ? L('Call ja rahi hai…', 'Calling…', 'ಕಾಲ್ ಹೋಗುತ್ತಿದೆ…') : going ? L('Call ka button aap dabayenge', 'You press the call button', 'ಕಾಲ್ ಬಟನ್ ನೀವೇ ಒತ್ತುತ್ತೀರಿ') : SAY_YES()}</span></div></div>`);
}
const SAY_YES = () => L("'Haan' boliye", "Say 'yes'", "'ಹೌದು' ಎಂದು ಹೇಳಿ");
function renderCallWho() {
  const h = RS.profile().helper;
  panel(`<div class="want"><span class="want-ic">📞</span><b>${C.kind === 'video' ? 'Video call' : 'Call'}</b><small>${L('Kisse baat karni hai? Naam boliye', 'Who to talk to? Say the name', 'ಯಾರ ಜೊತೆ ಮಾತನಾಡಬೇಕು? ಹೆಸರು ಹೇಳಿ')}</small>
    ${h?.number ? `<div class="chips"><button data-callhelper="1">${esc(h.name || Ob.relLabel(h.relation))} <small>(${esc(Ob.relLabel(h.relation) || '')})</small></button></div>` : ''}</div>`);
}
function renderCallPick() {
  panel(`<p class="opt-label">${L('Kaunse wale?', 'Which one?', 'ಯಾರು?')}</p>${C.matches.map((c, i) => `<button class="shoprow" data-callpick="${i}"><span class="mono" style="background:#1F2A6B14;color:#1F2A6B">${i + 1}</span>
    <span class="nm">${esc(c.name)}<small>…${esc(Calls.lastDigits(c.number))}</small></span></button>`).join('')}`);
}
window.addEventListener('bb-contacts', (e) => {
  const alts = C.pending;
  if (!alts) return;
  C.pending = null;
  if (e.detail) return realCall(alts);
  S.stage = 'callWho'; renderCallWho();
  say(L('Koi baat nahi. Contacts ke bina main sirf aapke helper ko call laga sakti hoon.', 'No problem. Without contacts I can only call your helper.', 'ಪರವಾಗಿಲ್ಲ. ಕಾಂಟ್ಯಾಕ್ಟ್‌ಗಳಿಲ್ಲದೆ ನಾನು ನಿಮ್ಮ ಸಹಾಯಕರಿಗೆ ಮಾತ್ರ ಕಾಲ್ ಮಾಡಬಲ್ಲೆ.'), { listen: false });
});

/* =================== 7. directions (Android app): Google Maps =================== */
// "India Gate jaana hai" -> we confirm the place, open Google Maps with the route ready, and ring Start.
// Google Maps then speaks the way. The person presses Start.
const M = { on: false, place: null, mode: 'drive', ringed: false };
const canMaps = () => IS_NATIVE && !!Shop?.maps;
const MODE_SAY_HI = { drive: 'gaadi', walk: 'paidal', transit: 'bus ya metro' };
const MODE_SAY = new Proxy({}, { get: (t, k) => L(MODE_SAY_HI, { drive: 'by car', walk: 'walking', transit: 'by bus or metro' }, { drive: 'ವಾಹನದಲ್ಲಿ', walk: 'ನಡೆದು', transit: 'ಬಸ್ ಅಥವಾ ಮೆಟ್ರೋದಲ್ಲಿ' })[k] });
function realRoute(alts, placeOnly = false) {
  const r = Maps.parseRoute(placeOnly ? alts.map(a => `${a} jaana hai`) : alts);
  if (!placeOnly) M.mode = r.mode;
  S.task = 'map'; S.fails = 0;
  if (!r.place) {
    S.stage = 'mapWhere'; renderMap();
    return say(L('Zaroor. Kahan jaana hai? Jagah ka naam boliye, jaise India Gate ya paas ka hospital.', 'Sure. Where do you want to go? Say the name of the place, like India Gate or the nearby hospital.',
      'ಖಂಡಿತ. ಎಲ್ಲಿಗೆ ಹೋಗಬೇಕು? ಜಾಗದ ಹೆಸರು ಹೇಳಿ, ಉದಾಹರಣೆಗೆ ವಿಧಾನಸೌಧ ಅಥವಾ ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆ.'), { show: L('Kahan jaana hai?', 'Where to?', 'ಎಲ್ಲಿಗೆ ಹೋಗಬೇಕು?') });
  }
  M.place = r.place; S.stage = 'mapConfirm'; renderMap();
  const where = r.place === 'Home' ? L('ghar', 'home', 'ಮನೆ') : r.place;
  const mode = M.mode === 'drive' ? '' : MODE_SAY[M.mode];
  return say(L(`${where} ka raasta dikhaun? ${M.mode === 'drive' ? '' : MODE_SAY[M.mode] + ' wala. '}Haan ya nahi boliye.`, `Shall I show the way to ${where}${mode ? `, ${mode}` : ''}? Please say yes or no.`,
    `${where} ಗೆ ದಾರಿ ತೋರಿಸಲೇ?${mode ? ` ${mode}.` : ''} ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.`),
    { show: L(`${where} ka raasta dikhaun?`, `Show the way to ${where}?`, `${where} ಗೆ ದಾರಿ ತೋರಿಸಲೇ?`) });
}
// "haan" anywhere in the answer is a yes, whatever comes with it ("haan lagao bhai", "haan bolo na"): call and edit confirms
const YES_WORD = /(^|[\s,.!?])(haan|haa|han|ha|hanji|haanji|ji haan|bilkul|zaroor|ok|okay|theek hai|yes|yeah|sure|हां|हाँ|हा|हांजी|जी हां|बिल्कुल|ज़रूर|जरूर|ठीक है|ಹೌದು|ಸರಿ)(?=$|[\s,.!?])/i;
const NO_WORD = /(^|[\s,.!?])(nahi|nahin|na|mat|no|not|नहीं|नही|मत|ಇಲ್ಲ|ಬೇಡ)(?=$|[\s,.!?])/i;
const saysYes = (alts) => alts.some(a => YES_WORD.test(String(a)) && !NO_WORD.test(String(a).replace(/\b(bol|dikhao|batao)\s+na\b|(बोल|दिखाओ|बताओ)\s+ना/gi, '')));
function mapConfirmHear(u, alts) {
  if (u.type === 'yes' || u.type === 'did' || u.type === 'doIt') return startRoute();
  if (u.type === 'no' || u.type === 'quit') { S.stage = 'mapWhere'; renderMap(); return say(L('Theek hai. Kahan jaana hai? Jagah ka naam phir se boliye.', 'Okay. Where do you want to go? Say the name of the place again.', 'ಸರಿ. ಎಲ್ಲಿಗೆ ಹೋಗಬೇಕು? ಜಾಗದ ಹೆಸರು ಮತ್ತೆ ಹೇಳಿ.')); }
  const r = Maps.parseRoute(alts);
  if (r.place && r.place !== M.place) return realRoute(alts);
  return say(L('Raasta dikhaun? Haan ya nahi boliye.', 'Shall I show the way? Please say yes or no.', 'ದಾರಿ ತೋರಿಸಲೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.'));
}
async function startRoute() {
  if (!netOk()) return netOff(() => startRoute());
  M.ringed = false; S.stage = 'calling';
  renderMap(true);
  await ensureGuide('Google Maps');
  if (S.stage !== 'calling') return;
  await say(L('Theek hai, Google Maps kholti hoon. Raasta ban jaaye to neeche Start button dikhaungi.', 'Okay, opening Google Maps. When the route is ready I will show you the Start button below.',
    'ಸರಿ, Google Maps ತೆರೆಯುತ್ತೇನೆ. ದಾರಿ ಸಿದ್ಧವಾದಾಗ ಕೆಳಗಿನ Start ಬಟನ್ ತೋರಿಸುತ್ತೇನೆ.'), { listen: false });
  if (S.stage !== 'calling') return;
  if (!Shop.maps(M.place, M.mode)) { S.stage = 'done'; return say(L('Maaf kijiye, Google Maps nahi khul paaya.', 'Sorry, Google Maps did not open.', 'ಕ್ಷಮಿಸಿ, Google Maps ತೆರೆಯಲಿಲ್ಲ.'), { listen: false }); }
  M.on = true;
  clearTimeout(M.timer);
  M.timer = setTimeout(() => { if (M.on) { M.on = false; ring(''); S.stage = 'done'; } }, 60000);
}
function onMapScreen(scr) {
  if (M.ringed || !scr.buttons?.some(b => b.key === 'start')) return;
  M.ringed = true;
  ring('start');
  say(L('Raasta taiyaar hai. Neeche Start button par peela gola hai. Use dabaiye, phir Google Maps bolkar raasta batayega.', 'The route is ready. The yellow circle is on the Start button below. Tap it, then Google Maps will tell you the way.',
    'ದಾರಿ ಸಿದ್ಧವಾಗಿದೆ. ಕೆಳಗಿನ Start ಬಟನ್ ಮೇಲೆ ಹಳದಿ ವೃತ್ತವಿದೆ. ಅದನ್ನು ಒತ್ತಿ, ನಂತರ Google Maps ದಾರಿ ಹೇಳುತ್ತದೆ.'), { listen: false });
}
function routeStarted() {
  M.on = false; clearTimeout(M.timer); ring('');
  if (M.place && M.place !== 'Home') histAdd({ kind: 'maps', title: L(`${M.place} ka raasta`, `Way to ${M.place}`, `${M.place} ಗೆ ದಾರಿ`), sub: 'Google Maps', say: `${M.place} jaana hai` });
  interrupt(); S.stage = 'done'; renderMap(true, true);
  caption(L('Google Maps raasta bata raha hai…', 'Google Maps is showing the way…', 'Google Maps ದಾರಿ ಹೇಳುತ್ತಿದೆ…'));
}
function renderMap(going = false, started = false) {
  const where = M.place === 'Home' ? L('Ghar', 'Home', 'ಮನೆ') : M.place;
  panel(`<div class="done-card"><div class="tick" style="background:#1A73E8"><svg class="ic"><use href="#i-pin"/></svg></div>
    <h3>${where ? esc(where) : L('Kahan jaana hai?', 'Where to?', 'ಎಲ್ಲಿಗೆ ಹೋಗಬೇಕು?')}</h3><p>Google Maps · ${esc(MODE_SAY[M.mode])}</p>
    <div class="stats"><span>${started ? L('Raasta shuru…', 'On the way…', 'ದಾರಿ ಶುರು…') : going ? L('Start ka button aap dabayenge', 'You press Start', 'Start ಬಟನ್ ನೀವೇ ಒತ್ತುತ್ತೀರಿ') : where ? SAY_YES() : L('Jagah ka naam boliye', 'Say the place', 'ಜಾಗದ ಹೆಸರು ಹೇಳಿ')}</span></div></div>`);
}

/* =================== the ring needs the guide service: ask once, at the moment it is needed =================== */
const G = { wait: null, t: null };
// true if the haldi ring can be drawn in other apps; asks for the accessibility permission once if not
async function ensureGuide(where) {
  if (!IS_NATIVE || !Shop?.status) return false;
  let st = {};
  try { st = JSON.parse(Shop.status()); } catch { /* old app */ }
  if (st.guide) return true;
  if (st.guideAvailable === false) return false; // lite APK: spoken steps only, nothing to ask for
  if (R.askedGuide) return false;
  R.askedGuide = true;
  await say(L(`${where} mein sahi button par peela gola dikhane ke liye mujhe ek baar ijazat chahiye. Agli screen par 'Bas Bolo: button dikhana' chalu kijiye, phir wapas aaiye.`,
    `To show a yellow circle on the right button in ${where}, I need permission once. On the next screen turn on 'Bas Bolo: button dikhana', then come back.`,
    `${where} ನಲ್ಲಿ ಸರಿಯಾದ ಬಟನ್ ಮೇಲೆ ಹಳದಿ ವೃತ್ತ ತೋರಿಸಲು ಒಮ್ಮೆ ಅನುಮತಿ ಬೇಕು. ಮುಂದಿನ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ 'Bas Bolo: button dikhana' ಆನ್ ಮಾಡಿ, ನಂತರ ಹಿಂದೆ ಬನ್ನಿ.`),
    { listen: false, show: L('Peela gola dikhane ke liye ek baar ijazat chahiye.', 'I need permission once to show the yellow circle.', 'ಹಳದಿ ವೃತ್ತ ತೋರಿಸಲು ಒಮ್ಮೆ ಅನುಮತಿ ಬೇಕು.') });
  return new Promise((res) => {
    G.wait = (on) => { G.wait = null; clearTimeout(G.t); res(!!on); };
    G.t = setTimeout(() => G.wait && G.wait(false), 120000);
    Shop.openGuideSettings();
  });
}

/* =================== 8. recipes, step by step (Claude) =================== */
// "Paneer ki sabzi kaise banate hain?" -> Claude writes a simple home recipe. Bas Bolo reads what is needed, then one
// step at a time, waiting for "aage" (hands are busy in the kitchen). Real YouTube videos of the dish load alongside.
const K = { dish: '', data: null, step: -1, videos: null, videosP: null, videosShown: false, vq: '' };
const STEP_WORD = 'Step';
const stepW = () => L(STEP_WORD, 'Step', 'ಹಂತ');
const SAY_NEXT = () => L("'aage' boliye", "say 'next'", "'ಮುಂದೆ' ಎಂದು ಹೇಳಿ");
async function recipeFlow(alts, dish = '', dishHi = '') {
  interrupt();
  S.task = 'recipe'; S.fails = 0;
  dish = String(dish || '').trim();
  if (!netOk()) return netOff(() => recipeFlow(alts, dish, dishHi));
  const q = `${dish || (S.rawAlts || alts)[0]} recipe ${L('hindi', '', 'kannada')}`.trim();
  const vidhi = () => L(`${dish || 'is'} ki vidhi`, `the ${dish || 'recipe'} recipe`.replace('the recipe recipe', 'the recipe'), `${dish || 'ಇದರ'} ಅಡುಗೆ ವಿಧಾನ`);
  if (!AI.ready) return openSearch(q, vidhi());
  Object.assign(K, { dish, data: null, step: -1, videos: null, videosShown: false, vq: q });
  if (dish && dishHi) Voice.learn(dish, dishHi);
  S.stage = 'searching'; renderRecipeLoading();
  const p = ai('recipe', { heard: alts, dish }, 45000);
  K.videosP = ai('videos', { query: q, kind: 'recipe' }, 45000).then((r) => {
    K.videos = r?.videos || [];
    if (S.stage === 'recipe' && K.videosShown) renderRecipe();
    return K.videos;
  });
  await say(dish ? L(`Zaroor! ${cap(dish)} banana sikhati hoon. Bas ek pal, vidhi taiyaar kar rahi hoon.`, `Sure! I will teach you how to make ${dish}. Just a moment, I am preparing the recipe.`, `ಖಂಡಿತ! ${dish} ಮಾಡುವುದನ್ನು ಹೇಳಿಕೊಡುತ್ತೇನೆ. ಒಂದು ಕ್ಷಣ, ವಿಧಾನ ಸಿದ್ಧಪಡಿಸುತ್ತಿದ್ದೇನೆ.`)
    : L('Zaroor! Bas ek pal, vidhi taiyaar kar rahi hoon.', 'Sure! Just a moment, I am preparing the recipe.', 'ಖಂಡಿತ! ಒಂದು ಕ್ಷಣ, ವಿಧಾನ ಸಿದ್ಧಪಡಿಸುತ್ತಿದ್ದೇನೆ.'),
    { listen: false, show: L('Ji zaroor, vidhi taiyaar kar rahi hoon…', 'Sure, preparing the recipe…', 'ಖಂಡಿತ, ವಿಧಾನ ಸಿದ್ಧಪಡಿಸುತ್ತಿದ್ದೇನೆ…') });
  const r = await p;
  if (S.stage !== 'searching' || S.task !== 'recipe') return;
  if (!r) return openSearch(q, vidhi()); // Claude did not answer (server down, or older server): YouTube still helps
  if (!r.found || !r.steps?.length) {
    S.stage = 'ask'; renderSuggest();
    return say(L('Maaf kijiye, iski vidhi abhi nahi bana paaya. Kisi aur cheez ka naam boliye.', 'Sorry, I could not make this recipe right now. Please name another dish.', 'ಕ್ಷಮಿಸಿ, ಈಗ ಇದರ ವಿಧಾನ ಸಿದ್ಧವಾಗಲಿಲ್ಲ. ಬೇರೆ ಅಡುಗೆಯ ಹೆಸರು ಹೇಳಿ.'));
  }
  K.data = r; K.dish = r.dish || dish; K.step = -1;
  histAdd({ kind: 'recipe', title: cap(K.dish), sub: L('Vidhi', 'Recipe', 'ಅಡುಗೆ ವಿಧಾನ'), say: `${K.dish} kaise banate hain` });
  Voice.learn(K.dish.toLowerCase(), r.dish_hi);
  S.stage = 'recipe'; renderRecipe();
  Voice.prefetch([stepSpeech(0)]);
  const time = r.minutes ? `Ise banane mein lagbhag ${r.minutes} minute lagte hain.` : '';
  const timeHi = r.minutes ? `इसे बनाने में लगभग ${r.minutes} मिनट लगते हैं।` : '';
  if (!I.isHindi()) {
    const t = r.minutes ? L('', `It takes about ${r.minutes} minutes.`, `ಮಾಡಲು ಸುಮಾರು ${r.minutes} ನಿಮಿಷ ಬೇಕು.`) : '';
    return say(L('', `${cap(K.dish)}. ${t} ${r.ingredients_say} When the ingredients are ready, say 'next' and I will tell you the first step.`,
      `${K.dish}. ${t} ${r.ingredients_say} ಸಾಮಗ್ರಿ ಸಿದ್ಧವಾದಾಗ 'ಮುಂದೆ' ಎಂದು ಹೇಳಿ, ಮೊದಲ ಹಂತ ಹೇಳುತ್ತೇನೆ.`),
    { show: L('', `${cap(K.dish)}: first check the ingredients. Say 'next' when ready.`, `${K.dish}: ಮೊದಲು ಸಾಮಗ್ರಿ ನೋಡಿ. ಸಿದ್ಧವಾದಾಗ 'ಮುಂದೆ' ಎಂದು ಹೇಳಿ.`) });
  }
  return say(`${cap(K.dish)}. ${time} ${r.ingredients_say} Saaman taiyaar ho jaaye to 'aage' boliye, main pehla step bataungi.`,
    { show: `${cap(K.dish)}: pehle saaman dekh lijiye. Taiyaar ho to 'aage' boliye.`,
      speech: `${r.dish_hi}। ${timeHi} ${r.ingredients_say_hi} सामान तैयार हो जाए तो 'आगे' बोलिए, मैं पहला स्टेप बताऊँगा।` });
}
function stepSpeech(i, leadHi = '') {
  const s = K.data.steps[i];
  if (!I.isHindi()) return `${leadHi} ${stepW()} ${i + 1}. ${s.say}${i === 0 ? ` ${L('', "When it is done, say 'next'.", "ಆದ ಮೇಲೆ 'ಮುಂದೆ' ಎಂದು ಹೇಳಿ.")}` : ''}`.trim();
  return `${leadHi} स्टेप ${i + 1}। ${s.say_hi}${i === 0 ? " हो जाए तो 'आगे' बोलिए।" : ''}`.trim();
}
function recipeStep(i, lead = ['', '']) {
  const steps = K.data.steps;
  if (i >= steps.length) return recipeDone();
  K.step = Math.max(0, i);
  renderRecipe();
  const s = steps[K.step];
  if (steps[K.step + 1]) Voice.prefetch([stepSpeech(K.step + 1)]);
  return say(`${lead[0]} ${stepW()} ${K.step + 1}. ${s.say}${K.step === 0 ? ` ${L("Ho jaaye to 'aage' boliye.", "When it is done, say 'next'.", "ಆದ ಮೇಲೆ 'ಮುಂದೆ' ಎಂದು ಹೇಳಿ.")}` : ''}`,
    { show: `${stepW()} ${K.step + 1}/${steps.length}: ${s.show}`, speech: I.isHindi() ? stepSpeech(K.step, lead[1]) : null });
}
function recipeDone() {
  K.step = K.data.steps.length;
  renderRecipe();
  return say(L(`Bas, ho gaya! ${cap(K.dish)} taiyaar hai. Garma garam parosiye. Video dekhna ho to 'video dikhao' boliye.`, `That is it! ${cap(K.dish)} is ready. Serve it hot. To watch a video, say 'show video'.`,
    `ಆಯ್ತು! ${K.dish} ಸಿದ್ಧವಾಗಿದೆ. ಬಿಸಿಬಿಸಿಯಾಗಿ ಬಡಿಸಿ. ವಿಡಿಯೋ ನೋಡಬೇಕಿದ್ದರೆ 'ವಿಡಿಯೋ ತೋರಿಸಿ' ಎಂದು ಹೇಳಿ.`),
    { show: L(`${cap(K.dish)} taiyaar hai! 🎉`, `${cap(K.dish)} is ready! 🎉`, `${K.dish} ಸಿದ್ಧ! 🎉`), speech: L(`बस, हो गया! ${K.data.dish_hi} तैयार है। गरमा गरम परोसिए। वीडियो देखना हो तो 'वीडियो दिखाओ' बोलिए।`, null, null) });
}
function endRecipe(line = L('Theek hai. Kuch aur chahiye to mic dabaiye.', 'Okay. Tap the mic if you need anything else.', 'ಸರಿ. ಇನ್ನೇನಾದರೂ ಬೇಕಿದ್ದರೆ ಮೈಕ್ ಒತ್ತಿ.')) {
  S.stage = 'ask'; S.task = 'shop'; renderSuggest();
  return say(line, { listen: false });
}
// something that is not about this recipe ("Raju ko call karo", "aloo paratha kaise banate hain")
const otherRequest = (u, alts) => Calls.isCall(alts) || u.type === 'call' || !!u.wants?.length || Md.musicIn(alts) !== null
  || Md.recipeIn(alts) !== null || (canMaps() && Maps.isRoute(alts));
async function recipeHear(u, alts) {
  const cmd = Md.stepCommand(alts);
  const pick = Md.videoPick(alts);
  if (K.videosShown && K.videos?.length && pick !== null && cmd !== 'next') return playVideo(K.videos[Math.max(0, pick)], false);
  if (cmd === 'video') return recipeVideos();
  if (cmd === 'stuff') return say(`${K.data.ingredients_say} ${L('Saaman ki list screen par hai.', 'The list of ingredients is on the screen.', 'ಸಾಮಗ್ರಿ ಪಟ್ಟಿ ಸ್ಕ್ರೀನ್ ಮೇಲಿದೆ.')}`,
    { speech: L(`${K.data.ingredients_say_hi} सामान की लिस्ट स्क्रीन पर है।`, null, null), show: L('Saaman ki list neeche hai.', 'The ingredients are listed below.', 'ಸಾಮಗ್ರಿ ಪಟ್ಟಿ ಕೆಳಗಿದೆ.') });
  if (cmd === 'again' || u.type === 'repeat') {
    if (K.step < 0) return say(`${K.data.ingredients_say} ${L("Taiyaar ho to 'aage' boliye.", "When you are ready, say 'next'.", "ಸಿದ್ಧವಾದಾಗ 'ಮುಂದೆ' ಎಂದು ಹೇಳಿ.")}`, { speech: L(`${K.data.ingredients_say_hi} तैयार हो तो 'आगे' बोलिए।`, null, null) });
    if (K.step >= K.data.steps.length) return recipeDone();
    return recipeStep(K.step, [L('Ji, phir se.', 'Sure, once more.', 'ಸರಿ, ಮತ್ತೊಮ್ಮೆ.'), 'जी, फिर से।']);
  }
  if (cmd === 'prev') return K.step <= 0 ? recipeStep(0, [L('Ye pehla hi step hai.', 'This is the first step.', 'ಇದೇ ಮೊದಲ ಹಂತ.'), 'ये पहला ही स्टेप है।'])
    : recipeStep(K.step - 1, [L('Theek hai, pichla step.', 'Okay, the previous step.', 'ಸರಿ, ಹಿಂದಿನ ಹಂತ.'), 'ठीक है, पिछला स्टेप।']);
  if (cmd === 'stop' || u.type === 'quit') return endRecipe();
  if (cmd === 'next' || u.type === 'yes' || u.type === 'did') {
    if (K.step >= K.data.steps.length) return endRecipe(L('Swaad lijiye! Kuch aur chahiye to mic dabaiye.', 'Enjoy! Tap the mic if you need anything else.', 'ಸವಿಯಿರಿ! ಇನ್ನೇನಾದರೂ ಬೇಕಿದ್ದರೆ ಮೈಕ್ ಒತ್ತಿ.'));
    return recipeStep(K.step + 1);
  }
  if (u.type === 'no') return say(L("Koi baat nahi, aaram se. Jab tayyar hon, 'aage' boliye.", "No problem, take your time. When you are ready, say 'next'.", "ಪರವಾಗಿಲ್ಲ, ನಿಧಾನವಾಗಿ. ಸಿದ್ಧವಾದಾಗ 'ಮುಂದೆ' ಎಂದು ಹೇಳಿ."));
  if (otherRequest(u, alts)) { S.stage = 'ask'; return handle(alts); }
  // a question about the recipe ("namak kitna daalna hai?"): Claude answers, with the current step as context
  if (AI.ready) {
    const r = await think(alts);
    if (r === 'stale') return;
    if (r?.say) return say(r.say, { speech: r.say_hi || null });
  }
  return say(L("Maaf kijiye, theek se samajh nahi paayi. Agla step sunne ke liye 'aage' boliye, ya 'phir se'.", "Sorry, I did not quite understand. Say 'next' for the next step, or 'again'.", "ಕ್ಷಮಿಸಿ, ಸರಿಯಾಗಿ ಅರ್ಥವಾಗಲಿಲ್ಲ. ಮುಂದಿನ ಹಂತಕ್ಕೆ 'ಮುಂದೆ' ಎಂದು ಹೇಳಿ, ಅಥವಾ 'ಮತ್ತೆ'."));
}
async function recipeVideos() {
  K.videosShown = true; renderRecipe();
  if (!K.videos) {
    say(L('Video dhoondh rahi hoon, bas ek pal.', 'Looking for videos, just a moment.', 'ವಿಡಿಯೋ ಹುಡುಕುತ್ತಿದ್ದೇನೆ, ಒಂದು ಕ್ಷಣ.'), { listen: false });
    await K.videosP;
    if (S.stage !== 'recipe') return;
    renderRecipe();
  }
  if (!K.videos?.length) return openSearch(K.vq, L(`${K.dish} ki vidhi`, `the ${K.dish} recipe`, `${K.dish} ಅಡುಗೆ ವಿಧಾನ`), true);
  $('#panel').querySelector('.vids')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  return say(L(`${K.videos.length} video mile. Pehla chalaoon? Ya jis par mann ho, us par dabaiye.`, `I found ${K.videos.length} videos. Shall I play the first? Or tap the one you like.`, `${K.videos.length} ವಿಡಿಯೋಗಳು ಸಿಕ್ಕಿವೆ. ಮೊದಲನೆಯದನ್ನು ಹಾಕಲೇ? ಅಥವಾ ಇಷ್ಟವಾದದ್ದರ ಮೇಲೆ ಒತ್ತಿ.`),
    { show: L(`${K.videos.length} video mile. Pehla chalaoon?`, `${K.videos.length} videos. Play the first?`, `${K.videos.length} ವಿಡಿಯೋಗಳು. ಮೊದಲನೆಯದು ಹಾಕಲೇ?`) });
}

/* =================== 9. bhajans and songs on YouTube =================== */
// "Bhajan sunao" -> "kaunse bhagwaan ka?" -> real videos (Claude searches YouTube; every link is checked) -> the person
// picks one (or says "haan") -> YouTube plays it. Without Claude: YouTube opens on the search.
const V = { list: [], label: '', query: '', kind: '' };
function musicFlow(m) {
  interrupt();
  S.task = 'music'; S.fails = 0; V.kind = m.kind;
  if (!m.query) {
    S.stage = 'musicWho';
    if (m.kind === 'bhajan') {
      renderDeities();
      return say(L('Zaroor! Kaunse bhagwaan ka bhajan sunna chahenge? Jaise Hanuman ji, Krishna ji, Shiv ji ya Durga Maa.', 'Sure! Which god\'s bhajans would you like to hear? Like Hanuman ji, Krishna, Shiva or Durga Maa.',
        'ಖಂಡಿತ! ಯಾವ ದೇವರ ಭಜನೆ ಕೇಳಬೇಕು? ಉದಾಹರಣೆಗೆ ಹನುಮಂತ, ಕೃಷ್ಣ, ಶಿವ ಅಥವಾ ದುರ್ಗಾ ದೇವಿ.'), { show: L('Kaunse bhagwaan ka bhajan sunenge?', 'Bhajans of which god?', 'ಯಾವ ದೇವರ ಭಜನೆ?') });
    }
    renderSongAsk();
    return say(L('Zaroor! Kaunsa gaana sunna hai? Gaane ka ya gaayak ka naam boliye, jaise Lata Mangeshkar ya Kishore Kumar.', 'Sure! Which song would you like? Say the song or the singer, like Lata Mangeshkar or Kishore Kumar.',
      'ಖಂಡಿತ! ಯಾವ ಹಾಡು ಕೇಳಬೇಕು? ಹಾಡಿನ ಅಥವಾ ಗಾಯಕರ ಹೆಸರು ಹೇಳಿ, ಉದಾಹರಣೆಗೆ ಡಾ. ರಾಜ್‌ಕುಮಾರ್ ಅಥವಾ ಎಸ್. ಪಿ. ಬಾಲಸುಬ್ರಹ್ಮಣ್ಯಂ.'), { show: L('Kaunsa gaana? Naam boliye.', 'Which song? Say the name.', 'ಯಾವ ಹಾಡು? ಹೆಸರು ಹೇಳಿ.') });
  }
  return findVideos(m.query, m.kind, m.deity ? bhajansOf(m.deity) : m.query, m.deity);
}
const bhajansOf = (d) => L(`${d.name} ke bhajan`, `${d.name} bhajans`, `${d.name} ಭಜನೆಗಳು`);
function musicWhoHear(u, alts) {
  if (u.type === 'no' || u.type === 'quit') return endChat();
  const m = Md.musicIn(alts) || Md.musicAnswer(alts);
  if (!m?.query) return say(V.kind === 'bhajan' ? L('Bhagwaan ka naam boliye, jaise Hanuman ji ya Krishna ji. Ya kisi par dabaiye.', 'Say the name of the god, like Hanuman ji or Krishna. Or tap one.', 'ದೇವರ ಹೆಸರು ಹೇಳಿ, ಉದಾಹರಣೆಗೆ ಹನುಮಂತ ಅಥವಾ ಕೃಷ್ಣ. ಅಥವಾ ಒಂದರ ಮೇಲೆ ಒತ್ತಿ.')
    : L('Gaane ya gaayak ka naam boliye.', 'Say the name of the song or the singer.', 'ಹಾಡಿನ ಅಥವಾ ಗಾಯಕರ ಹೆಸರು ಹೇಳಿ.'));
  if (V.kind === 'bhajan' && m.kind === 'song') { m.kind = 'bhajan'; m.query = `${m.query} bhajan`; }
  return musicFlow(m);
}
const YT_KEY = 'bb.yt';
function ytCache(query, list) {
  let all = {};
  try { all = JSON.parse(localStorage.getItem(YT_KEY) || '{}'); } catch { /* none */ }
  const k = query.toLowerCase();
  if (!list) { const hit = all[k]; return hit && Date.now() - hit.t < 3 * 864e5 ? hit.list : null; }
  all[k] = { t: Date.now(), list };
  try { localStorage.setItem(YT_KEY, JSON.stringify(all)); } catch { /* full */ }
  return list;
}
async function findVideos(query, kind, label, deity = null) {
  if (!netOk()) return netOff(() => findVideos(query, kind, label, deity));
  Object.assign(V, { query, kind, label, deity, list: [] });
  const cached = ytCache(query);
  if (cached) return showVideos(cached);
  if (!AI.ready) return openSearch(query, label);
  S.stage = 'searching'; renderVideosLoading();
  const p = ai('videos', { query, kind }, 40000);
  await say(L(`Achha, ${label}. Ek pal, achhe wale dhoondhti hoon.`, `Okay, ${label}. One moment, I am finding good ones.`, `ಸರಿ, ${label}. ಒಂದು ಕ್ಷಣ, ಒಳ್ಳೆಯವನ್ನು ಹುಡುಕುತ್ತೇನೆ.`),
    { listen: false, show: L(`${cap(label)} dhoondh rahi hoon…`, `Finding ${label}…`, `${label} ಹುಡುಕುತ್ತಿದ್ದೇನೆ…`) });
  const r = await p;
  if (S.stage !== 'searching' || S.task !== 'music') return;
  if (!r?.videos?.length) return openSearch(query, label);
  return showVideos(ytCache(query, r.videos));
}
function showVideos(list) {
  V.list = list; S.stage = 'videos';
  renderVideos();
  const what = V.kind === 'bhajan' ? L('bhajan', 'bhajans', 'ಭಜನೆಗಳು') : L('video', 'videos', 'ವಿಡಿಯೋಗಳು');
  return say(L(`${list.length} ${what} mile. Pehla chalaoon? Ya jo pasand ho, us par dabaiye.`, `I found ${list.length} ${what}. Shall I play the first? Or tap the one you like.`, `${list.length} ${what} ಸಿಕ್ಕಿವೆ. ಮೊದಲನೆಯದನ್ನು ಹಾಕಲೇ? ಅಥವಾ ಇಷ್ಟವಾದದ್ದರ ಮೇಲೆ ಒತ್ತಿ.`),
    { show: L(`${list.length} ${what} mile. Pehla chalaoon?`, `${list.length} ${what}. Play the first?`, `${list.length} ${what}. ಮೊದಲನೆಯದು ಹಾಕಲೇ?`) });
}
function videosHear(u, alts) {
  const pick = Md.videoPick(alts);
  if (pick !== null) return playVideo(V.list[Math.max(0, pick)] || V.list[0], true);
  if (u.type === 'yes' || u.type === 'did' || u.type === 'doIt') return playVideo(V.list[0], true);
  if (u.type === 'no' || u.type === 'quit') return endChat();
  const m = Md.musicIn(alts) || (Md.deityIn(alts) ? Md.musicAnswer(alts) : null);
  if (m?.query) return musicFlow(m);
  if (otherRequest(u, alts)) { S.stage = 'ask'; return handle(alts); }
  return say(L('Pehla chalaoon? Haan boliye, ya kisi aur par dabaiye.', 'Shall I play the first? Say yes, or tap another one.', 'ಮೊದಲನೆಯದನ್ನು ಹಾಕಲೇ? ಹೌದು ಎಂದು ಹೇಳಿ, ಅಥವಾ ಬೇರೆಯದರ ಮೇಲೆ ಒತ್ತಿ.'));
}
function openYt(url) {
  if (Shop?.youtube) return Shop.youtube(url);
  return !!window.open(url, '_blank', 'noopener');
}
// `done`: the conversation is over (music); a recipe stays open, to carry on with the steps after the video
async function playVideo(v, done) {
  if (!v) return;
  if (done) { S.stage = 'done'; renderVideos(v); histAdd({ kind: 'music', title: cap(V.label), sub: 'YouTube', say: `${V.label} sunaao` }); }
  await say(L('YouTube khol rahi hoon. Wapas aana ho to mujhe dabaiye.', 'Opening YouTube. Tap me to come back.', 'YouTube ತೆರೆಯುತ್ತಿದ್ದೇನೆ. ಹಿಂದೆ ಬರಲು ನನ್ನನ್ನು ಒತ್ತಿ.'), { listen: false });
  openYt(Md.ytWatch(v.id));
}
async function openSearch(query, label, keepStage = false) {
  if (!keepStage) { S.stage = 'done'; renderSuggest(); }
  await say(L(`YouTube par ${label} khol rahi hoon. Jo pasand aaye, us par dabaiye.`, `Opening ${label} on YouTube. Tap the one you like.`, `YouTube ನಲ್ಲಿ ${label} ತೆರೆಯುತ್ತಿದ್ದೇನೆ. ಇಷ್ಟವಾದದ್ದರ ಮೇಲೆ ಒತ್ತಿ.`), { listen: false });
  openYt(Md.ytSearch(query));
}

/* =================== 10. no internet: say so, and switch it on when asked =================== */
// "Aapka internet dheema ya band hai..." Before anything that needs the internet. If the person says "haan / tu kar de",
// Android's internet panel opens and the guide service switches on Wi-Fi (or mobile data) for them; then we carry on
// with what they asked for.
const NET = { pending: null, timer: null };
function netNow() {
  if (IS_NATIVE && Shop?.net) { try { return JSON.parse(Shop.net()); } catch { /* old app */ } }
  return { online: navigator.onLine, validated: navigator.onLine };
}
const netOk = () => { const n = netNow(); return !!n.online && n.validated !== false; };
function netOff(retry) {
  NET.pending = retry || null;
  S.stage = 'netOff'; renderNetOff();
  watchNet(true);
  return say(L('Aapka internet dheema ya band lag raha hai. Kripya internet chalu kar lijiye, ya aap kahein to main chalu kar doon?', 'Your internet seems slow or off. Please turn it on, or shall I turn it on for you?',
    'ನಿಮ್ಮ ಇಂಟರ್ನೆಟ್ ನಿಧಾನವಾಗಿದೆ ಅಥವಾ ಆಫ್ ಆಗಿದೆ. ದಯವಿಟ್ಟು ಆನ್ ಮಾಡಿ, ಅಥವಾ ನಾನೇ ಆನ್ ಮಾಡಲೇ?'),
    { show: L('Internet dheema ya band hai. Kya main chalu kar doon?', 'Internet is slow or off. Shall I turn it on?', 'ಇಂಟರ್ನೆಟ್ ನಿಧಾನ ಅಥವಾ ಆಫ್. ನಾನು ಆನ್ ಮಾಡಲೇ?') });
}
const NET_LATER = () => L('Theek hai. Internet chalu ho jaaye to mujhe phir se boliye.', 'Okay. When the internet is on, tell me again.', 'ಸರಿ. ಇಂಟರ್ನೆಟ್ ಆನ್ ಆದ ಮೇಲೆ ಮತ್ತೆ ಹೇಳಿ.');
function netOffHear(u, alts) {
  if (u.type === 'yes' || u.type === 'doIt' || u.type === 'did' || Md.asksToDoIt(alts)) return turnNetOn();
  if (u.type === 'no' || u.type === 'quit') return netGiveUp(NET_LATER());
  return say(L('Internet chalu kar doon? Haan ya nahi boliye.', 'Shall I turn on the internet? Please say yes or no.', 'ಇಂಟರ್ನೆಟ್ ಆನ್ ಮಾಡಲೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.'));
}
function netGiveUp(line) {
  clearInterval(NET.timer); NET.pending = null;
  S.stage = 'ask'; renderSuggest();
  return say(line, { listen: false });
}
async function turnNetOn() {
  S.stage = 'netWait'; renderNetOff(true);
  if (!IS_NATIVE || !Shop?.netOn) {
    await say(L('Phone ki settings mein Wi-Fi ya Mobile data chalu kijiye. Internet aate hi main aage badhungi.', 'Turn on Wi-Fi or Mobile data in the phone settings. As soon as the internet is back, I will carry on.',
      'ಫೋನ್ ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ Wi-Fi ಅಥವಾ Mobile data ಆನ್ ಮಾಡಿ. ಇಂಟರ್ನೆಟ್ ಬಂದ ತಕ್ಷಣ ಮುಂದುವರಿಯುತ್ತೇನೆ.'), { listen: false });
    return watchNet(false);
  }
  const how = Shop.netOn();
  if (how === 'none') {
    return netGiveUp(L('Wi-Fi aur mobile data dono chalu hain, phir bhi internet nahi aa raha. Shayad signal kamzor hai. Thodi der baad phir koshish kijiye.', 'Wi-Fi and mobile data are both on, but there is still no internet. Maybe the signal is weak. Please try again in a while.',
      'Wi-Fi ಮತ್ತು mobile data ಎರಡೂ ಆನ್ ಇವೆ, ಆದರೂ ಇಂಟರ್ನೆಟ್ ಬರುತ್ತಿಲ್ಲ. ಸಿಗ್ನಲ್ ಕಡಿಮೆ ಇರಬಹುದು. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಪ್ರಯತ್ನಿಸಿ.'));
  }
  const line = how === 'wifi' ? L('Theek hai, main Wi-Fi chalu kar rahi hoon.', 'Okay, I am turning on Wi-Fi.', 'ಸರಿ, Wi-Fi ಆನ್ ಮಾಡುತ್ತಿದ್ದೇನೆ.') : how === 'data' ? L('Theek hai, main mobile data chalu kar rahi hoon.', 'Okay, I am turning on mobile data.', 'ಸರಿ, mobile data ಆನ್ ಮಾಡುತ್ತಿದ್ದೇನೆ.')
    : L(`Internet ki settings khol rahi hoon. ${how === 'panel:wifi' ? 'Wi-Fi' : 'Mobile data'} ke saamne wala button dabaiye.`, `Opening the internet settings. Tap the switch next to ${how === 'panel:wifi' ? 'Wi-Fi' : 'Mobile data'}.`,
      `ಇಂಟರ್ನೆಟ್ ಸೆಟ್ಟಿಂಗ್ಸ್ ತೆರೆಯುತ್ತಿದ್ದೇನೆ. ${how === 'panel:wifi' ? 'Wi-Fi' : 'Mobile data'} ಎದುರಿನ ಬಟನ್ ಒತ್ತಿ.`);
  say(line, { listen: false });
  watchNet(false);
}
// polls until the internet works, then carries on with what they asked for
function watchNet(passive) {
  clearInterval(NET.timer);
  const t0 = Date.now();
  NET.timer = setInterval(() => {
    if (!['netOff', 'netWait'].includes(S.stage)) return clearInterval(NET.timer);
    if (netOk()) { clearInterval(NET.timer); return netBack(); }
    if (!passive && Date.now() - t0 > 25000) {
      clearInterval(NET.timer);
      try { Shop?.back(); } catch { /* app gone */ }
      netGiveUp(L('Abhi bhi internet nahi aa raha. Shayad signal kamzor hai. Thodi der baad phir koshish kijiye.', 'Still no internet. Maybe the signal is weak. Please try again in a while.', 'ಇನ್ನೂ ಇಂಟರ್ನೆಟ್ ಬರುತ್ತಿಲ್ಲ. ಸಿಗ್ನಲ್ ಕಡಿಮೆ ಇರಬಹುದು. ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಪ್ರಯತ್ನಿಸಿ.'));
    }
  }, 1000);
}
async function netBack() {
  const go = NET.pending; NET.pending = null;
  try { Shop?.back(); } catch { /* app gone */ }
  S.stage = 'ask';
  await say(L('Internet chalu ho gaya!', 'The internet is on!', 'ಇಂಟರ್ನೆಟ್ ಆನ್ ಆಯಿತು!'), { listen: !go });
  if (go && S.stage === 'ask') go();
}

/* =================== 11. emergency: a message to family, or 112 =================== */
// "Madad chahiye / tabiyat kharab hai" or the red tile. WhatsApp opens with the message written to the helper from the
// welcome; the person presses Send (haldi ring on it). We never send it for them. 112 opens in the dialer, same way.
const E = { on: false, ringed: false, timer: null };
const sosText = () => { const me = S.name ? S.name.replace(/ (ji|जी)$/i, '') : ''; return L(`🚨 Madad chahiye! ${S.name ? `Main ${S.name.replace(/ (ji|जी)$/i, '')} hoon. ` : ''}Mujhe turant madad chahiye. Please jaldi call karo ya ghar aao. (Bas Bolo se bheja)`,
  `🚨 I need help! ${me ? `This is ${me}. ` : ''}I need help right away. Please call me or come home quickly. (Sent from Bas Bolo)`,
  `🚨 ಸಹಾಯ ಬೇಕು! ${me ? `ನಾನು ${me}. ` : ''}ನನಗೆ ತಕ್ಷಣ ಸಹಾಯ ಬೇಕು. ದಯವಿಟ್ಟು ಬೇಗ ಕಾಲ್ ಮಾಡಿ ಅಥವಾ ಮನೆಗೆ ಬನ್ನಿ. (Bas Bolo ಇಂದ ಕಳುಹಿಸಲಾಗಿದೆ)`); };
function guideOn() {
  try { return !!JSON.parse(Shop?.status?.() || '{}').guide; } catch { return false; }
}
function emergencyFlow(sure) {
  interrupt();
  S.task = 'sos'; S.queue = [];
  const h = RS.profile().helper;
  renderSos();
  if (!h?.number) {
    S.stage = 'sosConfirm';
    return say(L('Ghabraiye mat, main yahin hoon. Ghar ke kisi ka number mere paas nahi hai. Kya main 112 par call lagaoon?', 'Do not worry, I am right here. I do not have a family number saved. Shall I call 112?',
      'ಗಾಬರಿಯಾಗಬೇಡಿ, ನಾನು ಇಲ್ಲೇ ಇದ್ದೇನೆ. ಮನೆಯವರ ನಂಬರ್ ನನ್ನ ಬಳಿ ಇಲ್ಲ. 112 ಗೆ ಕಾಲ್ ಮಾಡಲೇ?'),
      { show: L('Ghabraiye mat. Kya 112 par call lagaoon?', 'Do not worry. Shall I call 112?', 'ಗಾಬರಿಯಾಗಬೇಡಿ. 112 ಗೆ ಕಾಲ್ ಮಾಡಲೇ?') });
  }
  const who = h.name || Ob.relLabel(h.relation) || L('ghar wale', 'your family', 'ಮನೆಯವರು');
  if (sure) return sosSend();
  S.stage = 'sosConfirm';
  return say(L(`Ghabraiye mat, main yahin hoon. Kya main ${who} ko WhatsApp par emergency message likh doon? Ya 112 par call lagaoon?`, `Do not worry, I am right here. Shall I write an emergency message to ${who} on WhatsApp? Or shall I call 112?`,
    `ಗಾಬರಿಯಾಗಬೇಡಿ, ನಾನು ಇಲ್ಲೇ ಇದ್ದೇನೆ. ${who} ಅವರಿಗೆ WhatsApp ನಲ್ಲಿ ತುರ್ತು ಸಂದೇಶ ಬರೆಯಲೇ? ಅಥವಾ 112 ಗೆ ಕಾಲ್ ಮಾಡಲೇ?`),
    { show: L(`${who} ko emergency message bhejoon?`, `Send an emergency message to ${who}?`, `${who} ಅವರಿಗೆ ತುರ್ತು ಸಂದೇಶ ಕಳುಹಿಸಲೇ?`) });
}
function sosHear(u, alts) {
  const h = RS.profile().helper;
  const all = alts.join(' ');
  if (/112|ek ek do|एक एक दो|police|पुलिस|ambulance|एम्बुलेंस|ಪೊಲೀಸ್|ಆಂಬುಲೆನ್ಸ್/i.test(all)) return sos112();
  if (u.type === 'yes' || u.type === 'doIt' || Md.asksToDoIt(alts) || /message|bhejo|भेजो|मैसेज|send|ಸಂದೇಶ|ಕಳುಹಿಸಿ/i.test(all)) return h?.number ? sosSend() : sos112();
  if (u.type === 'no' || u.type === 'quit') return endChat();
  return say(h?.number ? L('Message bhejoon? Haan boliye. Ya 112 boliye.', 'Shall I send the message? Say yes. Or say 112.', 'ಸಂದೇಶ ಕಳುಹಿಸಲೇ? ಹೌದು ಎಂದು ಹೇಳಿ. ಅಥವಾ 112 ಎಂದು ಹೇಳಿ.')
    : L('112 par call lagaoon? Haan ya nahi boliye.', 'Shall I call 112? Please say yes or no.', '112 ಗೆ ಕಾಲ್ ಮಾಡಲೇ? ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.'));
}
async function sosSend() {
  const h = RS.profile().helper;
  const who = h.name || Ob.relLabel(h.relation) || L('unhe', 'them', 'ಅವರಿಗೆ');
  S.stage = 'calling'; renderSos(true);
  const ringOk = IS_NATIVE && guideOn();
  await say(L(`Theek hai. ${who} ko message likh rahi hoon. WhatsApp mein neeche hare Send button ko aap dabaiye.`, `Okay. I am writing the message to ${who}. In WhatsApp, press the green Send button below yourself.`,
    `ಸರಿ. ${who} ಅವರಿಗೆ ಸಂದೇಶ ಬರೆಯುತ್ತಿದ್ದೇನೆ. WhatsApp ನಲ್ಲಿ ಕೆಳಗಿನ ಹಸಿರು Send ಬಟನ್ ನೀವೇ ಒತ್ತಿ.`),
    { listen: false, show: L(`${who} ko message likh rahi hoon…`, `Writing to ${who}…`, `${who} ಅವರಿಗೆ ಬರೆಯುತ್ತಿದ್ದೇನೆ…`) });
  const ok = Shop?.whatsapp ? Shop.whatsapp(h.number, sosText()) : !!window.open(RS.waLink(h.number, sosText()) || '', '_blank');
  if (!ok) { S.stage = 'sosConfirm'; return say(L('WhatsApp nahi khul paaya. Kya main 112 par call lagaoon?', 'WhatsApp did not open. Shall I call 112?', 'WhatsApp ತೆರೆಯಲಿಲ್ಲ. 112 ಗೆ ಕಾಲ್ ಮಾಡಲೇ?')); }
  Object.assign(E, { on: ringOk, ringed: false });
  clearTimeout(E.timer); E.timer = setTimeout(() => { if (E.on) { E.on = false; ring(''); } }, 90000);
}
function onSosScreen(scr) {
  if (E.ringed || !scr.buttons?.some(b => b.key === 'send')) return;
  E.ringed = true;
  ring('send');
  say(L('Neeche hare Send button par peela gola hai. Use dabaiye, message chala jaayega.', 'The yellow circle is on the green Send button below. Press it and the message will go.', 'ಕೆಳಗಿನ ಹಸಿರು Send ಬಟನ್ ಮೇಲೆ ಹಳದಿ ವೃತ್ತವಿದೆ. ಅದನ್ನು ಒತ್ತಿ, ಸಂದೇಶ ಹೋಗುತ್ತದೆ.'), { listen: false });
}
async function sosSent() {
  E.on = false; clearTimeout(E.timer); ring('');
  const h = RS.profile().helper;
  S.stage = 'sosAfter'; renderSos(true, true);
  return say(L(`Message chala gaya. Kya ${h?.name || 'unhe'} ko phone bhi lagaoon?`, `The message has gone. Shall I also phone ${h?.name || 'them'}?`, `ಸಂದೇಶ ಹೋಯಿತು. ${h?.name || 'ಅವರಿಗೆ'} ಫೋನ್ ಕೂಡ ಮಾಡಲೇ?`),
    { show: L('Message chala gaya. Phone bhi lagaoon?', 'Message sent. Phone them too?', 'ಸಂದೇಶ ಹೋಯಿತು. ಫೋನ್ ಕೂಡ ಮಾಡಲೇ?') });
}
function sosAfterHear(u, alts) {
  const h = RS.profile().helper;
  if (/112/.test(alts.join(' '))) return sos112();
  if (u.type === 'yes' || u.type === 'doIt' || Md.asksToDoIt(alts)) {
    Object.assign(C, { person: { name: h.name || h.relation, number: h.number }, kind: 'voice', matches: [] });
    return startRealCall();
  }
  return endChat();
}
async function sos112() {
  S.stage = 'calling';
  Object.assign(C, { person: { name: '112 (Emergency)', number: '112', sos: true }, kind: 'voice', matches: [] });
  renderCallCard(true);
  await say(L('Theek hai, 112 laga rahi hoon. Phone ke app mein hara call button aap dabaiye.', 'Okay, dialing 112. Press the green call button in the phone app yourself.', 'ಸರಿ, 112 ಗೆ ಕಾಲ್ ಮಾಡುತ್ತಿದ್ದೇನೆ. ಫೋನ್ ಆ್ಯಪ್‌ನಲ್ಲಿ ಹಸಿರು ಕಾಲ್ ಬಟನ್ ನೀವೇ ಒತ್ತಿ.'), { listen: false });
  const ok = Shop?.dial ? Shop.dial('112') : !!window.open('tel:112', '_self');
  if (!ok) return say(L('Maaf kijiye, phone ka app nahi khul paaya. 1 1 2 par khud call kijiye.', 'Sorry, the phone app did not open. Please call 1 1 2 yourself.', 'ಕ್ಷಮಿಸಿ, ಫೋನ್ ಆ್ಯಪ್ ತೆರೆಯಲಿಲ್ಲ. ದಯವಿಟ್ಟು 1 1 2 ಗೆ ನೀವೇ ಕಾಲ್ ಮಾಡಿ.'), { listen: false });
  C.on = !!Shop?.dial; C.ringed = false;
  if (C.on) armCallTimeout();
}

/* =================== 12. food from a restaurant: Swiggy / Zomato =================== */
// "Biryani mangwa do", "Zomato se pizza order karo". We open the app on the dish (Swiggy's link carries the words;
// on Zomato we type them), then ring one button at a time: a restaurant, the dish's ADD, the customise sheet's
// "Add item", "Replace" if the cart holds another restaurant's food, View Cart, the address. We stop before the
// button that places the order or asks for money: that one is theirs (rule 3).
const F = { on: false, app: null, dish: '', say: '', phase: null, restos: [], restPick: 0, restName: '', pickDish: null, seen: [],
  tapped: false, cartAtTap: '', lastCart: '', typed: false, said: {}, timer: null, idle: null, nudges: 0 };
const FOOD_APPS = { swiggy: 'Swiggy', zomato: 'Zomato' };
function foodApps() {
  try { const st = JSON.parse(Shop.status()); return ['swiggy', 'zomato'].filter(a => st.food?.[a]); } catch { return []; }
}
const minsSay = (t) => L(String(t || '').replace(/(\d+)\s*[-–]\s*(\d+)\s*mins?/i, '$1 se $2 minute mein').replace(/^(\d+)\s*mins?$/i, '$1 minute mein'),
  String(t || '').replace(/(\d+)\s*[-–]\s*(\d+)\s*mins?/i, 'in $1 to $2 minutes').replace(/^(\d+)\s*mins?$/i, 'in $1 minutes'),
  String(t || '').replace(/(\d+)\s*[-–]\s*(\d+)\s*mins?/i, '$1 ರಿಂದ $2 ನಿಮಿಷದಲ್ಲಿ').replace(/^(\d+)\s*mins?$/i, '$1 ನಿಮಿಷದಲ್ಲಿ'));
const FOOD_HINT_HI = {
  what: 'Dish ka naam boliye, jaise biryani', opening: 'App khul raha hai…', search: 'Peele gole wale naam par dabaiye',
  restos: 'Restaurant chuniye · pehla ya doosra', menu: "Peele gole wale 'ADD' par dabaiye", custom: "Neeche 'Add item' dabaiye",
  replace: "Purana cart hatana ho to 'Replace' dabaiye", added: "Ab 'View Cart' dabaiye", checkout: 'Peele gole wala button dabaiye',
  done: 'Payment aap khud chuniye. PIN kabhi nahi.',
};
const FOOD_HINT_EN = {
  what: 'Say the dish, like biryani', opening: 'Opening the app…', search: 'Tap the name in the yellow circle',
  restos: 'Choose a restaurant · first or second', menu: "Tap 'ADD' in the yellow circle", custom: "Tap 'Add item' below",
  replace: "To clear the old cart, tap 'Replace'", added: "Now tap 'View Cart'", checkout: 'Tap the button in the yellow circle',
  done: 'You choose the payment. Never a PIN.',
};
const FOOD_HINT_KN = {
  what: 'ಅಡುಗೆಯ ಹೆಸರು ಹೇಳಿ, ಉದಾ. ಬಿರಿಯಾನಿ', opening: 'ಆ್ಯಪ್ ತೆರೆಯುತ್ತಿದೆ…', search: 'ಹಳದಿ ವೃತ್ತದಲ್ಲಿರುವ ಹೆಸರಿನ ಮೇಲೆ ಒತ್ತಿ',
  restos: 'ರೆಸ್ಟೋರೆಂಟ್ ಆರಿಸಿ · ಮೊದಲನೆಯದು ಅಥವಾ ಎರಡನೆಯದು', menu: "ಹಳದಿ ವೃತ್ತದಲ್ಲಿರುವ 'ADD' ಒತ್ತಿ", custom: "ಕೆಳಗಿನ 'Add item' ಒತ್ತಿ",
  replace: "ಹಳೆಯ ಕಾರ್ಟ್ ತೆಗೆಯಲು 'Replace' ಒತ್ತಿ", added: "ಈಗ 'View Cart' ಒತ್ತಿ", checkout: 'ಹಳದಿ ವೃತ್ತದಲ್ಲಿರುವ ಬಟನ್ ಒತ್ತಿ',
  done: 'ಪೇಮೆಂಟ್ ನೀವೇ ಆರಿಸಿ. PIN ಎಂದಿಗೂ ಇಲ್ಲ.',
};
const FOOD_HINT = new Proxy({}, { get: (t, k) => L(FOOD_HINT_HI, FOOD_HINT_EN, FOOD_HINT_KN)[k] });
function renderFood() {
  const rows = F.phase === 'restos' ? F.restos.map((r, i) => `<div class="shoprow${i === F.restPick ? ' best' : ''}"><span class="mono" style="background:#F2B7051f;color:#7A5B00">${i + 1}</span>
    <span class="nm">${esc(r.name)}<small>${esc([r.rating && `${r.rating} ★`, r.time].filter(Boolean).join(' · '))}</small></span></div>`).join('')
    : F.pickDish ? `<div class="shoprow best"><span class="mono" style="background:#F2B7051f;color:#7A5B00">🍽</span><span class="nm">${esc(F.pickDish.name)}<small>${esc(F.restName || FOOD_APPS[F.app] || '')}</small></span>${F.pickDish.price ? `<span class="amt">₹${F.pickDish.price}</span>` : ''}</div>` : '';
  panel(`<div class="shop-head"><span class="want-ic">🍲</span><span><small>${esc(FOOD_APPS[F.app] || L('Khana', 'Food', 'ಊಟ'))}</small><b>${esc(cap(F.say || L('Khana mangwana', 'Order food', 'ಊಟ ತರಿಸುವುದು')))}</b></span></div>
    ${rows}<p class="hint">${esc(FOOD_HINT[F.phase] || '')}</p>`);
}
async function foodFlow(f) {
  interrupt();
  S.queue = []; S.task = 'food'; S.fails = 0;
  if (!IS_NATIVE || !Shop?.food) {
    S.stage = 'done';
    return say(L('Restaurant se khana mangwana Bas Bolo ki phone wali app mein hota hai. Wahan main Swiggy ya Zomato kholkar har button dikhati hoon.', 'Ordering food from a restaurant works in the Bas Bolo phone app. There I open Swiggy or Zomato and show you every button.',
      'ರೆಸ್ಟೋರೆಂಟ್‌ನಿಂದ ಊಟ ತರಿಸುವುದು Bas Bolo ಫೋನ್ ಆ್ಯಪ್‌ನಲ್ಲಿ ಆಗುತ್ತದೆ. ಅಲ್ಲಿ ನಾನು Swiggy ಅಥವಾ Zomato ತೆರೆದು ಪ್ರತಿ ಬಟನ್ ತೋರಿಸುತ್ತೇನೆ.'), { listen: false });
  }
  const apps = foodApps();
  if (!apps.length) { S.stage = 'done'; return say(L('Is phone mein Swiggy ya Zomato nahi hai. Ghar mein kisi se ek daalwa lijiye, phir main madad karungi.', 'This phone does not have Swiggy or Zomato. Ask someone at home to install one, then I will help.',
    'ಈ ಫೋನ್‌ನಲ್ಲಿ Swiggy ಅಥವಾ Zomato ಇಲ್ಲ. ಮನೆಯಲ್ಲಿ ಯಾರಿಗಾದರೂ ಒಂದನ್ನು ಹಾಕಿಸಿ, ನಂತರ ನಾನು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ.'), { listen: false }); }
  if (!netOk()) return netOff(() => foodFlow(f));
  Object.assign(F, { app: f.app && apps.includes(f.app) ? f.app : apps[0], dish: f.dish || '', say: f.say || f.dish || '', phase: null, restos: [], pickDish: null, restName: '' });
  if (!F.dish) {
    S.stage = 'foodWhat'; F.phase = 'what'; renderFood();
    return say(L('Kya khana mangwana hai? Jaise biryani, pizza, dosa ya thali.', 'What would you like to order? Like biryani, pizza, dosa or a thali.', 'ಏನು ತರಿಸಬೇಕು? ಉದಾಹರಣೆಗೆ ಬಿರಿಯಾನಿ, ಪಿಜ್ಜಾ, ದೋಸೆ ಅಥವಾ ಊಟ.'), { show: L('Kya mangwana hai?', 'What to order?', 'ಏನು ತರಿಸಬೇಕು?') });
  }
  return foodOpen();
}
function foodWhatHear(u, alts) {
  if (u.type === 'no' || u.type === 'quit') return endChat();
  const f = Md.foodIn(alts);
  if (f?.app && foodApps().includes(f.app)) F.app = f.app;
  const d = f?.dish ? f : Md.dishAnswer(alts);
  if (!d?.dish) return say(L('Kya mangwana hai? Dish ka naam boliye, jaise biryani ya pizza.', 'What would you like? Say the dish, like biryani or pizza.', 'ಏನು ತರಿಸಬೇಕು? ಅಡುಗೆಯ ಹೆಸರು ಹೇಳಿ, ಉದಾ. ಬಿರಿಯಾನಿ ಅಥವಾ ಪಿಜ್ಜಾ.'));
  F.dish = d.dish; F.say = d.say || d.dish;
  return foodOpen();
}
async function foodOpen() {
  const name = FOOD_APPS[F.app];
  const guide = await ensureGuide(name);
  Object.assign(F, { on: guide, phase: 'opening', restos: [], restPick: 0, restName: '', pickDish: null, seen: [], tapped: false, cartAtTap: '', lastCart: '', typed: false, said: {}, nudges: 0 });
  S.stage = guide ? 'food' : 'done';
  renderFood();
  const other = foodApps().find(a => a !== F.app);
  const o = FOOD_APPS[other];
  await say(L(`Ji zaroor. ${name} mein ${F.say} dhoondhti hoon.${guide && other ? ` ${FOOD_APPS[other]} se chahiye to '${FOOD_APPS[other]}' boliye.` : ''}`,
    `Sure. I am looking for ${F.say} on ${name}.${guide && other ? ` If you want ${o} instead, say '${o}'.` : ''}`,
    `ಖಂಡಿತ. ${name} ನಲ್ಲಿ ${F.say} ಹುಡುಕುತ್ತೇನೆ.${guide && other ? ` ${o} ಬೇಕಿದ್ದರೆ '${o}' ಎಂದು ಹೇಳಿ.` : ''}`),
    { listen: false, show: L(`${name} mein ${F.say} dhoondh rahi hoon…`, `Looking for ${F.say} on ${name}…`, `${name} ನಲ್ಲಿ ${F.say} ಹುಡುಕುತ್ತಿದ್ದೇನೆ…`) });
  if (!Shop.food(F.app, F.dish)) { foodEnd(); S.stage = 'done'; return say(L(`Maaf kijiye, ${name} nahi khul paaya.`, `Sorry, ${name} did not open.`, `ಕ್ಷಮಿಸಿ, ${name} ತೆರೆಯಲಿಲ್ಲ.`), { listen: false }); }
  if (!guide) { S.stage = 'done'; return; }
  clearTimeout(F.timer);
  F.timer = setTimeout(() => { if (F.on && ['opening', 'search'].includes(F.phase)) say(L(`${name} mein ${F.say} ke restaurant abhi nahi dikhe. Shayad internet dheema hai. Thoda ruk kar 'dikhao' boliye.`, `No restaurants for ${F.say} on ${name} yet. Maybe the internet is slow. Wait a little and say 'show me'.`,
    `${name} ನಲ್ಲಿ ${F.say} ರೆಸ್ಟೋರೆಂಟ್‌ಗಳು ಇನ್ನೂ ಕಾಣಿಸಿಲ್ಲ. ಇಂಟರ್ನೆಟ್ ನಿಧಾನವಿರಬಹುದು. ಸ್ವಲ್ಪ ಕಾದು 'ತೋರಿಸಿ' ಎಂದು ಹೇಳಿ.`)); }, 20000);
  pollRefresh(() => F.on && ['opening', 'search'].includes(F.phase));
}
function foodEnd() {
  F.on = false; clearTimeout(F.timer); clearTimeout(F.idle);
  ring('');
}
function onFoodScreen(scr) {
  if (scr.screen === 'secure') {
    ring('');
    if (!F.said.secure) { F.said.secure = true; say(L('Is screen par main kuch nahi dekhti. PIN, OTP ya password sirf aap khud daaliye, kisi ko mat bataiye, mujhe bhi nahi.', 'I do not look at anything on this screen. Enter your PIN, OTP or password yourself, and tell no one, not even me.',
      'ಈ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ ನಾನು ಏನನ್ನೂ ನೋಡುವುದಿಲ್ಲ. PIN, OTP ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್ ನೀವೇ ಹಾಕಿ, ಯಾರಿಗೂ ಹೇಳಬೇಡಿ, ನನಗೂ ಬೇಡ.'), { listen: false }); }
    return;
  }
  if (['menu', 'restos', 'search'].includes(scr.screen)) F.lastCart = scr.cart?.label || '';
  if (scr.screen === 'payment') return foodFinish('payment');
  if (scr.screen === 'login' && !F.said.login) {
    F.said.login = true; ring('');
    return say(L(`${FOOD_APPS[F.app]} pehle aapka phone number maang raha hai. Number aur OTP aap khud daaliye, ya ghar mein kisi se madad lijiye. OTP main kabhi nahi padhti.`, `${FOOD_APPS[F.app]} is asking for your phone number first. Enter the number and OTP yourself, or ask someone at home for help. I never read the OTP.`,
      `${FOOD_APPS[F.app]} ಮೊದಲು ನಿಮ್ಮ ಫೋನ್ ನಂಬರ್ ಕೇಳುತ್ತಿದೆ. ನಂಬರ್ ಮತ್ತು OTP ನೀವೇ ಹಾಕಿ, ಅಥವಾ ಮನೆಯಲ್ಲಿ ಯಾರಾದರೂ ಸಹಾಯ ಪಡೆಯಿರಿ. ನಾನು OTP ಎಂದಿಗೂ ಓದುವುದಿಲ್ಲ.`), { listen: false });
  }
  if (scr.screen === 'replace') return foodReplace();
  if (scr.screen === 'custom') return foodCustom();
  if (['cart', 'address'].includes(scr.screen) && ['added', 'checkout'].includes(F.phase)) return foodCheckout(scr);
  if (['menu', 'custom', 'replace'].includes(F.phase) && F.tapped && scr.cart && (scr.cart.label || '') !== F.cartAtTap) return foodAdded();
  if (['opening', 'search'].includes(F.phase)) {
    if (scr.app === 'zomato' && scr.screen === 'search') return foodZomatoSearch(scr);
    if (scr.screen === 'restos' && scr.restos?.length) return foodRestos(scr);
  }
  if (scr.screen === 'menu' && ['opening', 'search', 'restos'].includes(F.phase)) return foodMenu(scr);
  if (F.phase === 'restos' && scr.screen === 'restos') {
    const want = F.restos[F.restPick];
    const cur = want && scr.restos?.find(r => r.name === want.name);
    if (cur && S.ringKey !== cur.key) { want.key = cur.key; ring(cur.key); } else if (!cur && S.ringKey) ring('');
  }
  if (['menu', 'custom', 'replace'].includes(F.phase) && scr.screen === 'menu') {
    if (F.phase !== 'menu') { F.phase = 'menu'; F.said.custom = F.said.replace = false; } // the sheet closed without adding
    const cur = F.pickDish && scr.dishes?.find(d => d.name === F.pickDish.name);
    if (cur && S.ringKey !== `${cur.key}.add`) { F.pickDish.key = cur.key; ring(`${cur.key}.add`); } else if (!cur && S.ringKey) ring('');
  }
}
// Zomato's link opens an empty search: we type the dish, then ring the suggestion "Biryani · See all restaurants"
function foodZomatoSearch(scr) {
  F.phase = 'search';
  const dish = F.dish.toLowerCase();
  if (!F.typed || (!String(scr.query || '').toLowerCase().includes(dish) && Date.now() - F.typed > 4000)) {
    F.typed = Date.now();
    try { Shop.typeSearch(F.dish); } catch { /* old app */ }
    return;
  }
  const rows = (scr.buttons || []).filter(b => { const l = String(b.label || '').toLowerCase(); return l.startsWith(dish.split(' ')[0]) && l.length > dish.length + 2; });
  const b = rows.find(x => /see all|restaurants/i.test(x.label)) || rows[0];
  if (!b || F.said.sugg === b.key) return;
  F.said.sugg = b.key;
  ring(b.key);
  return say(L(`Upar '${F.say}' likh diya hai. Neeche '${cap(F.say)}' par peela gola hai, us par dabaiye. Restaurant dikhenge.`, `I have typed '${F.say}' at the top. The yellow circle is on '${cap(F.say)}' below. Tap it and the restaurants will show.`,
    `ಮೇಲೆ '${F.say}' ಬರೆದಿದ್ದೇನೆ. ಕೆಳಗೆ '${cap(F.say)}' ಮೇಲೆ ಹಳದಿ ವೃತ್ತವಿದೆ, ಅದನ್ನು ಒತ್ತಿ. ರೆಸ್ಟೋರೆಂಟ್‌ಗಳು ಕಾಣಿಸುತ್ತವೆ.`), { listen: false });
}
function foodRestos(scr) {
  clearTimeout(F.timer);
  const pool = scr.restos.filter(r => !r.ad);
  const list = (pool.length ? pool : scr.restos).slice(0, 4).sort((a, b) => (parseFloat(b.rating) || 0) - (parseFloat(a.rating) || 0)).slice(0, 2);
  F.restos = list.map(r => ({ ...r })); F.restPick = 0; F.phase = 'restos';
  renderFood();
  ring(list[0].key);
  const line = (r) => [r.name, r.rating && `${r.rating} ${L('star', 'stars', 'ಸ್ಟಾರ್')}`, minsSay(r.time)].filter(Boolean).join(', ');
  const [a, b] = list;
  return say(L(`${FOOD_APPS[F.app]} mein ${F.say} ke liye achhe restaurant: pehla ${line(a)}.${b ? ` Doosra ${line(b)}.` : ''} Pehle par peela gola hai, us par dabaiye.${b ? " Doosra chahiye to 'doosra' boliye." : ''}`,
    `Good restaurants for ${F.say} on ${FOOD_APPS[F.app]}: first, ${line(a)}.${b ? ` Second, ${line(b)}.` : ''} The yellow circle is on the first, tap it.${b ? " For the second, say 'second'." : ''}`,
    `${FOOD_APPS[F.app]} ನಲ್ಲಿ ${F.say} ಗೆ ಒಳ್ಳೆಯ ರೆಸ್ಟೋರೆಂಟ್‌ಗಳು: ಮೊದಲನೆಯದು ${line(a)}.${b ? ` ಎರಡನೆಯದು ${line(b)}.` : ''} ಮೊದಲನೆಯದರ ಮೇಲೆ ಹಳದಿ ವೃತ್ತವಿದೆ, ಅದನ್ನು ಒತ್ತಿ.${b ? " ಎರಡನೆಯದು ಬೇಕಿದ್ದರೆ 'ಎರಡನೆಯದು' ಎಂದು ಹೇಳಿ." : ''}`),
    { show: `${a.name}${a.rating ? ` · ${a.rating} ★` : ''}: ${L('peele gole par dabaiye', 'tap the yellow circle', 'ಹಳದಿ ವೃತ್ತ ಒತ್ತಿ')}` });
}
function foodMenu(scr) {
  const ds = scr.dishes || [];
  if (!ds.length) return;
  clearTimeout(F.timer);
  if (!F.restName) F.restName = F.restos[F.restPick]?.name || '';
  const words = F.dish.toLowerCase().split(' ');
  const match = ds.filter(d => words.every(w => d.name.toLowerCase().includes(w)));
  const pick = (match.length ? match : ds)[0];
  Object.assign(F, { phase: 'menu', pickDish: { ...pick }, seen: [pick.name], tapped: false });
  renderFood();
  ring(`${pick.key}.add`);
  const price = pick.price ? `, ${pick.price} ${L('rupaye', 'rupees', 'ರೂಪಾಯಿ')}` : '';
  return say(L(`${F.restName ? `${F.restName} ka menu khul gaya.` : 'Menu khul gaya.'}${match.length ? '' : ` ${cap(F.say)} upar nahi dikh raha.`} ${pick.name}${price}. Iske 'ADD' par peela gola hai. Yahi lena ho to us par dabaiye. Koi aur chahiye to 'doosra' boliye.`,
    `${F.restName ? `The ${F.restName} menu is open.` : 'The menu is open.'}${match.length ? '' : ` I cannot see ${F.say} at the top.`} ${pick.name}${price}. The yellow circle is on its 'ADD'. To take this one, tap it. For another, say 'next'.`,
    `${F.restName ? `${F.restName} ಮೆನು ತೆರೆಯಿತು.` : 'ಮೆನು ತೆರೆಯಿತು.'}${match.length ? '' : ` ${F.say} ಮೇಲೆ ಕಾಣುತ್ತಿಲ್ಲ.`} ${pick.name}${price}. ಇದರ 'ADD' ಮೇಲೆ ಹಳದಿ ವೃತ್ತವಿದೆ. ಇದೇ ಬೇಕಿದ್ದರೆ ಅದನ್ನು ಒತ್ತಿ. ಬೇರೆ ಬೇಕಿದ್ದರೆ 'ಬೇರೆ' ಎಂದು ಹೇಳಿ.`),
    { show: `${pick.name}${pick.price ? ` · ₹${pick.price}` : ''}: ${L("'ADD' dabaiye", "tap 'ADD'", "'ADD' ಒತ್ತಿ")}` });
}
function foodNextDish() {
  const ds = shopNow?.dishes || [];
  const words = F.dish.toLowerCase().split(' ');
  const fresh = ds.filter(d => !F.seen.includes(d.name));
  const next = fresh.find(d => words.some(w => d.name.toLowerCase().includes(w))) || fresh[0];
  if (!next) return say(L("Is screen par aur nahi hai. Ungli se upar khiskaiye, jo pasand aaye uske 'ADD' par dabaiye.", "There are no more on this screen. Swipe up with your finger, and tap 'ADD' on the one you like.",
    "ಈ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ ಇನ್ನಿಲ್ಲ. ಬೆರಳಿನಿಂದ ಮೇಲಕ್ಕೆ ಸರಿಸಿ, ಇಷ್ಟವಾದದ್ದರ 'ADD' ಒತ್ತಿ."));
  F.seen.push(next.name); F.pickDish = { ...next };
  renderFood();
  ring(`${next.key}.add`);
  return say(L(`${next.name}${next.price ? `, ${next.price} rupaye` : ''}. Iske 'ADD' par peela gola hai.`, `${next.name}${next.price ? `, ${next.price} rupees` : ''}. The yellow circle is on its 'ADD'.`, `${next.name}${next.price ? `, ${next.price} ರೂಪಾಯಿ` : ''}. ಇದರ 'ADD' ಮೇಲೆ ಹಳದಿ ವೃತ್ತವಿದೆ.`));
}
function foodCustom() {
  if (F.said.custom) return;
  F.said.custom = true; F.phase = 'custom';
  if (!F.tapped) { F.tapped = true; F.cartAtTap = F.lastCart; }
  renderFood();
  ring('additem');
  return say(L("Yahan size ya kuch extra chun sakte hain. Jo pehle se chuna hai woh theek hai. Neeche 'Add item' wale button par dabaiye.", "Here you can choose a size or extras. What is already chosen is fine. Tap the 'Add item' button below.",
    "ಇಲ್ಲಿ ಗಾತ್ರ ಅಥವಾ ಹೆಚ್ಚುವರಿ ಆರಿಸಬಹುದು. ಈಗಾಗಲೇ ಆರಿಸಿರುವುದು ಸರಿ. ಕೆಳಗಿನ 'Add item' ಬಟನ್ ಒತ್ತಿ."), { listen: false });
}
function foodReplace() {
  if (F.said.replace) return;
  F.said.replace = true; F.phase = 'replace';
  if (!F.tapped) { F.tapped = true; F.cartAtTap = F.lastCart; }
  renderFood();
  ring('replace');
  return say(L("Aapke cart mein pehle se kisi aur restaurant ka khana pada hai. Naya order karne ke liye purana hatana padega. Theek hai to peele gole wale 'Replace' par dabaiye. Nahi to 'nahi' boliye.",
    "Your cart already has food from another restaurant. To order this, the old one has to go. If that is fine, tap 'Replace' in the yellow circle. If not, say 'no'.",
    "ನಿಮ್ಮ ಕಾರ್ಟ್‌ನಲ್ಲಿ ಈಗಾಗಲೇ ಬೇರೆ ರೆಸ್ಟೋರೆಂಟ್‌ನ ಊಟವಿದೆ. ಹೊಸ ಆರ್ಡರ್‌ಗೆ ಹಳೆಯದನ್ನು ತೆಗೆಯಬೇಕು. ಸರಿ ಎಂದಾದರೆ ಹಳದಿ ವೃತ್ತದ 'Replace' ಒತ್ತಿ. ಇಲ್ಲದಿದ್ದರೆ 'ಇಲ್ಲ' ಎಂದು ಹೇಳಿ."));
}
function foodAdded() {
  F.phase = 'added'; F.nudges = 0;
  renderFood();
  ring('cart');
  const nm = F.pickDish?.name || cap(F.say);
  return say(L(`${nextPraise()} ${F.pickDish?.name || cap(F.say)} cart mein aa gaya. Ab neeche 'View Cart' par dabaiye.`, `${nextPraise()} ${nm} is in the cart. Now tap 'View Cart' below.`, `${nextPraise()} ${nm} ಕಾರ್ಟ್‌ಗೆ ಬಂತು. ಈಗ ಕೆಳಗಿನ 'View Cart' ಒತ್ತಿ.`),
    { show: L("Cart mein aa gaya! Ab 'View Cart' dabaiye.", "In the cart! Now tap 'View Cart'.", "ಕಾರ್ಟ್‌ಗೆ ಬಂತು! ಈಗ 'View Cart' ಒತ್ತಿ.") });
}
// The cart and the address: ring the button that goes on, until the one that places the order or asks for money.
function foodCheckout(scr) {
  if (F.phase !== 'checkout') { F.phase = 'checkout'; F.said.addr = ''; F.said.proceed = ''; renderFood(); }
  if (scr.screen === 'address') {
    if (F.said.addr) return;
    F.said.addr = 'shown'; F.said.proceed = '';
    const rows = (scr.buttons || []).filter(b => /^addr\d/.test(b.key));
    const name = String(rows[0]?.label || '').split(/[\s,]+/)[0];
    ring(rows.length ? 'addr0' : '');
    return say(rows.length ? L(`Ab pata chuniye. Pehla saved pata '${name}' hai, us par peela gola hai. Sahi na ho to apne pate par dabaiye.`, `Now choose the address. The first saved address is '${name}', the yellow circle is on it. If it is not right, tap your own address.`,
      `ಈಗ ವಿಳಾಸ ಆರಿಸಿ. ಮೊದಲ ಉಳಿಸಿದ ವಿಳಾಸ '${name}', ಅದರ ಮೇಲೆ ಹಳದಿ ವೃತ್ತವಿದೆ. ಸರಿಯಿಲ್ಲದಿದ್ದರೆ ನಿಮ್ಮ ವಿಳಾಸದ ಮೇಲೆ ಒತ್ತಿ.`)
      : L('Ab apna ghar ka pata chuniye. Dhyan se dekh kar sahi pate par dabaiye. Naya pata daalna ho to ghar mein kisi se madad lijiye.', 'Now choose your home address. Look carefully and tap the right one. To add a new address, ask someone at home for help.',
        'ಈಗ ನಿಮ್ಮ ಮನೆಯ ವಿಳಾಸ ಆರಿಸಿ. ಸರಿಯಾಗಿ ನೋಡಿ ಸರಿಯಾದ ವಿಳಾಸದ ಮೇಲೆ ಒತ್ತಿ. ಹೊಸ ವಿಳಾಸ ಹಾಕಬೇಕಿದ್ದರೆ ಮನೆಯಲ್ಲಿ ಯಾರಾದರೂ ಸಹಾಯ ಪಡೆಯಿರಿ.'), { listen: false });
  }
  const btn = (scr.buttons || []).find(b => b.key === 'proceed');
  if (!btn) return;
  if (/place order|click to pay|proceed to pay|make payment|\bpay\b/i.test(btn.label)) return foodFinish('final', btn.label);
  if (F.said.proceed === btn.label) return;
  F.said.proceed = btn.label; F.said.addr = '';
  ring('proceed');
  return say(L(`${nextPraise()} Ye aapka cart hai. Neeche hare button par dabaiye, phir ghar ka pata chunenge.`, `${nextPraise()} This is your cart. Tap the green button below, then we will choose the address.`, `${nextPraise()} ಇದು ನಿಮ್ಮ ಕಾರ್ಟ್. ಕೆಳಗಿನ ಹಸಿರು ಬಟನ್ ಒತ್ತಿ, ನಂತರ ವಿಳಾಸ ಆರಿಸೋಣ.`),
    { listen: false, show: L(`Neeche hara button dabaiye: '${btn.label}'`, `Tap the green button below: '${btn.label}'`, `ಕೆಳಗಿನ ಹಸಿರು ಬಟನ್ ಒತ್ತಿ: '${btn.label}'`) });
}
async function foodFinish(where, label = '') {
  if (F.phase === 'done') return;
  F.phase = 'done';
  foodEnd();
  S.stage = 'done';
  histAdd({ kind: 'food', title: cap(F.pickDish?.name || F.say), sub: [F.restName, FOOD_APPS[F.app]].filter(Boolean).join(' · '), say: `${F.dish || F.say} mangwana hai` });
  renderFood();
  const m = /₹\s*([\d,]+)/.exec(label);
  const amt = m ? m[1].replace(/,/g, '') : '';
  const total = m ? L(` Kul ${amt} rupaye.`, ` The total is ${amt} rupees.`, ` ಒಟ್ಟು ${amt} ರೂಪಾಯಿ.`) : '';
  const lead = where === 'payment' ? L('Yahan payment ka kadam hai.', 'This is the payment step.', 'ಇದು ಪೇಮೆಂಟ್ ಹಂತ.')
    : L(`Ab aakhri kadam hai.${total} Neeche wala button dabane se order pakka hoga aur paise lagenge. Pehle pata aur daam dekh lijiye.`, `This is the last step.${total} Pressing the button below confirms the order and money will be charged. Check the address and the price first.`,
      `ಇದು ಕೊನೆಯ ಹಂತ.${total} ಕೆಳಗಿನ ಬಟನ್ ಒತ್ತಿದರೆ ಆರ್ಡರ್ ಖಚಿತವಾಗುತ್ತದೆ ಮತ್ತು ಹಣ ಹೋಗುತ್ತದೆ. ಮೊದಲು ವಿಳಾಸ ಮತ್ತು ಬೆಲೆ ನೋಡಿ.`);
  return say(`${lead} ${L('Payment aap khud chuniye, Cash on Delivery ya UPI. Main PIN ya OTP kabhi nahi poochungi. Wapas aane ke liye mujhe dabaiye.', 'Choose the payment yourself, Cash on Delivery or UPI. I will never ask for a PIN or OTP. Tap me to come back.',
    'ಪೇಮೆಂಟ್ ನೀವೇ ಆರಿಸಿ, Cash on Delivery ಅಥವಾ UPI. ನಾನು PIN ಅಥವಾ OTP ಎಂದಿಗೂ ಕೇಳುವುದಿಲ್ಲ. ಹಿಂದೆ ಬರಲು ನನ್ನನ್ನು ಒತ್ತಿ.')}`,
    { listen: false, show: FOOD_HINT.done });
}
function foodHear(u, alts) {
  clearTimeout(F.idle); F.nudges = 0;
  const f = Md.foodIn(alts);
  if (f?.app && f.app !== F.app && foodApps().includes(f.app) && ['opening', 'search', 'restos', 'menu'].includes(F.phase)) {
    F.app = f.app;
    if (f.dish) { F.dish = f.dish; F.say = f.say; }
    return foodOpen();
  }
  if (u.type === 'quit' || (u.type === 'no' && !['menu', 'restos'].includes(F.phase))) return foodQuit();
  const said = alts.join(' ');
  const second = /doosr|dusr|second|agla|aur koi|aur dikhao|दूसर|अगला|next|another|other|ಎರಡನೆ|ಬೇರೆ|ಮುಂದಿನ/i.test(said + ' ' + (S.rawAlts || []).join(' '));
  if (F.phase === 'restos') {
    if ((second || u.type === 'no') && F.restos[1] && F.restPick === 0) {
      F.restPick = 1; renderFood(); ring(F.restos[1].key);
      return say(L(`Theek hai, ${F.restos[1].name}. Us par peela gola hai, dabaiye.`, `Okay, ${F.restos[1].name}. The yellow circle is on it, tap it.`, `ಸರಿ, ${F.restos[1].name}. ಅದರ ಮೇಲೆ ಹಳದಿ ವೃತ್ತವಿದೆ, ಒತ್ತಿ.`));
    }
    return say(L(`${F.restos[F.restPick].name} par dabaiye, peele gole ke andar.`, `Tap ${F.restos[F.restPick].name}, inside the yellow circle.`, `${F.restos[F.restPick].name} ಮೇಲೆ ಒತ್ತಿ, ಹಳದಿ ವೃತ್ತದ ಒಳಗೆ.`));
  }
  if (F.phase === 'menu' && (second || u.type === 'no')) return foodNextDish();
  if (u.type === 'did') { Shop.refresh(); return say(L('Achha, dekh rahi hoon.', 'Okay, let me look.', 'ಸರಿ, ನೋಡುತ್ತಿದ್ದೇನೆ.')); }
  return foodRepeat();
}
// "kahan hai?", "dikhao", "Screen dikhao", silence: the current step again, with the ring
function foodRepeat(prefix = L('Koi baat nahi.', 'No problem.', 'ಪರವಾಗಿಲ್ಲ.')) {
  try { Shop.refresh(); } catch { /* app gone */ }
  if (S.ringKey) ring(S.ringKey);
  const dn = F.pickDish?.name || cap(F.say), rn = F.restos[F.restPick]?.name;
  const line = L({
    opening: `${FOOD_APPS[F.app]} khul raha hai, bas ek pal.`, search: `Neeche '${cap(F.say)}' par dabaiye.`,
    restos: `${F.restos[F.restPick]?.name || 'Restaurant'} par dabaiye, peela gola wahin hai.`,
    menu: `${F.pickDish?.name || cap(F.say)} ke 'ADD' par dabaiye, peela gola wahin hai.`,
    custom: "Neeche 'Add item' wale button par dabaiye.", replace: "Purana cart hatana ho to 'Replace' par dabaiye, nahi to 'nahi' boliye.",
    added: "Neeche 'View Cart' par dabaiye.", checkout: 'Peela gola dekhiye, uske andar wale button par dabaiye.',
  }, {
    opening: `${FOOD_APPS[F.app]} is opening, just a moment.`, search: `Tap '${cap(F.say)}' below.`,
    restos: `Tap ${rn || 'the restaurant'}, the yellow circle is there.`, menu: `Tap 'ADD' for ${dn}, the yellow circle is there.`,
    custom: "Tap the 'Add item' button below.", replace: "To clear the old cart, tap 'Replace', otherwise say 'no'.",
    added: "Tap 'View Cart' below.", checkout: 'Look for the yellow circle and tap the button inside it.',
  }, {
    opening: `${FOOD_APPS[F.app]} ತೆರೆಯುತ್ತಿದೆ, ಒಂದು ಕ್ಷಣ.`, search: `ಕೆಳಗಿನ '${cap(F.say)}' ಒತ್ತಿ.`,
    restos: `${rn || 'ರೆಸ್ಟೋರೆಂಟ್'} ಮೇಲೆ ಒತ್ತಿ, ಹಳದಿ ವೃತ್ತ ಅಲ್ಲೇ ಇದೆ.`, menu: `${dn} ಇದರ 'ADD' ಒತ್ತಿ, ಹಳದಿ ವೃತ್ತ ಅಲ್ಲೇ ಇದೆ.`,
    custom: "ಕೆಳಗಿನ 'Add item' ಬಟನ್ ಒತ್ತಿ.", replace: "ಹಳೆಯ ಕಾರ್ಟ್ ತೆಗೆಯಲು 'Replace' ಒತ್ತಿ, ಇಲ್ಲದಿದ್ದರೆ 'ಇಲ್ಲ' ಎಂದು ಹೇಳಿ.",
    added: "ಕೆಳಗಿನ 'View Cart' ಒತ್ತಿ.", checkout: 'ಹಳದಿ ವೃತ್ತ ನೋಡಿ, ಅದರ ಒಳಗಿನ ಬಟನ್ ಒತ್ತಿ.',
  })[F.phase] || L('Bataiye, main kya karoon?', 'Tell me, what shall I do?', 'ಹೇಳಿ, ನಾನು ಏನು ಮಾಡಲಿ?');
  return say(`${prefix} ${line}`);
}
function foodIdle() {
  clearTimeout(F.idle);
  if (!F.on || !['restos', 'menu', 'custom', 'added', 'checkout'].includes(F.phase)) return;
  F.idle = setTimeout(() => { if (F.on && F.nudges < 2) { F.nudges++; foodRepeat(L('Main yahin hoon.', 'I am right here.', 'ನಾನು ಇಲ್ಲೇ ಇದ್ದೇನೆ.')); } }, 9000);
}
function foodQuit() {
  foodEnd();
  return leaveTo(L('Theek hai, rehne dete hain.', 'Okay, let us leave it.', 'ಸರಿ, ಬಿಟ್ಟುಬಿಡೋಣ.'), null);
}
function foodTap(t) {
  const k = t.key || '';
  if (/^r\d+$/.test(k)) { const r = shopNow?.restos?.find(x => x.key === k); if (r) { F.restName = r.name; interrupt(); } return; }
  if (/^d\d+\.add$/.test(k)) {
    const d = shopNow?.dishes?.find(x => `${x.key}.add` === k);
    if (d) F.pickDish = { ...d };
    if (!F.tapped) { F.tapped = true; F.cartAtTap = F.lastCart; }
    interrupt();
  }
}

/* =================== what they did before: the history tile on the home screen =================== */
const HIST_KEY = 'bb.history';
function histList() {
  try { return JSON.parse(localStorage.getItem(HIST_KEY) || '[]').filter(h => h && h.title && h.say); } catch { return []; }
}
function histAdd(e) {
  const list = [{ ...e, t: Date.now() }, ...histList().filter(h => h.say.toLowerCase() !== e.say.toLowerCase())].slice(0, 8);
  try { localStorage.setItem(HIST_KEY, JSON.stringify(list)); } catch { /* full */ }
}
function ago(t) {
  const d = new Date(t), now = new Date();
  const days = Math.round((new Date(now.toDateString()) - new Date(d.toDateString())) / 864e5);
  if (days <= 0) return Date.now() - t < 3600e3 ? L('abhi', 'just now', 'ಈಗ') : L('aaj', 'today', 'ಇಂದು');
  if (days === 1) return L('kal', 'yesterday', 'ನಿನ್ನೆ');
  return days < 7 ? L(`${days} din pehle`, `${days} days ago`, `${days} ದಿನಗಳ ಹಿಂದೆ`) : `${d.getDate()}/${d.getMonth() + 1}`;
}

/* =================== spotlight + floating widget geometry =================== */
function screenBox() {
  const sc = $('#screen'); const r = sc.getBoundingClientRect();
  return { r, k: r.width / sc.offsetWidth || 1 };
}
function placeSpot(el) {
  const { r: sr, k } = screenBox(); const r = el.getBoundingClientRect(); const pad = 7;
  const br = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 12;
  const spot = $('#spot'); spot.hidden = false;
  Object.assign(spot.style, {
    left: `${(r.left - sr.left) / k - pad}px`, top: `${(r.top - sr.top) / k - pad}px`,
    width: `${r.width / k + pad * 2}px`, height: `${r.height / k + pad * 2}px`, borderRadius: `${Math.min(br + pad, 40)}px`,
  });
}
function hideSpot() { $('#spot').hidden = true; }
// keep the widget away from the button it is pointing at
function placeFloat(el) {
  const f = $('#float');
  if (!el) return f.classList.remove('top');
  const { r: sr, k } = screenBox(); const r = el.getBoundingClientRect();
  const H = sr.height / k, top = (r.top - sr.top) / k, bottom = (r.bottom - sr.top) / k;
  const zoneBottom = H - 96, zoneTop = zoneBottom - Math.max(f.offsetHeight, 190); // where the widget sits by default
  f.classList.toggle('top', top < zoneBottom && bottom > zoneTop);
}
const respot = () => { if (S.hl && target()) placeSpot(target()); };
window.addEventListener('resize', respot);
document.addEventListener('scroll', respot, true);

/* =================== drawings =================== */
// Text from the web (via Claude) is never trusted as HTML.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isNotebook = (cat) => !cat?.shops && (cat?.id === 'notebook' || /notebook|note book|register|copy/i.test(`${cat?.search} ${cat?.name}`));
function art(o, cat = S.cat) {
  const c = o.cover;
  const font = 'font-family="system-ui,sans-serif"';
  const brand = esc(String(o.brand).toUpperCase().slice(0, 12));
  if (isNotebook(cat)) {
    const holes = [24, 42, 60, 78, 96, 114, 132].map(y => `<circle cx="21" cy="${y}" r="2.6" fill="#fff" fill-opacity=".75"/>`).join('');
    return `<svg viewBox="0 0 120 150" aria-hidden="true"><rect x="12" y="8" width="96" height="134" rx="9" fill="${c}"/><rect x="12" y="8" width="17" height="134" rx="6" fill="#000" fill-opacity=".2"/>${holes}<rect x="36" y="30" width="64" height="42" rx="7" fill="#fff"/><text x="68" y="48" text-anchor="middle" ${font} font-size="${brand.length > 8 ? 8.5 : 11}" font-weight="800" fill="${c}">${brand}</text><text x="68" y="63" text-anchor="middle" ${font} font-size="9.5" font-weight="600" fill="#555">${o.pages ? `${o.pages} pages` : 'notebook'}</text><path d="M40 98h56M40 108h56M40 118h36" stroke="#fff" stroke-opacity=".35" stroke-width="3.5" stroke-linecap="round"/></svg>`;
  }
  if (cat?.id === 'pen' && o.count) {
    const n = Math.min(o.count, 5);
    const pens = Array.from({ length: n }, (_, i) => { const x = 60 - (n - 1) * 5.5 + i * 11; return `<rect x="${x - 3}" y="30" width="6" height="58" rx="3" fill="${c}"/><path d="M${x - 3} 88h6l-3 8z" fill="#333"/>`; }).join('');
    return `<svg viewBox="0 0 120 150" aria-hidden="true"><rect x="18" y="12" width="84" height="128" rx="12" fill="${c}"/><rect x="27" y="22" width="66" height="82" rx="9" fill="#fff" fill-opacity=".94"/>${pens}<text x="60" y="124" text-anchor="middle" ${font} font-size="12" font-weight="800" fill="#fff">${brand}</text></svg>`;
  }
  if (cat?.id === 'tea') {
    return `<svg viewBox="0 0 120 150" aria-hidden="true"><path d="M24 30h72l6 110H18z" fill="${c}"/><rect x="24" y="16" width="72" height="18" rx="4" fill="#000" fill-opacity=".25"/><circle cx="60" cy="78" r="23" fill="#fff" fill-opacity=".92"/><path d="M50 86c0-14 10-22 22-22-1 13-9 22-22 22zm0 0 12-12" stroke="#2E7D5B" stroke-width="3" fill="#3E9B6E" stroke-linecap="round"/><text x="60" y="124" text-anchor="middle" ${font} font-size="10.5" font-weight="800" fill="#fff">${brand}</text></svg>`;
  }
  // anything else: a product box with the product's emoji and the brand
  return `<svg viewBox="0 0 120 150" aria-hidden="true"><rect x="14" y="10" width="92" height="130" rx="18" fill="${c}"/><rect x="24" y="22" width="72" height="72" rx="16" fill="#fff" fill-opacity=".94"/><text x="60" y="72" text-anchor="middle" font-size="38">${esc(o.emoji || cat?.emoji || '🛍️')}</text><text x="60" y="122" text-anchor="middle" ${font} font-size="${brand.length > 8 ? 9 : 11}" font-weight="800" fill="#fff">${brand}</text></svg>`;
}
const tint = (o) => `${o.cover}17`;
const stars = (o) => (o.rating ? `<span class="rating${o.rating < 4 ? ' low' : ''}">${o.rating}<svg class="ic"><use href="#i-star"/></svg></span>` : '');
const meta = (o) => (o.spec ? o.spec : o.pages ? `${o.pages} page · ${o.gsm} GSM kaagaz` : o.count ? `${o.count} pen ka pack` : `${o.grams} gram`);
const mrp = (o) => Math.round(o.price * 1.2 / 5) * 5;

/* =================== assistant panels =================== */
function panel(html) { $('#panel').innerHTML = html; $('#panel').scrollTop = 0; body.classList.remove('home'); }
// The home screen: three fixed tiles (sabzi, a video call to the helper, emergency) and a fourth that shows what they
// did last time (tap = do it again). With no history yet: bhajans in the morning and evening, a recipe otherwise.
let FLOWS = [];
const HIST_IC = { sabzi: '🍅', shop: '🛍️', call: '📹', maps: '📍', recipe: '🍲', music: '🎵', food: '🍽️' };
function homeFlows() {
  const h = RS.profile().helper;
  const who = canRealCall() && h?.number ? (h.name || h.relation || 'Beta') : 'Raju';
  const whoL = canRealCall() && h?.number ? (h.name || Ob.relLabel(h.relation) || L('Beta', 'Son', 'ಮಗ')) : 'Raju';
  const hr = new Date().getHours();
  // title + say are shown; cmd is the Hinglish sentence the tap really runs (the tested parsers read Hinglish)
  const extra = (hr >= 5 && hr < 11) || (hr >= 17 && hr < 21)
    ? { img: 'bhajan', title: L('Bhajan suniye', 'Listen to bhajans', 'ಭಜನೆ ಕೇಳಿ'), say: L('Bhajan sunaao', 'Play bhajans', 'ಭಜನೆ ಹಾಕಿ'), cmd: 'Bhajan sunaao' }
    : { img: 'recipe', title: L('Khana banana seekhiye', 'Learn to cook', 'ಅಡುಗೆ ಕಲಿಯಿರಿ'), say: L('Paneer ki sabzi kaise banate hain', 'How do I make paneer curry', 'ಪನೀರ್ ಪಲ್ಯ ಮಾಡುವುದು ಹೇಗೆ'), cmd: 'Paneer ki sabzi kaise banate hain' };
  const hist = histList();
  return [
    { img: 'sabzi', title: L('Sabzi mangwaiye', 'Order vegetables', 'ತರಕಾರಿ ತರಿಸಿ'), say: L('Ek kilo tamatar chahiye', 'I need one kilo of tomatoes', 'ಒಂದು ಕಿಲೋ ಟೊಮೆಟೊ ಬೇಕು'), cmd: 'Ek kilo tamatar chahiye' },
    { img: 'call', title: L(`${who} ko video call`, `Video call ${whoL}`, `${whoL} ಅವರಿಗೆ ವಿಡಿಯೋ ಕಾಲ್`), say: L(`${who} ko video call karni hai`, `Video call ${whoL}`, `${whoL} ಅವರಿಗೆ ವಿಡಿಯೋ ಕಾಲ್ ಮಾಡಿ`), cmd: `${who} ko video call karni hai` },
    { kind: 'sos', title: L('Emergency message', 'Emergency message', 'ತುರ್ತು ಸಂದೇಶ'), say: 'Madad chahiye', cmd: 'Madad chahiye' },
    hist.length ? { kind: 'hist', items: hist } : extra,
  ];
}
function flowCards(compact = false) {
  FLOWS = homeFlows();
  return `<div class="tiles${compact ? ' compact' : ''}">${FLOWS.map((f, i) => {
    if (f.kind === 'sos') {
      return `<button class="tile sos" data-flow="${i}"><span class="sos-ic"><svg viewBox="0 0 24 24"><path d="M12 3 2.5 20h19Z"/><path d="M12 10v4.5M12 17.3v.2"/></svg></span>
        <span class="t-tx"><b>${f.title}</b><small>${L('Ghar walon ko turant khabar', 'Tell your family at once', 'ಮನೆಯವರಿಗೆ ತಕ್ಷಣ ಸುದ್ದಿ')}</small></span></button>`;
    }
    if (f.kind === 'hist') {
      const items = f.items.slice(0, compact ? 1 : 2);
      return `<div class="tile hist"><p class="h-lab"><svg class="ic"><use href="#i-clock"/></svg>${L('Pichhli baar', 'Last time', 'ಕಳೆದ ಬಾರಿ')}</p>${items.map((h, j) => `
        <button class="h-row" data-hist="${j}"><i>${HIST_IC[h.kind] || '⭐'}</i><span><b>${esc(h.title)}</b><small>${esc([h.sub, ago(h.t)].filter(Boolean).join(' · '))}</small></span></button>`).join('')}</div>`;
    }
    return `<button class="tile" data-flow="${i}" style="background-image:url(img/${f.img}.webp)">
      <span class="t-tx"><b>${esc(f.title)}</b><small>“${esc(f.say)}”</small></span></button>`;
  }).join('')}</div>`;
}
function renderWelcome() {
  const hello = S.name ? L(`Namaste, ${esc(S.name)} 🙏`, `Namaste, ${esc(S.name)} 🙏`, `ನಮಸ್ಕಾರ, ${esc(S.name)} ಅವರೇ 🙏`) : L('Namaste 🙏', 'Namaste 🙏', 'ನಮಸ್ಕಾರ 🙏');
  panel(`<div class="welcome"><h1>${hello}</h1><p>${L('Mic dabaiye aur boliye. Ya inmein se kuch chuniye:', 'Tap the mic and speak. Or choose one of these:', 'ಮೈಕ್ ಒತ್ತಿ ಮಾತನಾಡಿ. ಅಥವಾ ಇವುಗಳಲ್ಲಿ ಒಂದನ್ನು ಆರಿಸಿ:')}</p>${flowCards()}</div>`);
  body.classList.add('home');
}
// Home: drop whatever was going on (nothing is ever bought or sent by this) and show the start screen again
function goHome() {
  interrupt();
  if (R.on) realEnd();
  if (F.on) foodEnd();
  C.on = M.on = E.on = false; clearTimeout(C.timer); clearTimeout(M.timer); clearTimeout(E.timer);
  clearInterval(NET.timer); NET.pending = null;
  ring('');
  if (S.mode === 'app') { S.mode = 'assistant'; body.dataset.mode = 'assistant'; $('#float').hidden = true; hideSpot(); $('#showMe').hidden = true; }
  Object.assign(S, { queue: [], task: 'shop', step: null, fails: 0, silences: 0, cat: null, item: null, options: [], chosen: null });
  K.data = null;
  S.stage = 'idle'; body.classList.add('idle');
  showHeard(''); caption('');
  renderWelcome(); setStatus(idleStatus());
  return true;
}
const atHome = () => body.classList.contains('home') && ['idle', 'ask', 'done'].includes(S.stage) && S.mode !== 'app';
// Android's back button: closes the profile page, then home, then minimizes
window.__bbBack = () => (Prof.close() || (atHome() ? false : goHome()));

// "Meri jaankari": the profile page (profile.js), over the home screen
function openProfile() {
  goHome();
  $('#kb').hidden = true; // the typed-test bar sits above every screen: keep it off the profile page
  Prof.open($('#screen'), {
    listen: listenOnce,
    speak: (t) => speak(t, 0.85),
    stop: () => { stopListening(); Voice.stop(); body.classList.remove('speaking'); },
    saved: (p) => { applyProfile(p); renderWelcome(); },
    closed: () => { renderWelcome(); setStatus(idleStatus()); },
    histCount: () => histList().length,
    clearHist: () => { try { localStorage.removeItem(HIST_KEY); } catch { /* private mode */ } renderWelcome(); },
  });
}
function renderSuggest() {
  panel(`<p class="opt-label">${L('Jaise boliye, ya dabaiye', 'Say it like this, or tap', 'ಹೀಗೆ ಹೇಳಿ, ಅಥವಾ ಒತ್ತಿ')}</p>${flowCards(true)}`);
}
function renderSos(going = false, sent = false) {
  const h = RS.profile().helper;
  const who = h?.number ? (h.name || Ob.relLabel(h.relation)) : '';
  panel(`<div class="sos-card"><span class="sos-ic big"><svg viewBox="0 0 24 24"><path d="M12 3 2.5 20h19Z"/><path d="M12 10v4.5M12 17.3v.2"/></svg></span>
    <h3>${sent ? L('Message chala gaya', 'Message sent', 'ಸಂದೇಶ ಹೋಯಿತು') : L('Emergency', 'Emergency', 'ತುರ್ತು')}</h3>
    ${who ? `<p class="sos-msg"><b>${esc(who)}</b> · …${esc(Calls.lastDigits(h.number))}<br>“${esc(sosText())}”</p>` : `<p class="sos-msg">${L('Ghar ke kisi ka number save nahi hai.', 'No family number is saved.', 'ಮನೆಯವರ ನಂಬರ್ ಉಳಿಸಿಲ್ಲ.')}</p>`}
    <div class="net-btns">
      ${who && !going ? `<button class="go" data-sos="send">${L('WhatsApp par bhejiye', 'Send on WhatsApp', 'WhatsApp ನಲ್ಲಿ ಕಳುಹಿಸಿ')}</button>` : ''}
      ${sent ? `<button class="go" data-sos="call">${L(`${esc(who)} ko phone lagaiye`, `Phone ${esc(who)}`, `${esc(who)} ಅವರಿಗೆ ಫೋನ್ ಮಾಡಿ`)}</button>` : ''}
      <button class="red" data-sos="112"><svg class="ic"><use href="#i-call"/></svg>${L('112 par call', 'Call 112', '112 ಗೆ ಕಾಲ್')}</button>
      ${going && !sent ? `<p class="hint">${L('WhatsApp mein Send aap khud dabayenge', 'You press Send in WhatsApp yourself', 'WhatsApp ನಲ್ಲಿ Send ನೀವೇ ಒತ್ತುತ್ತೀರಿ')}</p>` : ''}
    </div></div>`);
}
// a tap on a card is the same as saying its sentence
// sayIt: a history row's Hinglish sentence, shown as heard: its title
function startFlow(i, sayIt = null, shown = null) {
  const f = FLOWS[i];
  const text = sayIt || f?.cmd || f?.say;
  if (!text) return;
  Voice.unlock(); interrupt();
  if (S.stage === 'idle') body.classList.remove('idle');
  if (['searching', 'opening', 'guide', 'real', 'calling', 'food'].includes(S.stage) && f?.kind !== 'sos') return;
  S.stage = 'ask';
  if (f?.kind === 'sos' && !sayIt) { showHeard(f.title); return emergencyFlow(true); }
  const heard = sayIt ? (shown || sayIt) : f.say;
  showHeard(heard); S.rawAlts = [heard];
  handle([text]);
}
function renderPeople() {
  panel(`<div class="want"><span class="want-ic">📹</span><b>Video call</b><small>${L('Kisse baat karni hai?', 'Who to talk to?', 'ಯಾರ ಜೊತೆ ಮಾತನಾಡಬೇಕು?')}</small><div class="chips">${B.PEOPLE.map(p => `<button data-person="${p.id}">${AVATAR[p.id]} ${p.name} <small>(${esc(Ob.relLabel(p.relation) || p.relation)})</small></button>`).join('')}</div></div>`);
}
function renderWant() {
  const c = S.cat;
  const upto = (n) => L(`${n} tak`, `up to ${n}`, `${n} ವರೆಗೆ`), any = L('Koi bhi', 'Any', 'ಯಾವುದಾದರೂ');
  const chips = c.id === 'tea' ? [[upto(100), { max: 100 }], [L('100 se 150', '100 to 150', '100 ರಿಂದ 150'), { min: 100, max: 150 }], [any, { any: true }]]
    : c.id === 'ai' ? [[L('Kam daam wali', 'Low price', 'ಕಡಿಮೆ ಬೆಲೆ'), { cheap: true }], [L('Achhi quality', 'Good quality', 'ಒಳ್ಳೆಯ ಗುಣಮಟ್ಟ'), { any: true }]]
      : [[upto(50), { max: 50 }], [L('50 se 100', '50 to 100', '50 ರಿಂದ 100'), { min: 50, max: 100 }], [any, { any: true }]];
  panel(`<div class="want"><span class="want-ic">${esc(c.emoji)}</span><b>${esc(cap(cname(c)))}</b><small>${L('Kitne rupaye tak?', 'Up to how many rupees?', 'ಎಷ್ಟು ರೂಪಾಯಿವರೆಗೆ?')}</small><div class="chips">${chips.map(([t, b]) => `<button data-budget='${JSON.stringify(b)}'>${t.replace(/\d+/g, '₹$&')}</button>`).join('')}</div></div>`);
}
function renderSearching() {
  panel(`<div class="searching"><p class="s-title"><i></i>${AI.ready ? L('Online dukaanon mein dekh rahi hoon…', 'Checking online shops…', 'ಆನ್‌ಲೈನ್ ಅಂಗಡಿಗಳಲ್ಲಿ ನೋಡುತ್ತಿದ್ದೇನೆ…') : L('Dukaanon mein dekh rahi hoon…', 'Checking the shops…', 'ಅಂಗಡಿಗಳಲ್ಲಿ ನೋಡುತ್ತಿದ್ದೇನೆ…')}</p>
    <div class="skel"><b></b><div><em></em><em></em><em></em><em></em></div></div>
    <div class="skel"><b></b><div><em></em><em></em><em></em><em></em></div></div>
    <div class="stores"><span>${L('Dukaanein', 'Shops', 'ಅಂಗಡಿಗಳು')}</span><span>${L('Daam', 'Prices', 'ಬೆಲೆ')}</span><span>Rating</span><span>${L('Salah', 'Advice', 'ಸಲಹೆ')}</span></div></div>`);
  const step = AI.ready ? 3500 : 750;
  [...document.querySelectorAll('.stores span')].forEach((s, i) => setTimeout(() => s.classList.add('ok'), 700 + i * step));
}
function renderOptions() {
  if (S.cat?.shops) return renderShopTable();
  const best = S.advised ? bestOpt() : null;
  const label = `${S.options.length} ${L('vikalp', 'options', 'ಆಯ್ಕೆಗಳು')}${S.options.some(o => o.ai) ? L(' · online daam', ' · online prices', ' · ಆನ್‌ಲೈನ್ ಬೆಲೆ') : ''}`;
  panel(`<p class="opt-label">${label}</p>` + S.options.map(o => `
    <button class="opt${o === best ? ' best' : ''}${o === S.chosen ? ' chosen' : ''}" data-opt="${o.id}">
      ${o === best ? `<span class="badge"><svg class="ic"><use href="#i-sparkle"/></svg>${L('Bas Bolo ki salah', 'Bas Bolo suggests', 'Bas Bolo ಸಲಹೆ')}</span>` : ''}
      <span class="art" style="background:${tint(o)}">${art(o)}</span>
      <span class="o-info"><span class="o-brand">${esc(o.brand)}</span><span class="o-title">${esc(o.title)}</span><span class="o-meta">${esc(meta(o))}</span>
      <span class="o-row"><span class="o-price">₹${o.price}</span>${stars(o)}</span></span>
    </button>`).join(''));
}
function renderCompare() {
  if (S.cat?.shops) return renderShopTable();
  const best = bestOpt();
  const two = [best, ...S.options.filter(o => o !== best)].slice(0, 2);
  panel(`<p class="opt-label">${L('Aamne saamne', 'Side by side', 'ಅಕ್ಕಪಕ್ಕ')}</p><div class="compare">${two.map(o => `
    <button class="cmp${o === best ? ' best' : ''}" data-opt="${o.id}">
      ${o === best ? `<span class="badge"><svg class="ic"><use href="#i-sparkle"/></svg>${L('Salah', 'Pick', 'ಸಲಹೆ')}</span>` : ''}
      <span class="art" style="background:${tint(o)}">${art(o)}</span>
      <h5>${esc(o.brand)}<br><small>${esc(meta(o).split(' · ')[0])}</small></h5>
      ${o.gsm ? `<div class="paper${o.gsm < 60 ? ' thin' : ''}"></div>` : ''}
      <dl>${o.gsm ? `<dt>${L('Kaagaz', 'Paper', 'ಕಾಗದ')}</dt><dd>${o.gsm < 60 ? L('Patla', 'Thin', 'ತೆಳು') : L('Mota', 'Thick', 'ದಪ್ಪ')}</dd>` : ''}${o.rating ? `<dt>Rating</dt><dd>${o.rating} ★</dd>` : ''}<dt>${L('Daam', 'Price', 'ಬೆಲೆ')}</dt><dd>₹${o.price}</dd></dl>
      ${o.ai ? `<p class="note">＋ ${esc(o.strength)}<br>− ${esc(o.weakness)}</p>` : `<p class="note">${esc(I.isHindi() ? o.paper : o.gsm < 60 ? L('', 'Thin paper, ink may show through', 'ತೆಳು ಕಾಗದ, ಇಂಕ್ ಹಿಂದೆ ಕಾಣಬಹುದು') : L('', 'Thick paper, ink does not show through', 'ದಪ್ಪ ಕಾಗದ, ಇಂಕ್ ಹಿಂದೆ ಕಾಣುವುದಿಲ್ಲ'))}</p>`}
    </button>`).join('')}</div>`);
}
function renderItems() {
  panel(`<div class="want"><span class="want-ic">🥬</span><b>${L('Sabzi', 'Vegetables', 'ತರಕಾರಿ')}</b><small>${L('Kaunsi chahiye?', 'Which one?', 'ಯಾವುದು ಬೇಕು?')}</small><div class="chips">${B.SABZI_ITEMS.map(it => `<button data-item="${it.id}">${it.emoji} ${cap(iname(it))}</button>`).join('')}</div></div>`);
}
function renderQtyChips() {
  const it = S.item;
  const opts = { weight: [0.5, 1, 1.5, 2], volume: [0.5, 1, 2], count: [1, 2, 3], grams: [1, 2] }[it.kind];
  panel(`<div class="want"><span class="want-ic">${it.emoji}</span><b>${cap(iname(it))}</b><small>${L('Kitna chahiye?', 'How much?', 'ಎಷ್ಟು ಬೇಕು?')}</small><div class="chips">${opts.map(q => `<button data-qty="${q}">${qtyT(it, q)}</button>`).join('')}</div></div>`);
}
// the price table: same sabzi, three shops
function renderShopTable() {
  const best = bestOpt(), line = { item: S.item, qty: S.qty };
  panel(`<div class="shop-head"><span class="want-ic">${S.item.emoji}</span><span><small>${L('Aapki list', 'Your list', 'ನಿಮ್ಮ ಪಟ್ಟಿ')}</small><b>${cap(lineT(line))}</b></span></div>
    <p class="opt-label">${L('Teen dukaanon mein daam · namuna daam', 'Prices in three shops · sample prices', 'ಮೂರು ಅಂಗಡಿಗಳ ಬೆಲೆ · ಮಾದರಿ ಬೆಲೆ')}</p>
    ${S.options.map(o => `<button class="shoprow${o === best ? ' best' : ''}${o === S.chosen ? ' chosen' : ''}" data-opt="${o.id}">
      <span class="mono" style="background:${o.cover}1c;color:${o.cover}">${esc(o.brand[0])}</span>
      <span class="nm">${esc(o.brand)}<small>${etaT(o.eta)} · ${o.rating} ★</small></span>
      ${o === best ? `<span class="tag">${L('Sabse sasta', 'Cheapest', 'ಅತಿ ಕಡಿಮೆ ಬೆಲೆ')}</span>` : ''}<span class="amt">₹${o.price}</span>
    </button>`).join('')}
    <p class="hint">${S.options.filter(o => o !== best).map(o => L(`${esc(o.brand)} par ₹${o.price - best.price} zyada`, `₹${o.price - best.price} more at ${esc(o.brand)}`, `${esc(o.brand)} ನಲ್ಲಿ ₹${o.price - best.price} ಹೆಚ್ಚು`)).join(' · ')}</p>`);
}
function renderHandoff() {
  panel(`<div class="handoff"><div><div class="app-ic">${esc(appName()[0].toLowerCase())}.</div><p>${L(`${esc(appName())} app khol rahi hoon…`, `Opening the ${esc(appName())} app…`, `${esc(appName())} ಆ್ಯಪ್ ತೆರೆಯುತ್ತಿದ್ದೇನೆ…`)}</p></div></div>`);
}
function renderDone() {
  const steps = L(`${S.selfTaps} kadam khud`, `${S.selfTaps} steps on your own`, `${S.selfTaps} ಹಂತ ನೀವೇ`);
  const showMe = `${L('Screen dikhao', 'Show me', 'ತೋರಿಸಿ')}: ${S.helped}`;
  if (S.task === 'call') {
    return panel(`<div class="done-card"><div class="tick"><svg class="ic"><use href="#i-check"/></svg></div>
      <h3>${L('Video call ho gayi!', 'Video call done!', 'ವಿಡಿಯೋ ಕಾಲ್ ಆಯಿತು!')}</h3><p>${L(`${esc(S.person.name)} (${esc(S.person.relation)}) se baat`, `Talking to ${esc(S.person.name)} (${esc(Ob.relLabel(S.person.relation) || S.person.relation)})`, `${esc(S.person.name)} (${esc(Ob.relLabel(S.person.relation) || S.person.relation)}) ಜೊತೆ ಮಾತು`)}</p>
      <div class="stats"><span>${steps}</span><span>${showMe}</span></div></div>`);
  }
  const o = S.chosen;
  panel(`<div class="done-card"><div class="tick"><svg class="ic"><use href="#i-check"/></svg></div>
    <h3>${L('Order ke aakhri kadam tak!', 'Up to the last step of the order!', 'ಆರ್ಡರ್‌ನ ಕೊನೆಯ ಹಂತದವರೆಗೆ!')}</h3><p>${o ? `${esc(o.title)} · ₹${o.price}` : ''}</p>
    <div class="stats"><span>${steps}</span><span>${showMe}</span><span>${L('PIN: kabhi nahi', 'PIN: never', 'PIN: ಎಂದಿಗೂ ಇಲ್ಲ')}</span></div></div>`);
}
/* recipes */
function renderRecipeLoading() {
  panel(`<div class="searching"><p class="s-title"><i></i>${K.dish ? L(`${esc(cap(K.dish))} ki vidhi`, `The ${esc(K.dish)} recipe`, `${esc(K.dish)} ಅಡುಗೆ ವಿಧಾನ`) : L('Vidhi', 'The recipe', 'ಅಡುಗೆ ವಿಧಾನ')} ${L('taiyaar ho rahi hai…', 'is being prepared…', 'ಸಿದ್ಧವಾಗುತ್ತಿದೆ…')}</p>
    <div class="skel"><b></b><div><em></em><em></em><em></em><em></em></div></div>
    <div class="skel"><b></b><div><em></em><em></em><em></em><em></em></div></div></div>`);
}
const vidCard = (v, i) => `<button class="vid" data-video="${i}">
  <span class="v-th" style="background-image:url('https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/mqdefault.jpg')"><i class="v-play"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></i><em>${i + 1}</em></span>
  <span class="v-tx"><b>${esc(v.title)}</b><small>${esc(v.channel || 'YouTube')}</small></span></button>`;
function vidList(list) {
  return `<div class="vids">${list.map(vidCard).join('')}</div>`;
}
function renderRecipe() {
  const r = K.data;
  if (!r) return renderRecipeLoading();
  const done = K.step >= r.steps.length;
  const info = [r.minutes ? `${r.minutes} ${L('minute', 'minutes', 'ನಿಮಿಷ')}` : '', r.serves ? L(`${r.serves} logon ke liye`, `serves ${r.serves}`, `${r.serves} ಜನರಿಗೆ`) : ''].filter(Boolean).join(' · ');
  const steps = r.steps.map((s, i) => `<li class="${i < K.step ? 'done' : i === K.step ? 'now' : ''}"><span class="n">${i < K.step || done ? '<svg class="ic"><use href="#i-check"/></svg>' : i + 1}</span><span>${esc(s.show)}</span></li>`).join('');
  let vids = '';
  if (K.videosShown) {
    vids = K.videos == null ? `<p class="opt-label vids-h">${L('Video dhoondh rahi hoon…', 'Looking for videos…', 'ವಿಡಿಯೋ ಹುಡುಕುತ್ತಿದ್ದೇನೆ…')}</p><div class="skel vskel"><b></b><div><em></em><em></em></div></div>`
      : K.videos.length ? `<p class="opt-label vids-h">${L('YouTube par video', 'Videos on YouTube', 'YouTube ವಿಡಿಯೋಗಳು')}</p>${vidList(K.videos)}`
        : `<button class="yt-more" data-ytsearch="recipe">${L('YouTube par dhoondhiye', 'Search on YouTube', 'YouTube ನಲ್ಲಿ ಹುಡುಕಿ')}<svg class="ic"><use href="#i-arrow"/></svg></button>`;
  }
  panel(`<div class="recipe">
    <div class="rc-head">${K.videos?.[0] ? `<span class="rc-ph" style="background-image:url('https://i.ytimg.com/vi/${encodeURIComponent(K.videos[0].id)}/mqdefault.jpg')"></span>` : '<span class="rc-ph pot">🍲</span>'}<span><small>${L('Vidhi', 'Recipe', 'ಅಡುಗೆ ವಿಧಾನ')}</small><b>${esc(cap(K.dish))}</b>${info ? `<em>${esc(info)}</em>` : ''}</span></div>
    <p class="opt-label">${L('Saaman', 'Ingredients', 'ಸಾಮಗ್ರಿ')}</p>
    <div class="ingr">${r.ingredients.map(g => `<span>${esc(g.name)}${g.qty ? ` <small>${esc(g.qty)}</small>` : ''}</span>`).join('')}</div>
    <p class="opt-label">${stepW()} ${done ? `${r.steps.length}/${r.steps.length}` : K.step < 0 ? `0/${r.steps.length}` : `${K.step + 1}/${r.steps.length}`}</p>
    <ol class="rsteps">${steps}</ol>
    <div class="rc-nav">
      <button data-rc="prev" ${K.step <= 0 ? 'disabled' : ''}><svg class="ic"><use href="#i-back"/></svg>${L('Peeche', 'Back', 'ಹಿಂದೆ')}</button>
      <button data-rc="again">${L('Phir se', 'Again', 'ಮತ್ತೆ')}</button>
      <button class="go" data-rc="next">${done ? L('Ho gaya', 'Done', 'ಆಯಿತು') : K.step < 0 ? L('Shuru karein', 'Start', 'ಶುರು ಮಾಡಿ') : L('Aage', 'Next', 'ಮುಂದೆ')}<svg class="ic"><use href="#i-arrow"/></svg></button>
    </div>
    ${K.videosShown ? '' : `<button class="yt-more" data-rc="video"><svg class="ic"><use href="#i-video"/></svg>${L('YouTube par video dekhiye', 'Watch a video on YouTube', 'YouTube ನಲ್ಲಿ ವಿಡಿಯೋ ನೋಡಿ')}</button>`}
    ${vids}</div>`);
  const now = $('#panel .rsteps li.now');
  if (now) now.scrollIntoView({ block: 'center' });
}

/* bhajans and songs */
function renderVideosLoading() {
  panel(`<div class="searching"><p class="s-title"><i></i>${L(`${esc(cap(V.label || 'Video'))} dhoondh rahi hoon…`, `Finding ${esc(V.label || 'videos')}…`, `${esc(V.label || 'ವಿಡಿಯೋ')} ಹುಡುಕುತ್ತಿದ್ದೇನೆ…`)}</p>
    <div class="skel vskel"><b></b><div><em></em><em></em></div></div><div class="skel vskel"><b></b><div><em></em><em></em></div></div><div class="skel vskel"><b></b><div><em></em><em></em></div></div></div>`);
}
function renderVideos(playing = null) {
  const head = V.deity ? `<span class="deity-ic">${esc(V.deity.letter)}</span>` : '<span class="deity-ic song">♪</span>';
  panel(`<div class="shop-head">${head}<span><small>${V.kind === 'bhajan' ? L('Bhajan', 'Bhajans', 'ಭಜನೆ') : L('Gaane', 'Songs', 'ಹಾಡುಗಳು')}</small><b>${esc(cap(V.label))}</b></span></div>
    ${playing ? `<p class="hint playing">${L('YouTube par chal raha hai', 'Playing on YouTube', 'YouTube ನಲ್ಲಿ ಹಾಕಿದೆ')}: ${esc(playing.title)}</p>` : ''}
    ${vidList(V.list)}
    <button class="yt-more" data-ytsearch="music">${L('Aur dekhiye YouTube par', 'See more on YouTube', 'YouTube ನಲ್ಲಿ ಇನ್ನಷ್ಟು ನೋಡಿ')}<svg class="ic"><use href="#i-arrow"/></svg></button>`);
}
function renderDeities() {
  panel(`<p class="opt-label">${L('Kaunse bhagwaan ke bhajan?', 'Bhajans of which god?', 'ಯಾವ ದೇವರ ಭಜನೆ?')}</p><div class="deities">${Md.DEITIES.map(d => `
    <button class="deity" data-deity="${d.id}"><span class="deity-ic">${esc(d.letter)}</span><b>${esc(d.name)}</b></button>`).join('')}</div>`);
}
const SONG_CHIPS_HI = ['Lata Mangeshkar', 'Kishore Kumar', 'Mohammed Rafi', 'Purane gaane', 'Ghazal'];
const SONG_CHIPS = () => L(SONG_CHIPS_HI, ['Lata Mangeshkar', 'Kishore Kumar', 'Mohammed Rafi', 'Old Hindi songs', 'Ghazal'],
  ['Dr. Rajkumar', 'S. P. Balasubrahmanyam', 'S. Janaki', 'Kannada old songs', 'Bhavageethe']);
function renderSongAsk() {
  panel(`<div class="want"><span class="want-ic">🎵</span><b>${L('Gaane', 'Songs', 'ಹಾಡುಗಳು')}</b><small>${L('Kaunsa gaana sunna hai?', 'Which song would you like?', 'ಯಾವ ಹಾಡು ಕೇಳಬೇಕು?')}</small><div class="chips">${SONG_CHIPS().map(s => `<button data-song="${esc(s)}">${esc(s)}</button>`).join('')}</div></div>`);
}

/* no internet */
function renderNetOff(waiting = false) {
  panel(`<div class="netoff"><span class="net-ic"><svg viewBox="0 0 24 24"><path d="M2 8.8a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1.3" fill="currentColor" stroke="none"/><path class="x" d="M3 3l18 18"/></svg></span>
    <h3>${waiting ? L('Internet chalu ho raha hai…', 'Turning the internet on…', 'ಇಂಟರ್ನೆಟ್ ಆನ್ ಆಗುತ್ತಿದೆ…') : L('Internet band ya dheema hai', 'The internet is off or slow', 'ಇಂಟರ್ನೆಟ್ ಆಫ್ ಅಥವಾ ನಿಧಾನವಾಗಿದೆ')}</h3>
    <p>${waiting ? L('Bas kuch second. Internet aate hi main aage badhungi.', 'Just a few seconds. As soon as it is back, I will carry on.', 'ಕೆಲವೇ ಸೆಕೆಂಡು. ಇಂಟರ್ನೆಟ್ ಬಂದ ತಕ್ಷಣ ಮುಂದುವರಿಯುತ್ತೇನೆ.') : L('Wi-Fi ya Mobile data chalu karna hoga.', 'Wi-Fi or mobile data needs to be on.', 'Wi-Fi ಅಥವಾ Mobile data ಆನ್ ಮಾಡಬೇಕು.')}</p>
    ${waiting ? '<div class="net-wait"><i></i></div>' : `<div class="net-btns"><button class="go" data-net="on">${L('Haan, chalu kar do', 'Yes, turn it on', 'ಹೌದು, ಆನ್ ಮಾಡಿ')}</button><button data-net="no">${L('Abhi nahi', 'Not now', 'ಈಗ ಬೇಡ')}</button></div>`}</div>`);
}

function showCats() {
  panel(`<div class="cats">${B.CATALOG.map(c => `<button class="cat" data-cat="${c.id}"><i>${c.emoji}</i>${cap(cname(c))}</button>`).join('')}</div><p class="hint">${L('Jo chahiye, uski tasveer par dabaiye', 'Tap the picture of what you need', 'ಬೇಕಾದದ್ದರ ಚಿತ್ರದ ಮೇಲೆ ಒತ್ತಿ')}${AI.ready ? L(', ya kuch aur boliye', ', or say something else', ', ಅಥವಾ ಬೇರೆ ಏನಾದರೂ ಹೇಳಿ') : ''}</p>`);
}

/* =================== Bazaar (made-up shopping app) =================== */
function setBz(view) {
  S.bz = view; body.dataset.bz = view;
  document.querySelectorAll('.bz-view').forEach(v => v.classList.toggle('on', v.id === `bz-${view}`));
}
function renderBzHome() {
  const nb = B.CATEGORY_BY_ID.notebook, tea = B.CATEGORY_BY_ID.tea, k = S.chosen?.shopIndex ?? 0;
  const veg = B.SABZI_ITEMS.slice(0, 2).map((it, i) => ({ o: { brand: 'Taaza', title: `${cap(it.name)} · 1 ${it.unit}`, price: it.prices[k], emoji: it.emoji, cover: COVERS[(i + 1) % 4] }, cat: B.CATEGORY_BY_ID.sabzi }));
  const picks = [...veg, { o: nb.options[2], cat: nb }, { o: tea.options[1], cat: tea }];
  $('#bzHomeGrid').innerHTML = picks.map(({ o, cat }) => `<div class="bz-card"><span class="art" style="background:${tint(o)}">${art(o, cat)}</span><b>${esc(o.title)}</b><span>₹${o.price}</span></div>`).join('');
}
async function typeQuery(text) {
  const q = $('#bzQuery'); q.textContent = '';
  for (const ch of text) { q.textContent += ch; await wait(110); }
}
function shopShelf() {
  const i = S.chosen.shopIndex;
  const others = B.SABZI_ITEMS.filter(it => it !== S.item).map((it, k) => ({ id: `o-${it.id}`, brand: S.chosen.brand, title: `${cap(it.name)} · 1 ${it.unit}`, spec: `1 ${it.unit}`, price: it.prices[i], emoji: it.emoji, cover: COVERS[(k + 1) % COVERS.length] }));
  return [S.chosen, ...others];
}
function renderResults(show) {
  const opts = !show ? [] : S.chosen?.shop ? shopShelf() : S.cat.options?.includes(S.chosen) ? S.cat.options : S.options;
  $('#bzCount').textContent = show ? L(`"${query()}" ke ${opts.length} nateeje`, `${opts.length} results for "${query()}"`, `"${query()}" ಗೆ ${opts.length} ಫಲಿತಾಂಶಗಳು`) : '';
  $('#bzResults').innerHTML = opts.map(o => `
    <button class="bz-res" id="res-${o.id}">
      <span class="art" style="background:${tint(o)}">${art(o)}</span>
      <span><span class="t">${esc(o.title)}</span><span class="m">${esc(meta(o))}</span>${stars(o)}<span class="p">₹${o.price}<s>₹${mrp(o)}</s></span></span>
    </button>`).join('');
}
function renderProduct(o) {
  $('#bzPImg').style.background = `linear-gradient(to bottom, ${tint(o)}, ${o.cover}08)`;
  $('#bzPImg').innerHTML = art(o);
  const off = Math.round((1 - o.price / mrp(o)) * 100);
  $('#bzPInfo').innerHTML = `<span class="brand-l">${esc(String(o.brand).toUpperCase())}</span><h2>${esc(o.title)}</h2>${stars(o)} ${o.reviews ? `<small style="color:#6B6C75">${o.reviews.toLocaleString('en-IN')} reviews</small>` : ''}
    <div class="price-row"><b>₹${o.price}</b><s>₹${mrp(o)}</s><em>${off}% ${L('chhoot', 'off', 'ರಿಯಾಯಿತಿ')}</em></div>
    <div class="deliv"><svg class="ic"><use href="#i-truck"/></svg>${L('Kal tak muft delivery', 'Free delivery by tomorrow', 'ನಾಳೆಯೊಳಗೆ ಉಚಿತ ಡೆಲಿವರಿ')}</div>
    <ul><li>${esc(meta(o))}</li><li>${esc(I.isHindi() ? (o.paper || o.strength || '') : (o.strength || ''))}</li><li>${L('7 din mein wapsi', '7-day returns', '7 ದಿನಗಳಲ್ಲಿ ವಾಪಸ್')}</li></ul>`;
  $('#bzAdd').hidden = false; $('#bzGoCart').hidden = true;
}
function addToCart() {
  $('#bzAdd').hidden = true; $('#bzGoCart').hidden = false;
  $('#bzCartBadge').hidden = false;
  const t = $('#toast'); t.textContent = L('✓ Cart mein jud gaya', '✓ Added to cart', '✓ ಕಾರ್ಟ್‌ಗೆ ಸೇರಿತು'); t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 1800);
}
function renderCart() {
  const o = S.chosen;
  $('#bzCartBody').innerHTML = `<div class="bz-block"><div class="bz-item"><span class="art" style="background:${tint(o)}">${art(o)}</span><span><span class="t">${esc(o.title)}</span><br><span class="bz-qty">− 1 +</span></span><b>₹${o.price}</b></div></div>
    <div class="bz-block"><h6>${L('Bill', 'Bill', 'ಬಿಲ್')}</h6><div class="bz-bill"><span>${L('Saaman', 'Items', 'ಸಾಮಾನು')}</span><span>₹${mrp(o)}</span><span>${L('Chhoot', 'Discount', 'ರಿಯಾಯಿತಿ')}</span><span class="free">−₹${mrp(o) - o.price}</span><span>Delivery</span><span class="free">${L('Muft', 'Free', 'ಉಚಿತ')}</span><span class="tot">${L('Kul', 'Total', 'ಒಟ್ಟು')}</span><span class="tot">₹${o.price}</span></div></div>`;
  $('#bzCartTotal').textContent = `₹${o.price}`;
  setBz('cart');
}
function renderCheckout() {
  const o = S.chosen;
  $('#bzCheckoutBody').innerHTML = `<div class="bz-block"><h6>${L('Pata', 'Address', 'ವಿಳಾಸ')}</h6><div class="bz-addr"><svg class="ic"><use href="#i-pin"/></svg><div><b>${L('Ghar', 'Home', 'ಮನೆ')}</b><span>12, Shanti Nagar, Gali no. 3, 110001</span></div></div></div>
    <div class="bz-block"><h6>Delivery</h6><div class="bz-addr"><svg class="ic"><use href="#i-truck"/></svg><div><b>${L('Kal tak', 'By tomorrow', 'ನಾಳೆಯೊಳಗೆ')}</b><span>${esc(o.title)} · ₹${o.price}</span></div></div></div>
    <div class="bz-block bz-paylist"><h6>Payment</h6><div><i></i>Cash on Delivery</div><div><i></i>UPI</div></div>`;
}

/* =================== Baat-Cheet (made-up calling app) =================== */
const AVATAR = { raju: '👦', meena: '👩', suresh: '👨' };
const LAST_MSG_HI = { raju: 'Dadi, kab baat karogi? 😊', meena: 'Maa, khana kha liya?', suresh: 'Kal aata hoon 🙏' };
const LAST_MSG = new Proxy({}, { get: (t, k) => L(LAST_MSG_HI, { raju: 'Grandma, when will we talk? 😊', meena: 'Mom, have you eaten?', suresh: 'Coming tomorrow 🙏' },
  { raju: 'ಅಜ್ಜಿ, ಯಾವಾಗ ಮಾತಾಡ್ತೀರಾ? 😊', meena: 'ಅಮ್ಮ, ಊಟ ಆಯ್ತಾ?', suresh: 'ನಾಳೆ ಬರ್ತೀನಿ 🙏' })[k] });
function setChat(view) {
  body.dataset.chat = view;
  document.querySelectorAll('.ch-view').forEach(v => v.classList.toggle('on', v.id === `ch-${view}`));
}
function renderContacts() {
  const order = ['meena', 'raju', 'suresh'].map(id => B.PEOPLE.find(p => p.id === id));
  $('#chContacts').innerHTML = order.map((p, i) => `
    <button class="ch-contact" id="ct-${p.id}"><span class="ch-av">${AVATAR[p.id]}</span>
      <span class="ch-c"><b>${p.name} <small>(${esc(Ob.relLabel(p.relation) || p.relation)})</small></b><span>${LAST_MSG[p.id]}</span></span><span class="ch-time">${['9:12', '8:40', L('Kal', 'Yesterday', 'ನಿನ್ನೆ')][i]}</span></button>`).join('');
}
function renderChat() {
  const p = S.person;
  $('#chAv').textContent = AVATAR[p.id]; $('#chName').textContent = p.name;
  $('#chBody').innerHTML = `<div class="ch-day">${L('Aaj', 'Today', 'ಇಂದು')}</div><div class="ch-msg">${LAST_MSG[p.id]}</div><div class="ch-msg">${L('Video call karna, mujhe aapko kuch dikhana hai 🎨', 'Video call me, I want to show you something 🎨', 'ವಿಡಿಯೋ ಕಾಲ್ ಮಾಡಿ, ನಿಮಗೆ ಏನೋ ತೋರಿಸಬೇಕು 🎨')}</div>`;
  setChat('chat');
}
function startCallScreen() {
  const p = S.person;
  $('#chCallAv').textContent = AVATAR[p.id]; $('#chCallName').textContent = p.name;
  $('#chCallState').textContent = L('Video call ja rahi hai…', 'Video calling…', 'ವಿಡಿಯೋ ಕಾಲ್ ಹೋಗುತ್ತಿದೆ…');
  $('#ch-call').classList.remove('live');
  clearInterval(S.callTimer);
  setTimeout(() => {
    if (S.step !== 'cCall') return;
    $('#ch-call').classList.add('live');
    let t = 0;
    const show = () => { const tm = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; $('#chCallState').textContent = L(`${p.name} se baat ho rahi hai · ${tm}`, `Talking to ${p.name} · ${tm}`, `${p.name} ಜೊತೆ ಮಾತು · ${tm}`); };
    show();
    S.callTimer = setInterval(() => { t++; show(); }, 1000);
  }, 2500);
  setChat('call');
}

/* =================== taps =================== */
// Hand tremor: repeated taps on the same thing within a second count once.
let lastTap = { el: null, t: 0 };
document.addEventListener('click', (e) => {
  const el = e.target.closest('button') || e.target;
  const now = Date.now();
  if (el === lastTap.el && now - lastTap.t < 1000) { e.stopImmediatePropagation(); e.preventDefault(); return; }
  lastTap = { el, t: now };
}, true);

function appTap(e) {
  if (S.stage !== 'guide' || S.mode !== 'app') return;
  const st = STEPS[S.step];
  if (!st) return;
  const el = $(st.target());
  if (el && el.contains(e.target)) { interrupt(); advance(); return; }
  if (e.target.closest('[data-bz-back], [data-ch-back]')) { interrupt(); goBackStep(); return; }
  wrongTap();
}
$('#bazaar').addEventListener('click', appTap, true);
$('#chat').addEventListener('click', appTap, true);

$('#panel').addEventListener('click', (e) => {
  const rb = e.target.closest('[data-real]');
  if (rb && S.stage === 'real' && R.phase === 'pick') { interrupt(); return realChoose(R.list[+rb.dataset.real]); }
  const sb = e.target.closest('[data-shop]');
  if (sb && S.stage === 'real' && R.phase === 'recommend' && R.compare.some(g => g.app === sb.dataset.shop)) { interrupt(); return realOrder(sb.dataset.shop); }
  const opt = e.target.closest('[data-opt]');
  if (opt && (S.stage === 'options' || S.stage === 'confirm')) { interrupt(); return choose(S.options.find(o => o.id === opt.dataset.opt), false); }
  const ch = e.target.closest('[data-callhelper]');
  if (ch && S.stage === 'callWho') { const h = RS.profile().helper; interrupt(); return callConfirm({ name: h.name || h.relation, number: h.number }); }
  const cp = e.target.closest('[data-callpick]');
  if (cp && S.stage === 'callPick') { interrupt(); return callConfirm(C.matches[+cp.dataset.callpick]); }
  const rc = e.target.closest('[data-rc]');
  if (rc && S.stage === 'recipe' && K.data) {
    interrupt();
    const c = rc.dataset.rc;
    return recipeHear({ type: '' }, [{ next: 'aage', prev: 'peeche', again: 'phir se', video: 'video' }[c]]);
  }
  const vb = e.target.closest('[data-video]');
  if (vb) {
    interrupt();
    if (S.stage === 'recipe' && K.videos) return playVideo(K.videos[+vb.dataset.video], false);
    if (V.list[+vb.dataset.video]) return playVideo(V.list[+vb.dataset.video], true);
    return;
  }
  const ys = e.target.closest('[data-ytsearch]');
  if (ys) { interrupt(); return ys.dataset.ytsearch === 'recipe' ? openSearch(K.vq, L(`${K.dish} ki vidhi`, `the ${K.dish} recipe`, `${K.dish} ಅಡುಗೆ ವಿಧಾನ`), true) : openSearch(V.query, V.label, true); }
  const dt = e.target.closest('[data-deity]');
  if (dt && S.stage === 'musicWho') {
    const d = Md.DEITY_BY_ID[dt.dataset.deity];
    interrupt(); showHeard(bhajansOf(d));
    return findVideos(d.query, 'bhajan', bhajansOf(d), d);
  }
  const sg = e.target.closest('[data-song]');
  if (sg && S.stage === 'musicWho') { interrupt(); const s = sg.dataset.song; showHeard(s); return findVideos(`${s} songs`, 'song', L(`${s} ke gaane`, `${s} songs`, s)); }
  const nb = e.target.closest('[data-net]');
  if (nb && S.stage === 'netOff') {
    interrupt();
    return nb.dataset.net === 'on' ? turnNetOn() : netGiveUp(NET_LATER());
  }
  const hb = e.target.closest('[data-hist]');
  if (hb) { const h = histList()[+hb.dataset.hist]; return h && startFlow(3, h.say, h.title); }
  const so = e.target.closest('[data-sos]');
  if (so && ['sosConfirm', 'sosAfter', 'calling', 'done'].includes(S.stage) && S.task === 'sos') {
    interrupt();
    const a = so.dataset.sos;
    if (a === '112') return sos112();
    if (a === 'send') return sosSend();
    if (a === 'call') return sosAfterHear({ type: 'yes' }, ['haan']);
  }
  const flow = e.target.closest('[data-flow]');
  if (flow) return startFlow(+flow.dataset.flow);
  const who = e.target.closest('[data-person]');
  if (who && S.stage === 'who') { interrupt(); return callFlow(B.PEOPLE.find(p => p.id === who.dataset.person)); }
  const cat = e.target.closest('[data-cat]');
  if (cat) { interrupt(); return want(B.CATEGORY_BY_ID[cat.dataset.cat]); }
  const it = e.target.closest('[data-item]');
  if (it) { interrupt(); return want(B.CATEGORY_BY_ID.sabzi, null, N.ITEM_BY_ID[it.dataset.item]); }
  const qb = e.target.closest('[data-qty]');
  if (qb && S.stage === 'qty') { interrupt(); return compareShops(parseFloat(qb.dataset.qty)); }
  const bud = e.target.closest('[data-budget]');
  if (bud && S.stage === 'budget') { interrupt(); return search(JSON.parse(bud.dataset.budget)); }
});

function orbTap() {
  if (S.stage === 'searching' || S.stage === 'opening') return;
  Voice.unlock();
  if (S.stage === 'idle') { body.classList.remove('idle'); S.stage = 'ask'; renderSuggest(); return say(greeting()); }
  const wasListening = body.classList.contains('listening');
  interrupt(); S.silences = 0;
  if (wasListening) return setStatus(idleStatus());
  hear(++S.gen);
}
$('#orb').addEventListener('click', orbTap);
$('#homeBtn').addEventListener('click', goHome);
$('#profBtn').addEventListener('click', () => { Voice.unlock(); openProfile(); });
$('#floatOrb').addEventListener('click', () => (S.stage === 'done' ? closeApp() : orbTap()));
$('#showMe').addEventListener('click', () => { interrupt(); showMeAction(); });
$('#permAllow').addEventListener('click', allowPerm);
$('#permDeny').addEventListener('click', denyPerm);

// typed input: only for testing on a computer without a mic
$('#kbToggle').addEventListener('click', () => { const k = $('#kb'); k.hidden = !k.hidden; if (!k.hidden) $('#kbInput').focus(); });
$('#kb').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('#kbInput').value.trim();
  if (!v) return;
  $('#kbInput').value = '';
  Voice.unlock();
  interrupt();
  showHeard(v); S.rawAlts = [v];
  handle(I.convertAlts([v]));
});

/* =================== start =================== */
const GUIDE_LINES = [
  "Theek hai, main 'Screen dikhao' button chalu karti hoon.",
  "Iske liye mujhe doosre apps ke upar dikhne ki ijazat chahiye. 'Ijazat dein' dabaiye.",
  "Ho gaya! Ab aap jis bhi page par hon, wahan 'Screen dikhao' ka peela button dikhega. Abhi us par dabaiye.",
  'Accha, aapko ek peele rang ka gola dikh raha hai? Uske andar wale button par dabaiye.',
  'Haan haan, wahi! Us par dabaiye.', 'Main aapke liye likh deti hoon.',
];
body.classList.add('idle');
renderWelcome();
{
  const prof = savedProfile();
  if (prof?.done) { applyProfile(prof); renderWelcome(); Shop?.onboarded?.(); }
  else {
    runOnboarding($('#screen'), {
      listen: listenOnce, speak: (t, r) => speak(t, r),
      stop: () => { stopListening(); Voice.stop(); body.classList.remove('speaking'); },
      unlock: () => Voice.unlock(), native: IS_NATIVE,
    }).then((p) => {
      applyProfile(p); renderWelcome(); Shop?.onboarded?.();
      setStatus(idleStatus());
      if (!p.skipped) { body.classList.remove('idle'); S.stage = 'ask'; renderSuggest(); say(greeting()); }
    });
  }
}
setStatus(idleStatus());
caption('');
Voice.prefetch(I.isHindi() ? [greeting(), 'Main sun rahi hoon, aaram se boliye.', 'Theek hai, copy. Kitne rupaye tak ki dekhoon?',
  'Ji zaroor, bas ek minute dijiye. Main dekh kar batati hoon ki kaun kaun si available hain.',
  'Aapko upar search ka dabba dikh raha hai? Us par dabaiye.'] : [greeting()]);

const tick = () => { const d = new Date(); $('#clock').textContent = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
tick(); setInterval(tick, 20000);

(() => {
  const notes = [];
  if (!SR) notes.push(L('Is browser mein awaaz pehchaan nahi hoti. Google Chrome mein kholiye.', 'This browser cannot recognise speech. Please open it in Google Chrome.', 'ಈ ಬ್ರೌಸರ್ ಧ್ವನಿ ಗುರುತಿಸುವುದಿಲ್ಲ. Google Chrome ನಲ್ಲಿ ತೆರೆಯಿರಿ.'));
  else if (IS_BRAVE) notes.push(L('Brave mein awaaz pehchaan nahi chalti. Google Chrome mein kholiye.', 'Speech recognition does not work in Brave. Please open it in Google Chrome.', 'Brave ನಲ್ಲಿ ಧ್ವನಿ ಗುರುತಿಸುವಿಕೆ ಕೆಲಸ ಮಾಡುವುದಿಲ್ಲ. Google Chrome ನಲ್ಲಿ ತೆರೆಯಿರಿ.'));
  if (!window.isSecureContext) notes.push(L('Mic ke liye https ya localhost chahiye.', 'The mic needs https or localhost.', 'ಮೈಕ್‌ಗೆ https ಅಥವಾ localhost ಬೇಕು.'));
  if (notes.length) { $('#kb').hidden = false; setStatus(notes.join(' ')); }
})();

// for automated tests
window.__basbolo = { S, R, C, M, K, V, NET, E, F, histList, handle, onShop, missingWords: () => [...Voice.missing] };
