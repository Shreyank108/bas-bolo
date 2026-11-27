// Bas Bolo — voice-first guide. Three rules:
// 1) what we can do, we do  2) where we can't, we walk with you  3) where we shouldn't, we say so.
import * as N from './nlu.js';
import * as Voice from './voice.js';

const $ = (s) => document.querySelector(s);
const body = document.body;
const KEY = 'basbolo.v1';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = (patch) => { try { localStorage.setItem(KEY, JSON.stringify({ ...load(), ...patch })); } catch { /* private mode */ } };

const S = {
  step: 'start', stack: [], gen: 0, lastSay: '',
  lines: [], queue: [], current: null, pendingQty: null, guess: null,
  fails: 0, silences: 0, paused: false, greeted: false, familyHinted: false, pricesDeclined: false,
  store: 0, cart: [], storeIdx: 0,
  person: null,
  orders: load().orders || 0, vcDone: load().vcDone || 0,
  revealed: false, learnTimer: null, praise: '', learn: { hits: 0, total: 0 },
  lastOutside: 0,
};

/* ============ voice ============ */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

let rec = null;
function stopListening() {
  if (rec) { try { rec.abort(); } catch { /* already stopped */ } rec = null; }
  body.classList.remove('listening');
}

// Never listen while speaking.
async function speak(text, rate = 0.85) {
  stopListening();
  body.classList.add('speaking');
  await Voice.speak(text, rate);
  body.classList.remove('speaking');
}

function listenOnce() {
  return new Promise(resolve => {
    if (!SR) return resolve({ error: 'unsupported' });
    stopListening();
    const r = new SR(); rec = r;
    r.lang = 'hi-IN'; r.continuous = false; r.interimResults = true; r.maxAlternatives = 5;
    let finalAlts = null, interim = '', error = null;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalAlts = Array.from(res).map(a => a.transcript);
        else interim = res[0].transcript;
      }
      if (!finalAlts) showInterim(interim);
    };
    r.onerror = (e) => { error = e.error; };
    r.onend = () => {
      if (rec === r) rec = null;
      body.classList.remove('listening');
      clearInterim();
      if (error === 'aborted') resolve({ error });
      else if (finalAlts) resolve({ alts: finalAlts });
      else if (interim) resolve({ alts: [interim] });
      else resolve({ error: error || 'no-speech' });
    };
    try { r.start(); body.classList.add('listening'); setStatus('Sun raha hoon… boliye'); }
    catch { resolve({ error: 'start' }); }
  });
}

/* ============ ui helpers ============ */
const setView = (v) => { body.dataset.view = v; $('#stage').scrollTop = 0; };
const setStatus = (t) => { $('#status').textContent = t; };
function bubble(text, who) {
  const log = $('#log');
  clearInterim();
  // keep one question and one answer on screen: big text, no scrolling
  const lastUser = log.lastElementChild?.classList.contains('user') ? log.lastElementChild : null;
  [...log.children].forEach(c => { if (who === 'app' ? c !== lastUser : c.classList.contains('user')) c.remove(); });
  const b = document.createElement('div');
  b.className = 'bubble ' + who; b.textContent = who === 'app' ? cap(text) : text;
  log.append(b);
}
function showInterim(text) {
  let b = $('#log .interim');
  if (!b) { b = document.createElement('div'); b.className = 'bubble user interim'; $('#log').append(b); }
  b.textContent = text + '…';
}
function clearInterim() { const b = $('#log .interim'); if (b) b.remove(); }
function clearHl() { document.querySelectorAll('.hl').forEach(e => e.classList.remove('hl', 'big')); }
function highlight(el, big) {
  clearHl();
  if (!el) return;
  el.classList.add('hl'); if (big) el.classList.add('big');
  el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
const rupees = (n) => `₹${n}`;
const storeName = () => N.STORES[S.store];

/* ============ conversation core ============ */
async function say(text, { rate = 0.85, listen = true } = {}) {
  const g = ++S.gen;
  text = text.replace(/\s+/g, ' ').trim();
  S.lastSay = text;
  bubble(text, 'app');
  setStatus('');
  await speak(text, rate);
  if (g !== S.gen) return;
  if (listen && !S.paused) hear(g);
  else setStatus('Boliye dabaiye');
}

async function hear(g = ++S.gen) {
  const res = await listenOnce();
  if (g !== S.gen) return;
  setStatus('Boliye dabaiye');
  if (res.error) return onVoiceError(res.error);
  S.silences = 0;
  bubble(res.alts[0], 'user');
  handle(res.alts);
}

function onVoiceError(err) {
  if (err === 'aborted') return;
  if (err === 'no-speech') {
    S.silences++;
    if (S.silences <= 2) return say('Main sun raha hoon, aaram se boliye.');
    S.silences = 0;
    return say("Jab tayyar hon, neeche 'Boliye' dabaiye.", { listen: false });
  }
  if (err === 'network') return go('pictures');
  if (err === 'not-allowed' || err === 'service-not-allowed') {
    openKeyboard();
    return say('Mic ki ijazat nahi mili. Upar address bar mein mic ko allow kijiye.', { listen: false });
  }
  if (err === 'audio-capture') return say('Phone ka mic nahi mil raha. Kya koi aur app mic use kar raha hai?', { listen: false });
  if (err === 'unsupported') { openKeyboard(); return say('Is browser mein sunna nahi chalta. Kripya Chrome mein kholiye.', { listen: false }); }
  setStatus('Boliye dabaiye');
}

/* ============ steps ============ */
const TRANSIENT = new Set(['guess', 'pictures']);
const isLearning = (st) => !!st.learnable && (st.learnable === 'vc' ? S.vcDone : S.orders) >= 1;
const curItem = () => S.lines[S.storeIdx]?.item;

function go(step, opts = {}) {
  clearTimeout(S.learnTimer);
  const st = STEPS[step];
  if (!TRANSIENT.has(step) && S.stack[S.stack.length - 1] !== step) S.stack.push(step);
  if (S.stack.length > 30) S.stack.shift();
  S.step = step; S.revealed = false;
  if (!opts.keepFails) S.fails = 0;
  setView(st.view);
  clearHl();
  st.enter?.();
  if (isLearning(st)) S.learn.total++;
  $('#learnBadge').hidden = !isLearning(st);
  instruct({ prefix: opts.prefix || '' });
}

function instruct({ prefix = '', rate = 0.85, big = false } = {}) {
  const st = STEPS[S.step];
  let text = st.text();
  clearHl();
  if (st.target) {
    const hidden = isLearning(st) && !S.revealed && !big;
    if (hidden) {
      text = 'Yaad hai ab kya dabana hai? Koshish kijiye.';
      S.learnTimer = setTimeout(() => { S.revealed = true; instruct({ prefix: 'Koi baat nahi, main dikhata hoon.' }); }, 8000);
    } else {
      S.revealed = true;
      highlight($(st.target()), big);
    }
  }
  if (S.praise) { prefix = `${S.praise} ${prefix}`; S.praise = ''; }
  say(`${prefix} ${text}`.trim(), { rate, listen: st.listen !== false });
}

// "Mujhe dikhao" / "samajh nahi aaya": slower, bigger.
function showMe() { clearTimeout(S.learnTimer); S.revealed = true; instruct({ rate: 0.7, big: true }); }

function tapTarget(step, fn) {
  if (S.step !== step) return; // the stage handler explains wrong taps
  clearTimeout(S.learnTimer);
  if (isLearning(STEPS[step]) && !S.revealed) { S.learn.hits++; S.praise = 'Shabaash! Aapko yaad tha.'; }
  fn();
}

function outsideTap() {
  const st = STEPS[S.step];
  if (!st.target || Date.now() - S.lastOutside < 2500) return;
  S.lastOutside = Date.now();
  clearTimeout(S.learnTimer);
  S.revealed = true;
  highlight($(st.target()), true);
  say('Koi baat nahi, yeh chamakta hua button dabaiye.');
}

const GREETING = 'Namaste ji! Main ghar ka saaman mangwane aur video call karne mein madad karta hoon. Bataiye, aaj kya chahiye?';
const ex = (item) => ({ weight: "jaise 'ek kilo' ya 'aadha kilo'", volume: "jaise 'ek litre'", count: `jaise 'ek ${item.unit}' ya 'do ${item.unit}'`, grams: "jaise 'ek dibba'" }[item.kind]);

const STEPS = {
  home: {
    view: 'home',
    text: () => (S.greeted ? 'Aur kya madad karoon? Boliye.' : (S.greeted = true, GREETING)),
    onSpeech: (u) => homeSpeech(u),
  },
  askItem: {
    view: 'home', items: true,
    text: () => (S.pendingQty ? 'Kaunsi cheez chahiye?' : 'Ji zaroor. Kaunsi cheez aur kitni chahiye?'),
    onSpeech: (u) => {
      if (u.type === 'order') return addLines(u.lines);
      if (u.type === 'quantity') { S.pendingQty = u.loneQty; return instruct(); } // pause mid-sentence: merge with next answer
      if ((u.type === 'enough' || u.type === 'no') && S.lines.length) return go('prices');
      if (u.type === 'yes' || u.type === 'grocery') return instruct();
      return false;
    },
  },
  askQty: {
    view: 'qty',
    enter: renderQty,
    text: () => `${S.current.item.name} kitna chahiye? ${cap(ex(S.current.item))}.`,
    onSpeech: (u, alts) => {
      const item = S.current.item;
      if (u.type === 'quantity') return setQty(N.qtyForItem(item, u.loneQty));
      if (u.type === 'order') {
        const same = u.lines.find(l => l.item === item);
        if (same?.qty) return setQty(same.qty);
        if (!same) { S.current = null; return addLines(u.lines); }
      }
      if (alts.some(a => /^\s*(do|दो)\s*$/i.test(a))) return setQty(item.kind === 'grams' ? 2 : 2);
      return false;
    },
  },
  confirm: {
    view: 'confirm',
    enter: () => { $('#confirmEmoji').textContent = S.current.item.emoji; $('#confirmText').textContent = N.lineText(S.current); },
    text: () => `Aapne ${N.lineText(S.current)} kaha. Sahi hai?`,
    onSpeech: (u) => {
      if (u.type === 'yes' || u.type === 'enough') { S.lines.push(S.current); S.current = null; return nextLine(); }
      if (u.type === 'no') { S.current = null; S.queue = []; return go('askItem', { prefix: 'Koi baat nahi.' }); }
      if (u.type === 'quantity') { const q = N.qtyForItem(S.current.item, u.loneQty); if (q) { S.current.qty = q; return go('confirm'); } }
      if (u.type === 'order') { S.current = null; return addLines(u.lines); }
      return false;
    },
  },
  more: {
    view: 'more',
    enter: () => renderBasket('#basket', S.lines, false),
    text: () => 'Aur kuch chahiye, ya bas itna?',
    onSpeech: (u, alts) => {
      const named = storeFrom(alts);
      if (named !== null && S.lines.length) return openStore(named);
      if (u.type === 'order') return addLines(u.lines);
      if (u.type === 'no' || u.type === 'enough') return go('prices');
      if (u.type === 'yes' || u.type === 'grocery') return go('askItem');
      return false;
    },
  },
  guess: {
    view: 'home',
    text: () => `Kya aapne ${S.guess.item.name} kaha?`,
    onSpeech: (u) => {
      if (u.type === 'yes') {
        const lone = S.guess.alts.map(a => N.parseOrder(a).loneQty).find(Boolean);
        const qty = (lone && N.qtyForItem(S.guess.item, lone)) || null;
        S.fails = 0;
        return addLines([{ item: S.guess.item, qty }]);
      }
      if (u.type === 'order') return addLines(u.lines);
      if (u.type === 'no') {
        S.fails++;
        if (S.fails >= 2) return go('pictures');
        return go(S.guess.back, { prefix: 'Koi baat nahi.', keepFails: true });
      }
      return false;
    },
  },
  pictures: {
    view: 'pictures',
    enter: renderPictures,
    text: () => 'Koi baat nahi, jo chahiye uski tasveer dabaiye.',
    onSpeech: (u) => {
      if (u.type === 'order') return addLines(u.lines);
      if ((u.type === 'enough' || u.type === 'no') && S.lines.length) return go('prices');
      return false;
    },
  },
  prices: {
    view: 'prices',
    enter: renderPrices,
    text: () => {
      if (S.pricesDeclined) return 'Theek hai. Jis dukaan ko kholna hai, uska naam boliye ya us par dabaiye.';
      const { best } = N.compare(S.lines);
      const lead = S.lines.length > 1 ? 'Sab milaakar ' : '';
      return `${lead}${best.store} par sabse sasta lag raha hai, lagbhag ${best.total} rupaye. Kya main ${best.store} kholoon?`;
    },
    onSpeech: (u, alts) => {
      const named = storeFrom(alts);
      if (named !== null) return openStore(named);
      if (u.type === 'yes') return openStore(N.compare(S.lines).best.index);
      if (u.type === 'no') { S.pricesDeclined = true; return instruct(); }
      if (u.type === 'order') { S.pricesDeclined = false; return addLines(u.lines); }
      return false;
    },
  },
  search: {
    view: 'store', learnable: 'shop',
    target: () => '#search',
    enter: () => resetSearch(),
    text: () => (S.storeIdx === 0 ? 'Upar chamakta hua dabba dabaiye.' : `Ab agli cheez, ${curItem().name}. Upar chamakta hua dabba dabaiye.`),
    onSpeech: (u, alts) => {
      if (u.type === 'yes' || N.actionIn(alts, 'fill') || (u.type === 'order' && u.lines.some(l => l.item === curItem()))) return doSearch();
      return false;
    },
  },
  add: {
    view: 'store', learnable: 'shop',
    target: () => `#plus-${curItem().id}`,
    enter: () => fillSearch(curItem(), false),
    text: () => `Ab ${curItem().name} ke paas plus dabaiye.`,
    onSpeech: (u, alts) => {
      if (u.type === 'yes' || N.actionIn(alts, 'add')) return doAdd();
      return false;
    },
  },
  cartBtn: {
    view: 'store', learnable: 'shop',
    target: () => '#cartBtn',
    text: () => 'Ab upar right mein thaile wala button dabaiye.',
    onSpeech: (u, alts) => {
      if (u.type === 'yes' || N.actionIn(alts, 'cart') || N.actionIn(alts, 'checkout')) return go('checkout');
      return false;
    },
  },
  checkout: {
    view: 'cart', learnable: 'shop',
    target: () => '#checkoutBtn',
    enter: renderCart,
    text: () => {
      if (S.familyHinted) return 'Ab Checkout dabaiye.';
      S.familyHinted = true;
      return "Ab Checkout dabaiye. Ghar walon se poochna ho to 'beta ko bhejo' boliye.";
    },
    onSpeech: (u, alts) => {
      if (u.type === 'yes' || N.actionIn(alts, 'checkout')) return go('payment');
      return false;
    },
  },
  payment: {
    view: 'payment',
    enter: () => { $('#payTotal').textContent = `Kul lagbhag ${rupees(cartTotal())}`; },
    text: () => 'Bhugtaan aap khud chuniye, Cash on Delivery ya Online. Main PIN ya OTP kabhi nahi poochunga.',
    onSpeech: (u, alts) => {
      if (N.actionIn(alts, 'cash')) return pay('cash');
      if (N.actionIn(alts, 'online')) return pay('online');
      return false;
    },
  },
  done: {
    view: 'done',
    enter: renderDone,
    text: () => "Order ho gaya! Agli baar bas boliye 'wahi order dobara'.",
    onSpeech: (u) => homeSpeech(u),
  },
  vcWho: {
    view: 'vc-list',
    enter: renderContacts,
    text: () => 'Zaroor. Kisse baat karni hai? Raju, Meena ya Suresh?',
    onSpeech: (u, alts) => {
      const p = N.findPerson(alts);
      if (p) { S.person = p; return go('vcContact'); }
      return false;
    },
  },
  vcContact: {
    view: 'vc-list', learnable: 'vc',
    target: () => `#contact-${S.person.id}`,
    enter: renderContacts,
    text: () => `Ab ${S.person.name} ke naam par dabaiye.`,
    onSpeech: (u) => (u.type === 'yes' ? openChat() : false),
  },
  vcCam: {
    view: 'vc-chat', learnable: 'vc',
    target: () => '#vcCam',
    enter: () => { $('#vcName').textContent = `${S.person.name} (${S.person.relation})`; },
    text: () => 'Ab upar right mein camera wala button dabaiye.',
    onSpeech: (u) => (u.type === 'yes' ? go('vcCall') : false),
  },
  vcCall: {
    view: 'vc-call',
    target: () => '#vcEnd',
    enter: () => { $('#vcAvatar').textContent = '👦'; $('#vcCalling').textContent = `${S.person.name} ko video call ja rahi hai…`; },
    text: () => `Bahut badhiya! ${S.person.name} ko video call ja rahi hai. Baat khatam ho to laal button dabaiye.`,
    onSpeech: (u) => (u.type === 'yes' ? endCall() : false),
  },
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function homeSpeech(u) {
  if (u.type === 'order') { resetOrder(); return addLines(u.lines); }
  if (u.type === 'grocery' || u.type === 'yes') { resetOrder(); return go('askItem'); }
  if (u.type === 'quantity') { resetOrder(); S.pendingQty = u.loneQty; return go('askItem'); }
  return false;
}
STEPS.home.items = true; STEPS.done.items = true; STEPS.more.items = true; STEPS.pictures.items = false;

/* ============ understanding → action ============ */
function handle(alts) {
  const u = N.understand(alts);
  const st = STEPS[S.step];
  if (!st) return;
  if (u.type === 'blocked') return instruct({ prefix: 'Maaf kijiye, is baat mein main madad nahi kar sakta.' });
  if (u.type === 'frustration') { S.revealed = true; return instruct({ prefix: 'Koi baat nahi, main phir se aaram se batata hoon.', rate: 0.7, big: !!st.target }); }
  if (u.type === 'secret') return instruct({ prefix: 'Main PIN ya OTP kabhi nahi poochta. Ye kisi ko mat bataiye, mujhe bhi nahi.' });
  if (u.type === 'command') {
    switch (u.command) {
      case 'repeat': case 'show': return showMe();
      case 'pause': return pause();
      case 'back': return goBack();
      case 'reorder': return reorder();
      case 'sendFamily': return sendFamily();
      case 'videoCall': return startVideo(alts);
    }
  }
  if (st.onSpeech && st.onSpeech(u, alts) !== false) return;
  miss(u, alts);
}

function miss(u, alts) {
  const st = STEPS[S.step];
  if (u.type === 'outOfScope') return instruct({ prefix: 'Maaf kijiye, main abhi sirf ghar ka saaman mangwane aur video call mein madad kar sakta hoon.' });
  if (st.target) {
    S.fails++;
    clearTimeout(S.learnTimer); S.revealed = true;
    return instruct({ prefix: 'Koi baat nahi.', big: S.fails >= 2, rate: S.fails >= 2 ? 0.7 : 0.85 });
  }
  if (u.type === 'guess' && (st.items || S.step === 'askQty')) {
    S.guess = { item: u.item, back: S.step === 'guess' ? S.guess.back : S.step, alts };
    return go('guess', { keepFails: true });
  }
  S.fails++;
  if (st.items && S.fails >= 2) return go('pictures');
  if (u.type === 'yes' || u.type === 'no' || u.type === 'enough') return instruct({ prefix: 'Ji.' });
  return instruct({ prefix: 'Aas-paas thoda shor hai. Phone ko munh ke paas laakar dobara boliye.' });
}

/* ============ flow actions ============ */
function resetOrder() {
  S.lines = []; S.queue = []; S.current = null; S.pendingQty = null; S.cart = []; S.storeIdx = 0; S.pricesDeclined = false;
  S.learn = { hits: 0, total: 0 };
}
function addLines(lines) {
  S.queue.push(...lines.map(l => ({ item: l.item, qty: l.qty })));
  nextLine();
}
function nextLine() {
  if (!S.queue.length) return go('more');
  S.current = S.queue.shift();
  if (S.current.qty == null && S.pendingQty) { S.current.qty = N.qtyForItem(S.current.item, S.pendingQty); S.pendingQty = null; }
  // the same item twice: add up instead of listing it twice
  go(S.current.qty == null ? 'askQty' : 'confirm');
}
function setQty(q) {
  if (!q) return false;
  S.current.qty = q;
  go('confirm');
}
function storeFrom(alts) {
  const t = alts.map(N.normalize).join(' ');
  if (/zepto|जेप्टो|ज़ेप्टो/.test(t)) return 0;
  if (/blinkit|blink it|ब्लिंकिट/.test(t)) return 1;
  if (/local|paas wali|kirana|dukaan wala|लोकल|किराना/.test(t)) return 2;
  return null;
}
function openStore(i) {
  // merge duplicates
  const merged = [];
  for (const l of S.lines) {
    const m = merged.find(x => x.item === l.item);
    if (m) m.qty = Math.round((m.qty + l.qty) * 100) / 100; else merged.push({ ...l });
  }
  S.lines = merged;
  S.store = i; S.cart = []; S.storeIdx = 0; S.pricesDeclined = false;
  renderStore();
  go('search', { prefix: `${N.STORES[i]} khul gaya.` });
}
async function doSearch() {
  clearHl();
  const g = ++S.gen; stopListening();
  await fillSearch(curItem(), true);
  if (g !== S.gen) return;
  go('add');
}
function doAdd() {
  const line = S.lines[S.storeIdx];
  S.cart.push(line);
  S.storeIdx++;
  renderStore();
  const msg = `${N.lineText(line)} thaile mein daal diya.`;
  if (S.storeIdx < S.lines.length) go('search', { prefix: msg });
  else go('cartBtn', { prefix: msg });
}
const cartTotal = () => S.cart.reduce((s, l) => s + N.priceLine(l, S.store), 0);
function pay(kind) {
  S.orders++;
  save({ orders: S.orders, lastOrder: S.cart.map(l => ({ id: l.item.id, qty: l.qty })) });
  S.paidWith = kind;
  const prefix = kind === 'online'
    ? 'PIN apne UPI app mein khud daaliye, kisi ko mat bataiye.'
    : 'Saaman aane par paise dijiye.';
  const learnLine = S.learn.hits > 0 ? ` Aapne ${S.learn.hits} button khud yaad se dabaye, shabaash!` : '';
  go('done', { prefix: prefix + learnLine });
}
function reorder() {
  const last = load().lastOrder;
  if (!last || !last.length) { resetOrder(); return go('askItem', { prefix: 'Abhi koi purana order nahi mila.' }); }
  resetOrder();
  S.lines = last.map(l => ({ item: N.ITEM_BY_ID[l.id], qty: l.qty })).filter(l => l.item);
  const list = S.lines.map(N.lineText).join(', ');
  go('prices', { prefix: `Pichli baar aapne ${list} mangaya tha.` });
}
function sendFamily() {
  const lines = S.cart.length ? S.cart : S.lines;
  if (!lines.length) return instruct({ prefix: 'Abhi thaile mein kuch nahi hai.' });
  const storeIdx = ['search', 'add', 'cartBtn', 'checkout', 'payment'].includes(S.step) ? S.store : N.compare(lines).best.index;
  const msg = [
    'Bas Bolo se order ki list:',
    ...lines.map(l => `• ${N.lineText(l)} — lagbhag ₹${N.priceLine(l, storeIdx)}`),
    `Dukaan: ${N.STORES[storeIdx]}`,
    'Kya ye theek hai? 🙏',
  ].join('\n');
  const w = window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener');
  if (!w && S.step === 'checkout') {
    highlight($('#familyBtn'), true);
    return say('Neeche WhatsApp wala button dabaiye.');
  }
  instruct({ prefix: 'WhatsApp khul raha hai. Wahan beta ka naam chun kar bhej dijiye. Wapas aakar' });
}
function pause() {
  clearTimeout(S.learnTimer);
  S.paused = true;
  say("Theek hai, ruk gaya hoon. Jab tayyar hon, neeche 'Boliye' dabaiye.", { listen: false });
}
function goBack() {
  S.stack.pop();
  const prev = S.stack.pop() || 'home';
  if (prev === 'add' && S.cart.length && S.storeIdx === S.cart.length) { S.cart.pop(); S.storeIdx--; renderStore(); }
  if (['askQty', 'confirm', 'guess'].includes(prev) && !S.current) return go('askItem', { prefix: 'Theek hai, ek kadam peeche.' });
  go(prev, { prefix: 'Theek hai, ek kadam peeche.' });
}
function startVideo(alts) {
  S.person = N.findPerson(alts);
  if (S.person) go('vcContact', { prefix: `Zaroor, ${S.person.name} se video call karte hain.` });
  else go('vcWho');
}
function openChat() { go('vcCam'); }
function endCall() {
  S.vcDone++; save({ vcDone: S.vcDone });
  go('home', { prefix: "Call khatam. Aapne khud video call kar li! Agli baar bas boliye 'pote se video call'." });
}

/* ============ rendering ============ */
// a soft colour behind each item picture
const TINT = { tomato: '#FDE9E5', onion: '#F7E9F1', potato: '#F6EEDF', milk: '#E7F0FB', bread: '#FBEEDB', agarbatti: '#EEEAF8', diya: '#FFF3D4', kapoor: '#E6F3EF' };
const tile = (it, cls = 'e', extra = '') => `<span class="${cls}" style="background:${TINT[it.id] || 'var(--surface-2)'}">${it.emoji}${extra}</span>`;
const icon = (name) => `<svg class="ic"><use href="#i-${name}"/></svg>`;

function renderQty() {
  const item = S.current.item;
  $('#qtyItem').innerHTML = `${tile(item, 'tile')}<span>${cap(item.name)}</span>`;
  const opts = { weight: [0.25, 0.5, 1, 1.5, 2], volume: [0.5, 1, 2], count: [1, 2, 3, 4], grams: [1, 2, 3] }[item.kind];
  $('#qtyGrid').replaceChildren(...opts.map(q => {
    const b = document.createElement('button');
    b.className = 'pick'; b.dataset.qty = q;
    b.innerHTML = `${tile(item, 'e', q >= 2 ? item.emoji : '')}${N.qtyText(item, q)}`;
    return b;
  }));
}
function renderBasket(sel, lines, withPrice, storeIdx = S.store) {
  $(sel).replaceChildren(...lines.map(l => {
    const li = document.createElement('li');
    li.innerHTML = `${tile(l.item)}<span>${N.lineText(l)}</span>${withPrice ? `<span class="p">${rupees(N.priceLine(l, storeIdx))}</span>` : ''}`;
    return li;
  }));
}
function renderPictures() {
  $('#picGrid').replaceChildren(...N.ITEMS.map(it => {
    const b = document.createElement('button');
    b.className = 'pick'; b.dataset.item = it.id;
    b.innerHTML = `${tile(it)}${cap(it.name)}`;
    return b;
  }));
  $('#picsDone').hidden = !S.lines.length;
}
function renderPrices() {
  const { totals, best } = N.compare(S.lines);
  $('#priceList').replaceChildren(...totals.map(t => {
    const b = document.createElement('button');
    b.className = 'price' + (t === best ? ' best' : ''); b.dataset.store = t.index;
    b.innerHTML = `<span class="mono">${t.store[0]}</span><span class="nm">${t.store}${t === best ? '<span class="tag">Sabse sasta</span>' : ''}</span><span class="amt">~${rupees(t.total)}</span>`;
    return b;
  }));
  $('#openBest span').textContent = `Haan, ${best.store} kholo`;
}
function renderStore() {
  $('#shopName').textContent = storeName();
  $('#cartCount').textContent = S.cart.length;
  const inCart = new Set(S.cart.map(l => l.item.id));
  $('#products').replaceChildren(...N.ITEMS.map(it => {
    const d = document.createElement('div');
    d.className = 'product'; d.dataset.item = it.id;
    d.innerHTML = `${tile(it)}<span class="info"><span class="n">${it.name}</span><span class="u">${it.note || '1 ' + it.unit}</span><span class="pr">${rupees(it.prices[S.store])}</span></span>${inCart.has(it.id) ? '<span class="in">Thaile mein</span>' : ''}<button class="plus" id="plus-${it.id}" aria-label="${it.name} daalein">${icon('plus')}</button>`;
    return d;
  }));
}
function resetSearch() {
  $('#searchText').textContent = 'Yahan khojiye';
  $('#search').classList.remove('filled');
  document.querySelectorAll('.product').forEach(p => p.classList.remove('hidden'));
}
async function fillSearch(item, animate) {
  const el = $('#searchText');
  $('#search').classList.add('filled');
  if (animate) {
    el.textContent = '';
    for (const ch of item.name) { el.textContent += ch; await new Promise(r => setTimeout(r, 90)); }
  } else el.textContent = item.name;
  document.querySelectorAll('.product').forEach(p => p.classList.toggle('hidden', p.dataset.item !== item.id));
}
function renderCart() {
  renderBasket('#cartList', S.cart, true);
  $('#cartShop').textContent = storeName();
  $('#cartTotal').textContent = rupees(cartTotal());
}
function renderDone() {
  renderBasket('#doneList', S.cart, true);
  $('#doneTitle').textContent = `${storeName()} · ${S.paidWith === 'online' ? 'Online (UPI)' : 'Cash on Delivery'} · ${rupees(cartTotal())}`;
  const note = $('#doneLearn');
  note.hidden = S.learn.total === 0;
  note.textContent = `Is baar aapne ${S.learn.total} mein se ${S.learn.hits} button khud yaad se dabaye.`;
  resetOrder();
}
function renderContacts() {
  const people = [...N.PEOPLE];
  $('#contacts').replaceChildren(...people.map(p => {
    const b = document.createElement('button');
    b.className = 'contact'; b.id = `contact-${p.id}`; b.dataset.person = p.id;
    b.innerHTML = `<span class="av">${{ raju: '👦', meena: '👩', suresh: '👨' }[p.id]}</span><span>${p.name}<small>${p.relation}</small></span>`;
    return b;
  }));
}

/* ============ taps ============ */
// Hand tremor: repeated taps on the same thing within one second count once.
let lastTap = { el: null, t: 0 };
document.addEventListener('click', (e) => {
  const el = e.target.closest('button') || e.target;
  const now = Date.now();
  if (el === lastTap.el && now - lastTap.t < 1000) { e.stopImmediatePropagation(); e.preventDefault(); return; }
  lastTap = { el, t: now };
}, true);

// Wrong taps while a button is being pointed at. Capture phase: judge against the step
// as it was *before* the tap moved the flow forward.
$('#stage').addEventListener('click', (e) => {
  const st = STEPS[S.step];
  if (!st?.target) return;
  const el = $(st.target());
  if (el && el.contains(e.target)) return;
  if (e.target.closest('[data-say]')) return;
  if (e.target.closest('.shop, .chatapp, .calling')) outsideTap();
}, true);

// Buttons that are simply a spoken answer ("Haan", "Nahi", "Bas itna").
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-say]');
  if (!b || S.step === 'start') return;
  if (STEPS[S.step]?.target && b.id !== 'familyBtn') return;
  interrupt();
  handle([b.dataset.say]);
});
function interrupt() { S.gen++; stopListening(); Voice.stop(); body.classList.remove('speaking'); S.paused = false; }

$('#search').addEventListener('click', () => tapTarget('search', doSearch));
$('#products').addEventListener('click', (e) => {
  const plus = e.target.closest('.plus');
  if (plus && S.step === 'add' && plus.id === `plus-${curItem().id}`) tapTarget('add', doAdd);
});
$('#cartBtn').addEventListener('click', () => tapTarget('cartBtn', () => go('checkout')));
$('#checkoutBtn').addEventListener('click', () => tapTarget('checkout', () => go('payment')));
$('#payCash').addEventListener('click', () => S.step === 'payment' && pay('cash'));
$('#payOnline').addEventListener('click', () => S.step === 'payment' && pay('online'));
$('#qtyGrid').addEventListener('click', (e) => { const b = e.target.closest('[data-qty]'); if (b && S.step === 'askQty') { interrupt(); setQty(parseFloat(b.dataset.qty)); } });
$('#picGrid').addEventListener('click', (e) => {
  const b = e.target.closest('[data-item]');
  if (!b || S.step !== 'pictures') return;
  interrupt(); S.fails = 0;
  addLines([{ item: N.ITEM_BY_ID[b.dataset.item], qty: null }]);
});
$('#priceList').addEventListener('click', (e) => { const b = e.target.closest('[data-store]'); if (b && S.step === 'prices') { interrupt(); openStore(+b.dataset.store); } });
$('#contacts').addEventListener('click', (e) => {
  const b = e.target.closest('[data-person]');
  if (!b) return;
  if (S.step === 'vcWho') { interrupt(); S.person = N.PEOPLE.find(p => p.id === b.dataset.person); return openChat(); }
  if (S.step === 'vcContact' && b.dataset.person === S.person.id) tapTarget('vcContact', openChat);
});
$('#vcCam').addEventListener('click', () => tapTarget('vcCam', () => go('vcCall')));
$('#vcEnd').addEventListener('click', () => tapTarget('vcCall', endCall));

$('#mic').addEventListener('click', () => {
  if (S.step === 'start') return;
  interrupt(); S.silences = 0;
  if (body.classList.contains('listening')) return setStatus('Boliye dabaiye');
  hear(++S.gen);
});
$('#showMe').addEventListener('click', () => { interrupt(); showMe(); });

// keyboard is only for testing on a computer without a mic
function openKeyboard() { $('#kb').hidden = false; }
$('#kbToggle').addEventListener('click', () => { $('#kb').hidden = !$('#kb').hidden; if (!$('#kb').hidden) $('#kbInput').focus(); });
$('#kb').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('#kbInput').value.trim();
  if (!v || S.step === 'start') return;
  $('#kbInput').value = '';
  interrupt();
  bubble(v, 'user');
  handle([v]);
});

$('#startBtn').addEventListener('click', () => { Voice.unlock(); go('home'); });

// Warm up the lines almost every visit needs, so the voice starts without a pause.
Voice.prefetch([
  GREETING, 'Ji zaroor. Kaunsi cheez aur kitni chahiye?', 'Aur kuch chahiye, ya bas itna?',
  'Main sun raha hoon, aaram se boliye.', 'Aur kya madad karoon? Boliye.',
  'Bhugtaan aap khud chuniye, Cash on Delivery ya Online. Main PIN ya OTP kabhi nahi poochunga.',
]);

// environment checks
(() => {
  const notes = [];
  if (!SR) notes.push('Is browser mein awaaz pehchaan nahi hoti. Android ya computer par Google Chrome mein kholiye.');
  if (!window.isSecureContext) notes.push('Mic ke liye https ya localhost chahiye.');
  if (notes.length) { $('#supportNote').hidden = false; $('#supportNote').textContent = notes.join(' '); openKeyboard(); }
})();

// for automated tests
window.__basbolo = { S, handle, go, missingWords: () => [...Voice.missing] };
