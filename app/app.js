// Bas Bolo — a voice-first helper. Three rules:
// 1) what we can do, we do (understand, find, compare, fill the search)
// 2) where we can't, we walk with you (voice + a haldi ring on the exact button, in any app)
// 3) where we shouldn't, we say so (never pays, never asks for a PIN or OTP)
import * as B from './brain.js';
import * as Voice from './voice.js';
import * as N from './nlu.js';

const $ = (s, r = document) => r.querySelector(s);
const body = document.body;
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

const GREETING = 'Namaste ji! Aaj main aapki kya seva kar sakta hoon?';

const S = {
  stage: 'idle', gen: 0, lastSay: '', lastRate: 0.85, paused: false, fails: 0, silences: 0,
  cat: null, budget: null, options: [], chosen: null, advised: false, best: null, item: null, qty: null, task: 'shop', person: null, callTimer: null, queue: [], prefix: '',
  mode: 'assistant', bz: 'home', step: null, hl: false, showMeOn: false, permOpen: false, firstHl: true,
  helped: 0, selfTaps: 0, praiseIdx: 0, idleTimer: null, lastWrong: 0,
};

/* =================== listening =================== */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const IS_BRAVE = !!navigator.brave; // Brave ships the API but blocks Google's speech service
let rec = null;
function stopListening() {
  if (rec) { try { rec.abort(); } catch { /* already stopped */ } rec = null; }
  body.classList.remove('listening');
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
      if (!finalAlts && interim) showHeard(interim, true);
    };
    r.onerror = (e) => { error = e.error; };
    r.onend = () => {
      if (rec === r) rec = null;
      body.classList.remove('listening');
      if (error === 'aborted') resolve({ error });
      else if (finalAlts) resolve({ alts: finalAlts });
      else if (interim) resolve({ alts: [interim] });
      else resolve({ error: error || 'no-speech' });
    };
    try { r.start(); body.classList.add('listening'); setStatus('Sun raha hoon… boliye'); }
    catch { resolve({ error: 'start' }); }
  });
}

/* =================== speaking =================== */
async function speak(text, rate, spoken) {
  stopListening();
  body.classList.add('speaking');
  await Voice.speak(text, rate, spoken);
  body.classList.remove('speaking');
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
function showHeard(text, interim = false) {
  if (S.mode === 'app') { const h = $('#floatHeard'); h.hidden = !text; h.textContent = text || ''; return; }
  const h = $('#heard'); h.hidden = !text; h.textContent = text || ''; h.classList.toggle('interim', interim);
}
const setStatus = (t) => { $('#status').textContent = t; };
const idleStatus = () => (S.stage === 'idle' ? 'Mic dabaiye aur boliye' : 'Bolne ke liye mic dabaiye');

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
  S.lastSay = text; S.lastRate = rate;
  caption(show || text); setStatus('');
  clearTimeout(S.idleTimer);
  await speak(text, rate, speech);
  if (g !== S.gen) return false;
  if (listen && !S.paused) hear(g); else setStatus(idleStatus());
  return true;
}
async function hear(g = ++S.gen) {
  const res = await listenOnce();
  if (g !== S.gen) return;
  setStatus(idleStatus());
  if (res.error) return onVoiceError(res.error);
  S.silences = 0; S.netRetried = false;
  showHeard(res.alts[0]);
  handle(res.alts);
}
function onVoiceError(err) {
  if (err === 'aborted') return;
  if (err === 'no-speech') {
    if (S.stage === 'guide') return armIdle(); // inside the other app: give time, nudge later
    S.silences++;
    if (S.silences <= 1) return say('Main sun raha hoon, aaram se boliye.');
    S.silences = 0;
    return say('Jab tayyar hon, mic dabaiye aur boliye.', { listen: false });
  }
  if (err === 'network') {
    // Chrome's speech service did not answer. Try once more quietly before saying anything.
    if (!S.netRetried) { S.netRetried = true; return hear(); }
    S.netRetried = false;
    $('#kb').hidden = false;
    if (S.stage === 'ask' || S.stage === 'idle') showCats();
    return say(`Awaaz pehchaanne wali service se jud nahi paaya.${IS_BRAVE ? ' Brave mein ye nahi chalti, kripya Google Chrome mein kholiye.' : ''} Tab tak screen par dabaakar ya neeche likh kar aage badhiye.`, { listen: false });
  }
  if (err === 'not-allowed' || err === 'service-not-allowed') {
    $('#kb').hidden = false;
    return say('Mic ki ijazat nahi mili. Upar address bar mein mic ko allow kijiye.', { listen: false });
  }
  if (err === 'audio-capture') return say('Phone ka mic nahi mil raha. Kya koi aur app mic use kar raha hai?', { listen: false });
  if (err === 'unsupported') { $('#kb').hidden = false; return say('Is browser mein sunna nahi chalta. Kripya Chrome mein kholiye.', { listen: false }); }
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
    const r = await fetch('api/brain', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, ...payload }), signal: ctl.signal });
    return r.ok ? await r.json() : null;
  } catch { return null; } finally { clearTimeout(t); }
}
const brief = (o) => ({ id: o.id, brand: o.brand, title: o.title, spec: meta(o), price: o.price, rating: o.rating || 0, plus: o.strength || o.paper || '', minus: o.weakness || '' });
async function think(alts) {
  const g = ++S.gen; stopListening();
  body.classList.add('thinking'); setStatus('Soch raha hoon…');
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
    case 'outOfScope': case 'unknown':
      if (!r.say) return false;
      say(r.say, { speech: r.say_hi || null });
      return true;
    default: return false; // yes / no / how / quit: the rules handle these
  }
}

const STAGE_FOR_BRAIN = { idle: 'ask', ask: 'ask', who: 'who', qty: 'qty', budget: 'budget', options: 'options', confirm: 'confirm', guide: 'guide', done: 'ask' };
async function handle(alts) {
  if (S.stage === 'searching' || S.stage === 'opening') return;
  if (S.stage === 'idle') { body.classList.remove('idle'); S.stage = 'ask'; renderSuggest(); }
  const u = B.interpret(alts, STAGE_FOR_BRAIN[S.stage] || 'ask', { options: S.options, category: S.cat?.id });
  if (u.type === 'blocked') return again('Maaf kijiye, is baat mein main madad nahi kar sakta.');
  if (u.type === 'secret') return again('Main PIN ya OTP kabhi nahi poochta. Ye kisi ko mat bataiye, mujhe bhi nahi.');
  if (u.type === 'pause') return pause();
  if (S.permOpen) {
    if (u.type === 'yes') return allowPerm();
    if (u.type === 'no') return denyPerm();
  }
  if (u.wants?.length && changeMind(u) !== false) return;
  if (S.stage === 'guide') return guideHear(u);
  if (u.type === 'call') { S.queue = []; return callFlow(u.person); }
  if (u.type === 'repeat') return say(S.lastSay, { rate: 0.7 });
  if (u.type === 'frustration') return again('Koi baat nahi, aaram se. Main yahin hoon.', 0.75);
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

// the question we are waiting on, so any detour can come back to it
function question() {
  switch (S.stage) {
    case 'who': return 'Kisse baat karni hai? Raju, Meena ya Suresh?';
    case 'qty': return `${cap(S.item.name)} kitna chahiye? ${HOW_MUCH[S.item.kind] || ''}`;
    case 'budget': return `${cap(S.cat.name)} kitne rupaye tak ki dekhoon?`;
    case 'options': return S.cat?.shops ? `Kya main ${bestOpt().brand} kholoon?` : 'Kaunsi chahiye? Kuch poochhna ho to poochhiye.';
    case 'confirm': return 'Kya main ise order karne mein aapki madad karoon?';
    case 'guide': return STEPS[S.step] ? STEPS[S.step].say() : '';
    default: return 'Bataiye, kya chahiye?';
  }
}
const again = (prefix, rate = 0.85) => say(`${prefix} ${question()}`, { rate });
function miss() {
  S.fails++;
  if (S.fails >= 2 && S.stage === 'ask') { showCats(); return say('Koi baat nahi. Jo chahiye, uski tasveer par dabaiye.'); }
  if (S.fails >= 2 && S.stage === 'budget') return search({ any: true });
  if (S.fails >= 2 && S.stage === 'qty') return compareShops(1);
  return again('Maaf kijiye, theek se samajh nahi paaya.');
}
function pause() {
  clearTimeout(S.idleTimer);
  S.paused = true;
  say('Theek hai, ruk gaya hoon. Jab tayyar hon, mic dabaiye.', { listen: false });
}

/* =================== several wants, and changing your mind =================== */
const wantName = (w) => (w.kind === 'sabzi' ? w.item.name : w.kind === 'call' ? `${w.person?.name || ''} ko video call`.trim() : w.cat.name);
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
  S.prefix = `Theek hai, pehle ${wantName(wants[0])} dekh lete hain, phir ${S.queue.map(wantName).join(' aur ')}.`;
  return startWant(wants[0]);
}
// Leave whatever is on screen (even the other app) and go to the next thing, or back home.
function leaveTo(prefix, next) {
  interrupt(); clearInterval(S.callTimer);
  S.step = null; S.hl = false; hideSpot();
  $('#float').hidden = true; $('#perm').hidden = true; S.permOpen = false;
  S.mode = 'assistant'; body.dataset.mode = 'assistant'; showHeard('');
  S.stage = 'ask';
  if (next) { S.prefix = prefix; return startWant(next); }
  renderSuggest();
  return say(`${prefix} Aur kuch chahiye?`.trim());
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
      return leaveTo(`Theek hai, ${wantName(cur)} rehne dete hain. Ab ${wantName(fresh[0])} dekhte hain.`, fresh[0]);
    }
    S.queue.push(...fresh.filter(w => !S.queue.some(q => sameWant(q, w))));
    return again(`Theek hai, ${wantName(cur)} ke baad ${fresh.map(wantName).join(' aur ')} bhi le lenge.`);
  }
  if (saidCur && u.quit) return leaveTo(`Theek hai, ${wantName(cur)} rehne dete hain.`, S.queue.shift() || null);
  return false;
}
// After one thing is done, the next one on the list starts by itself.
async function continueQueue(lead) {
  const next = S.queue.shift();
  await say(`${lead} Ab ${wantName(next)} ki baari.`, { listen: false });
  if (S.stage !== 'done') return;
  leaveTo('', next);
}

/* =================== 1. what do you need =================== */
function askHear(u) {
  if (u.type === 'want') return want(u.category, u.budget, u.item, u.qty);
  if (u.type === 'unknownProduct') return say('Maaf kijiye, abhi main sirf copy, pen aur chai patti dhoondh sakta hoon. Inmein se kuch chahiye?');
  if (u.type === 'yes') return say('Ji, boliye. Kya chahiye?');
  if (u.type === 'no' || u.type === 'quit') return say('Theek hai. Jab zaroorat ho, mic dabaiye.', { listen: false });
  return miss();
}
const HOW_MUCH = { weight: "Jaise 'ek kilo' ya 'aadha kilo'.", volume: "Jaise 'ek litre'.", count: "Jaise 'ek' ya 'do'.", grams: "Jaise 'ek dibba'." };
function want(cat, budget, item = null, qty = null) {
  S.task = 'shop';
  S.cat = cat; S.fails = 0; S.advised = false; S.chosen = null; S.options = []; S.best = null;
  if (cat.shops) {
    S.item = item;
    if (!item) { S.stage = 'ask'; renderItems(); return say('Ji zaroor. Kaunsi sabzi chahiye? Jaise tamatar, aalu ya pyaaz.'); }
    if (!qty) { S.stage = 'qty'; renderQtyChips(); return say(S.prefix ? `${cap(item.name)} kitna chahiye? ${HOW_MUCH[item.kind]}` : `Theek hai, ${item.name}. Kitna chahiye? ${HOW_MUCH[item.kind]}`); }
    return compareShops(qty);
  }
  if (budget) return search(budget);
  S.stage = 'budget';
  renderWant();
  return say(S.prefix ? `${cap(cat.name)} kitne rupaye tak ki dekhoon?` : `Theek hai, ${cat.name}. Kitne rupaye tak ki dekhoon?`);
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
async function compareShops(qty) {
  S.qty = qty; S.stage = 'searching'; S.fails = 0;
  const item = S.item, line = { item, qty };
  renderSearching();
  body.classList.add('thinking');
  const t0 = Date.now();
  await say('Ji zaroor, bas ek minute. Teen dukaanon mein daam dekh raha hoon.', { listen: false });
  await wait(Math.max(400, 2600 - (Date.now() - t0)));
  body.classList.remove('thinking');
  if (S.stage !== 'searching') return;
  S.options = B.SHOPS.map((sh, i) => ({
    id: `shop-${sh.id}`, shop: true, shopIndex: i, brand: sh.name, alias: sh.alias, eta: sh.eta, rating: sh.rating,
    title: `${cap(item.name)} · ${N.qtyText(item, qty)}`, spec: `${N.qtyText(item, qty)} · ${sh.eta} mein`, emoji: item.emoji,
    price: N.priceLine(line, i), paper: `${sh.eta} mein ghar tak`, nameSay: `${sh.name} se ${N.lineText(line)}`, cover: COVERS[i],
  }));
  S.best = S.options.reduce((a, b) => (b.price < a.price ? b : a));
  S.stage = 'options';
  renderShopTable();
  const b = S.best, others = S.options.filter(o => o !== b);
  say(`${b.brand} par sabse sasta hai: ${N.lineText(line)}, ${b.price} rupaye, ${b.eta} mein. ${others.map(o => `${o.brand} par ${o.price}`).join(' aur ')}. Kya main ${b.brand} kholoon?`,
    { show: `${b.brand} par sabse sasta: ₹${b.price}, ${b.eta} mein. Kholoon?` });
}
const COVERS = ['#1F4E8C', '#B23A2E', '#2E7D5B', '#7A4FB5'];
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
async function search(budget) {
  S.budget = budget; S.stage = 'searching'; S.fails = 0;
  renderSearching();
  body.classList.add('thinking');
  const t0 = Date.now();
  const web = ai('search', { product: S.cat.name, query: S.cat.search, budget_min: budget?.min || 0, budget_max: budget?.max || 0 }, 45000);
  await say('Ji zaroor, bas ek minute dijiye. Main dekh kar batata hoon ki kaun kaun si available hain.', { listen: false, show: 'Ji zaroor, bas ek minute… dekh kar batata hoon.' });
  const filler = setTimeout(() => {
    if (S.stage === 'searching') say('Bas thoda sa aur. Alag alag dukaanon ke daam mila raha hoon.', { listen: false, show: 'Bas thoda sa aur… daam mila raha hoon.' });
  }, 7000);
  const res = await web;
  clearTimeout(filler);
  await wait(Math.max(400, 3000 - (Date.now() - t0)));
  body.classList.remove('thinking');
  if (S.stage !== 'searching') return;
  if (res?.options?.length) return showOptions(fromWeb(res));
  if (S.cat.options?.length) { S.best = null; return showOptions(B.withinBudget(S.cat, S.budget)); }
  S.stage = 'ask'; panel('');
  return say(`Maaf kijiye, abhi ${S.cat.name} ke daam nahi mil paaye. Thodi der baad phir koshish kijiye, ya kuch aur boliye.`);
}
const kaKi = () => (S.cat.id === 'pen' ? 'ka' : 'ki'); // "pack" is masculine
const oname = (o) => o.nameSay || B.optionName(S.cat, o);
const priceSay = (o) => `${o.price} rupaye ${o.ai || o.shop ? 'mein' : kaKi()}`;
const bestOpt = () => S.best || B.bestOf(S.options);
const inBudget = (o) => !S.budget || S.budget.any || S.budget.cheap || (o.price >= (S.budget.min ?? 0) - 5 && o.price <= (S.budget.max ?? Infinity) + 5);
function showOptions(opts) {
  S.options = opts;
  S.stage = 'options'; S.fails = 0;
  renderOptions();
  const parts = S.options.map(o => `${oname(o)}, ${priceSay(o)}`);
  const list = parts.length > 1 ? `${parts.slice(0, -1).join('. ')}. Aur ${parts[parts.length - 1]}.` : `${parts[0]}.`;
  const lead = S.options.every(inBudget) ? 'Mil gayi!' : 'Aapke budget mein theek wali nahi mili. Sabse paas ye hain:';
  const found = S.options.length > 1 ? `${S.options.length} vikalp mile.` : 'Ek achha vikalp mila.';
  say(`${lead} Humare paas ${list} Kaunsi chahiye? Kuch poochhna ho to poochhiye.`, { show: `${S.options.every(inBudget) ? found : lead} Kaunsi chahiye?` });
}

/* =================== 3. advice and choosing =================== */
function optionsHear(u) {
  switch (u.type) {
    case 'askQuality': return advise(u.option);
    case 'pictures': return advise(u.option);
    case 'choose': return choose(u.option, u.how);
    case 'how': return say("Zaroor. Pehle bataiye, kaunsi wali? Uska daam boliye, jaise '50 wali', ya us par dabaiye.");
    case 'want': return want(u.category, u.budget, u.item, u.qty);
    case 'budget': return search(u.budget);
    case 'yes': return S.cat.shops ? choose(bestOpt(), true) : say("Kaunsi wali? Uska daam boliye, jaise '50 wali', ya us par dabaiye.");
    case 'back': return want(S.cat);
    case 'no': case 'quit': return endChat();
    default: return miss();
  }
}
function reason(best, other) {
  if (S.cat.shops) return `Teeno dukaanon par ek jaise ${S.item.name} milte hain, farak sirf daam aur time ka hai. ${best.brand} sabse sasti hai, ${best.price} rupaye, aur ${best.eta} mein pahunchati hai. Meri salah hai ${best.brand} se mangwaiye.`;
  if (S.cat.id === 'notebook' && best.gsm) {
    const plus = other.pages > best.pages ? 'mein page zyada hain' : other.price < best.price ? 'thodi sasti hai' : 'bhi theek hai';
    return `Dono alag alag company ki hain. ${best.brand} ki ${best.pages} page wali ka kaagaz mota hai, syahi peeche nahi aati, aur log ise 5 mein se ${best.rating} star dete hain. ${other.brand} wali ${plus}, par kaagaz patla hai. Achhi quality chahiye to ${best.pages} page wali lijiye.`;
  }
  return `Log ${best.brand} wali ko 5 mein se ${best.rating} star dete hain, aur ${other.brand} wali ko ${other.rating}. ${best.paper}. Meri salah hai ${best.brand} wali lijiye.`;
}
function advise(ref) {
  const best = bestOpt();
  const other = S.options.find(o => o !== best) || best;
  S.advised = true;
  if (S.cat.shops) renderShopTable(); else renderCompare();
  const lead = S.cat.shops ? 'Ji.' : !ref ? 'Meri salah suniye.' : ref === best ? 'Ji, bilkul sahi kaha.' : `Sach kahun to quality mein ${best.brand} wali behtar hai.`;
  const short = S.cat.shops ? `Meri salah: ${best.brand}, ₹${best.price}, ${best.eta} mein.` : `${ref ? lead : ''} Meri salah: ${oname(best)}. ${best.paper}.`.trim();
  const tail = S.cat.shops ? `Kya main ${best.brand} kholoon?` : 'Main aapko dono ki tasveer dikha raha hoon.';
  say(`${lead} ${reason(best, other)} ${tail}`, { show: short });
}
function choose(o, how) {
  S.chosen = o;
  const name = `${oname(o)}, ${priceSay(o)}`;
  if (how) return startGuide(`Ji zaroor. ${cap(name)}. Main aapko step by step le chalta hoon.`);
  S.stage = 'confirm';
  if (S.cat.shops) renderShopTable(); else renderOptions();
  return say(`${cap(name)}. Kya main ise order karne mein aapki madad karoon?`);
}
function confirmHear(u) {
  if (u.type === 'yes') return startGuide('Ji zaroor. Main aapko step by step le chalta hoon.');
  if (u.type === 'no') { S.stage = 'options'; S.chosen = null; renderOptions(); return say('Theek hai. Koi aur dekhiye, ya kuch poochhiye.'); }
  if (u.type === 'want') return want(u.category, u.budget, u.item, u.qty);
  return again('Ji?');
}
function endChat() {
  S.stage = 'ask'; renderSuggest();
  return say('Theek hai. Kuch aur chahiye to mic dabaiye.', { listen: false });
}

/* =================== video call: the same guide, a different app =================== */
// Proof that Bas Bolo is not a shopping app: it walks with you in any app.
function callFlow(person) {
  S.task = 'call'; S.fails = 0;
  if (!person) { S.stage = 'who'; renderPeople(); return say('Zaroor. Kisse baat karni hai? Raju, Meena ya Suresh?'); }
  S.person = person;
  return startGuide(`Zaroor, ${person.name} se video call karte hain. Main aapko step by step le chalta hoon.`);
}

/* =================== 4. walk with them inside another app =================== */
const STEPS = {
  cContact: { app: 'chat', view: 'list', target: () => `#ct-${S.person.id}`, say: () => `Ye Baat-Cheet app hai. Isme ${S.person.name} ka naam dhoondhiye, aur us par dabaiye.` },
  cCam: { app: 'chat', view: 'chat', target: () => '#chCam', say: () => 'Ab upar right mein camera wala button dabaiye. Phone wala nahi, camera wala.' },
  cCall: { app: 'chat', view: 'call', target: () => '#chEnd', say: () => `${S.person.name} ko video call ja rahi hai. Baat khatam ho jaaye, to neeche laal button dabaiye.` },
  search: { view: 'home', target: () => '#bzSearch', say: () => 'Aapko upar search ka dabba dikh raha hai? Us par dabaiye.' },
  result: { view: 'search', target: () => `#res-${S.chosen.id}`, say: () => `Maine ${query()} likh diya hai. Ab ${S.chosen.shop ? `${N.lineText({ item: S.item, qty: S.qty })} wale dabbe` : `${S.chosen.brand} wali ${S.cat.name}`} par dabaiye.` },
  add: { view: 'product', target: () => '#bzAdd', say: () => `${S.chosen.shop ? '' : `Ye rahi aapki ${S.cat.name}. `}Neeche 'Cart mein daalein' ka button hai, us par dabaiye.` },
  gocart: { view: 'product', target: () => '#bzGoCart', say: () => "Cart mein daal diya! Ab neeche 'Cart dekhein' dabaiye." },
  checkout: { view: 'cart', target: () => '#bzCheckout', say: () => `Yahan kul daam dikh raha hai, ${S.chosen.price} rupaye. Ab 'Aage badhein' dabaiye.` },
};
const query = () => (S.chosen?.shop ? S.item.name : S.cat.search);
const appName = () => (S.task === 'call' ? 'Baat-Cheet' : S.chosen?.shop ? S.chosen.brand : 'Bazaar');
const PREV = { cCam: 'cContact', result: 'search', add: 'result', gocart: 'result', checkout: 'gocart' };
const target = () => (STEPS[S.step] ? $(STEPS[S.step].target()) : null);
const PRAISE = ['Badhiya!', 'Shabaash!', 'Bilkul sahi!'];
const nextPraise = () => PRAISE[S.praiseIdx++ % PRAISE.length];

async function startGuide(lead) {
  S.stage = 'opening'; S.step = null;
  if (S.task === 'call') renderHandoff(); else renderOptions();
  await say(`${lead} Main ${appName()} app kholta hoon.`, { listen: false });
  renderHandoff();
  await wait(700);
  openApp();
  await wait(800);
  S.stage = 'guide';
  Voice.prefetch(GUIDE_LINES);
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
  say(S.task === 'call' ? 'Aapne khud video call kar li, shabaash! Aur kuch madad karoon?' : 'Aap khud order ke aakhri kadam tak pahunch gaye, shabaash! Aur kuch madad karoon?');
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
  const praise = S.hl ? 'Shabaash!' : nextPraise();
  if (!S.hl) S.selfTaps++;
  hideSpot(); S.hl = false;
  switch (id) {
    case 'cContact': renderChat(); return step('cCam', praise);
    case 'cCam': startCallScreen(); return step('cCall', praise);
    case 'cCall': return finishCall();
    case 'search': {
      S.step = 'typing'; setBz('search'); renderResults(false);
      await Promise.all([say('Main aapke liye likh deta hoon.', { listen: false }), typeQuery(query())]);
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
  $('#showMe').hidden = true;
  setBz('checkout'); placeFloat(null);
  if (S.queue.length) return continueQueue('Bahut badhiya! Payment aap baad mein khud chuniyega.');
  await say("Bahut badhiya! Aap order ke aakhri kadam tak khud pahunch gaye. Ab sirf paise dene ka kadam bacha hai. Woh aap khud chuniye, Cash on Delivery ya UPI. Main PIN ya OTP kabhi nahi poochunga. Wapas jaane ke liye mujhe dabaiye.",
    { listen: false, show: 'Bahut badhiya! Ab sirf payment bacha hai, woh aap khud chuniye. Main PIN ya OTP kabhi nahi poochunga.' });
}
async function finishCall() {
  clearInterval(S.callTimer);
  S.step = null; S.stage = 'done'; hideSpot();
  $('#showMe').hidden = true;
  setChat('list'); placeFloat(null);
  if (S.queue.length) return continueQueue('Call khatam, shabaash!');
  await say("Call khatam. Aapne khud video call kar li, shabaash! Agli baar bas boliye, 'Raju ko video call'. Wapas jaane ke liye mujhe dabaiye.",
    { listen: false, show: 'Call khatam. Aapne khud video call kar li, shabaash!' });
}
function guideHear(u) {
  switch (u.type) {
    case 'repeat': case 'stuck': case 'frustration': return stuck();
    case 'show': return showMeAction();
    case 'confirmQ': return S.hl ? say('Haan haan, wahi! Us par dabaiye.') : showMeAction();
    case 'did': return S.hl ? say('Abhi dabaa nahi lagta. Peele gole ke andar ek baar halke se dabaiye.') : stuck();
    case 'doIt': return S.showMeOn ? highlight('Ye button aap khud dabaiye, taaki agli baar yaad rahe. Main dikha deta hoon.') : stuck();
    case 'back': return goBackStep();
    case 'yes': return S.hl ? say('Ji, peele gole wale button par dabaiye.') : again('Ji.');
    case 'no': return again('Koi baat nahi.');
    default: return again('Maaf kijiye, theek se sun nahi paaya.');
  }
}
function goBackStep() {
  const prev = PREV[S.step];
  if (!prev) return again('Ye pehla hi kadam hai.');
  return step(prev, 'Theek hai, ek kadam peeche.');
}
function armIdle() {
  clearTimeout(S.idleTimer);
  const st = S.step;
  S.idleTimer = setTimeout(() => {
    if (S.stage === 'guide' && S.step === st && !S.hl && !S.permOpen) stuck();
  }, 9000);
}
// The person is stuck: switch on "Mujhe dikhao", or point at it.
function stuck() {
  S.helped++;
  if (!S.showMeOn) return activateShowMe();
  if (!S.hl) { $('#showMe').classList.add('nudge'); return say("Koi baat nahi. 'Mujhe dikhao' wala peela button dabaiye, main dikhata hoon."); }
  return say('Koi baat nahi. Peele gole ke andar wale button par dabaiye.', { rate: 0.7 });
}
async function activateShowMe() {
  S.permOpen = true;
  await say("Theek hai, main 'Mujhe dikhao' button chalu karta hoon.", { listen: false });
  if (!S.permOpen) return;
  $('#permSwitch').classList.remove('on');
  $('#perm').hidden = false;
  say("Iske liye mujhe doosre apps ke upar dikhne ki ijazat chahiye. 'Ijazat dein' dabaiye.");
}
async function allowPerm() {
  interrupt();
  $('#permSwitch').classList.add('on');
  await wait(450);
  $('#perm').hidden = true; S.permOpen = false; S.showMeOn = true;
  const b = $('#showMe'); b.hidden = false; b.classList.add('nudge');
  say("Ho gaya! Ab aap jis bhi page par hon, wahan 'Mujhe dikhao' ka peela button dikhega. Abhi us par dabaiye.");
}
function denyPerm() {
  interrupt();
  $('#perm').hidden = true; S.permOpen = false;
  again('Koi baat nahi. Main bolkar batata rahunga.');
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
  if (!line) line = S.firstHl ? 'Accha, aapko ek peele rang ka gola dikh raha hai? Uske andar wale button par dabaiye.' : 'Peele gole ke andar wale button par dabaiye.';
  S.firstHl = false;
  return say(line);
}
function wrongTap() {
  if (Date.now() - S.lastWrong < 2000 || S.permOpen) return;
  S.lastWrong = Date.now();
  interrupt();
  if (S.hl) return say('Ye nahi. Peele gole ke andar wale button par dabaiye.');
  stuck();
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
function panel(html) { $('#panel').innerHTML = html; $('#panel').scrollTop = 0; }
// Three ready flows on the home screen. They work without Claude, so the prototype always runs.
const FLOWS = [
  { icon: '🍅', title: 'Sabzi mangwaiye', say: 'Ek kilo tamatar chahiye', tint: '#FDE9E5' },
  { icon: '📹', title: 'Pote ko video call', say: 'Raju ko video call karni hai', tint: '#E8EEFB' },
  { icon: '📒', title: 'Copy khareediye', say: 'Notebook mangwaani thi', tint: '#FFF3D4' },
];
const flowCards = () => `<div class="flows">${FLOWS.map((f, i) => `
  <button class="flow" data-flow="${i}"><span class="f-ic" style="background:${f.tint}">${f.icon}</span>
    <span class="f-tx"><b>${f.title}</b><small>“${f.say}”</small></span><svg class="ic"><use href="#i-arrow"/></svg></button>`).join('')}</div>`;
function renderWelcome() {
  panel(`<div class="welcome"><h1>Namaste 🙏</h1><p>Mic dabaiye aur boliye. Ya inmein se ek chuniye:</p>${flowCards()}</div>`);
}
function renderSuggest() {
  panel(`<p class="opt-label">Jaise boliye, ya dabaiye</p>${flowCards()}`);
}
// a tap on a card is the same as saying its sentence
function startFlow(i) {
  const f = FLOWS[i];
  Voice.unlock(); interrupt();
  if (S.stage === 'idle') body.classList.remove('idle');
  if (['searching', 'opening', 'guide'].includes(S.stage)) return;
  S.stage = 'ask';
  showHeard(f.say);
  handle([f.say]);
}
function renderPeople() {
  panel(`<div class="want"><span class="want-ic">📹</span><b>Video call</b><small>Kisse baat karni hai?</small><div class="chips">${B.PEOPLE.map(p => `<button data-person="${p.id}">${AVATAR[p.id]} ${p.name} <small>(${p.relation})</small></button>`).join('')}</div></div>`);
}
function renderWant() {
  const c = S.cat;
  const chips = c.id === 'tea' ? [['100 tak', { max: 100 }], ['100 se 150', { min: 100, max: 150 }], ['Koi bhi', { any: true }]]
    : c.id === 'ai' ? [['Kam daam wali', { cheap: true }], ['Achhi quality', { any: true }]]
      : [['50 tak', { max: 50 }], ['50 se 100', { min: 50, max: 100 }], ['Koi bhi', { any: true }]];
  panel(`<div class="want"><span class="want-ic">${esc(c.emoji)}</span><b>${esc(cap(c.name))}</b><small>Kitne rupaye tak?</small><div class="chips">${chips.map(([t, b]) => `<button data-budget='${JSON.stringify(b)}'>${t.replace(/\d+/g, '₹$&')}</button>`).join('')}</div></div>`);
}
function renderSearching() {
  panel(`<div class="searching"><p class="s-title"><i></i>${AI.ready ? 'Online dukaanon mein dekh raha hoon…' : 'Dukaanon mein dekh raha hoon…'}</p>
    <div class="skel"><b></b><div><em></em><em></em><em></em><em></em></div></div>
    <div class="skel"><b></b><div><em></em><em></em><em></em><em></em></div></div>
    <div class="stores"><span>Dukaanein</span><span>Daam</span><span>Rating</span><span>Salah</span></div></div>`);
  const step = AI.ready ? 3500 : 750;
  [...document.querySelectorAll('.stores span')].forEach((s, i) => setTimeout(() => s.classList.add('ok'), 700 + i * step));
}
function renderOptions() {
  if (S.cat?.shops) return renderShopTable();
  const best = S.advised ? bestOpt() : null;
  const label = `${S.options.length} vikalp${S.options.some(o => o.ai) ? ' · online daam' : ''}`;
  panel(`<p class="opt-label">${label}</p>` + S.options.map(o => `
    <button class="opt${o === best ? ' best' : ''}${o === S.chosen ? ' chosen' : ''}" data-opt="${o.id}">
      ${o === best ? '<span class="badge"><svg class="ic"><use href="#i-sparkle"/></svg>Bas Bolo ki salah</span>' : ''}
      <span class="art" style="background:${tint(o)}">${art(o)}</span>
      <span class="o-info"><span class="o-brand">${esc(o.brand)}</span><span class="o-title">${esc(o.title)}</span><span class="o-meta">${esc(meta(o))}</span>
      <span class="o-row"><span class="o-price">₹${o.price}</span>${stars(o)}</span></span>
    </button>`).join(''));
}
function renderCompare() {
  if (S.cat?.shops) return renderShopTable();
  const best = bestOpt();
  const two = [best, ...S.options.filter(o => o !== best)].slice(0, 2);
  panel(`<p class="opt-label">Aamne saamne</p><div class="compare">${two.map(o => `
    <button class="cmp${o === best ? ' best' : ''}" data-opt="${o.id}">
      ${o === best ? '<span class="badge"><svg class="ic"><use href="#i-sparkle"/></svg>Salah</span>' : ''}
      <span class="art" style="background:${tint(o)}">${art(o)}</span>
      <h5>${esc(o.brand)}<br><small>${esc(meta(o).split(' · ')[0])}</small></h5>
      ${o.gsm ? `<div class="paper${o.gsm < 60 ? ' thin' : ''}"></div>` : ''}
      <dl>${o.gsm ? `<dt>Kaagaz</dt><dd>${o.gsm < 60 ? 'Patla' : 'Mota'}</dd>` : ''}${o.rating ? `<dt>Rating</dt><dd>${o.rating} ★</dd>` : ''}<dt>Daam</dt><dd>₹${o.price}</dd></dl>
      ${o.ai ? `<p class="note">＋ ${esc(o.strength)}<br>− ${esc(o.weakness)}</p>` : `<p class="note">${esc(o.paper)}</p>`}
    </button>`).join('')}</div>`);
}
function renderItems() {
  panel(`<div class="want"><span class="want-ic">🥬</span><b>Sabzi</b><small>Kaunsi chahiye?</small><div class="chips">${B.SABZI_ITEMS.map(it => `<button data-item="${it.id}">${it.emoji} ${cap(it.name)}</button>`).join('')}</div></div>`);
}
function renderQtyChips() {
  const it = S.item;
  const opts = { weight: [0.5, 1, 1.5, 2], volume: [0.5, 1, 2], count: [1, 2, 3], grams: [1, 2] }[it.kind];
  panel(`<div class="want"><span class="want-ic">${it.emoji}</span><b>${cap(it.name)}</b><small>Kitna chahiye?</small><div class="chips">${opts.map(q => `<button data-qty="${q}">${N.qtyText(it, q)}</button>`).join('')}</div></div>`);
}
// the price table: same sabzi, three shops
function renderShopTable() {
  const best = bestOpt(), line = { item: S.item, qty: S.qty };
  panel(`<div class="shop-head"><span class="want-ic">${S.item.emoji}</span><span><small>Aapki list</small><b>${cap(N.lineText(line))}</b></span></div>
    <p class="opt-label">Teen dukaanon mein daam · namuna daam</p>
    ${S.options.map(o => `<button class="shoprow${o === best ? ' best' : ''}${o === S.chosen ? ' chosen' : ''}" data-opt="${o.id}">
      <span class="mono" style="background:${o.cover}1c;color:${o.cover}">${esc(o.brand[0])}</span>
      <span class="nm">${esc(o.brand)}<small>${o.eta} mein · ${o.rating} ★</small></span>
      ${o === best ? '<span class="tag">Sabse sasta</span>' : ''}<span class="amt">₹${o.price}</span>
    </button>`).join('')}
    <p class="hint">${S.options.filter(o => o !== best).map(o => `${esc(o.brand)} par ₹${o.price - best.price} zyada`).join(' · ')}</p>`);
}
function renderHandoff() {
  panel(`<div class="handoff"><div><div class="app-ic">${esc(appName()[0].toLowerCase())}.</div><p>${esc(appName())} app khol raha hoon…</p></div></div>`);
}
function renderDone() {
  if (S.task === 'call') {
    return panel(`<div class="done-card"><div class="tick"><svg class="ic"><use href="#i-check"/></svg></div>
      <h3>Video call ho gayi!</h3><p>${esc(S.person.name)} (${esc(S.person.relation)}) se baat</p>
      <div class="stats"><span>${S.selfTaps} kadam khud</span><span>Mujhe dikhao: ${S.helped}</span></div></div>`);
  }
  const o = S.chosen;
  panel(`<div class="done-card"><div class="tick"><svg class="ic"><use href="#i-check"/></svg></div>
    <h3>Order ke aakhri kadam tak!</h3><p>${o ? `${esc(o.title)} · ₹${o.price}` : ''}</p>
    <div class="stats"><span>${S.selfTaps} kadam khud</span><span>Mujhe dikhao: ${S.helped}</span><span>PIN: kabhi nahi</span></div></div>`);
}
function showCats() {
  panel(`<div class="cats">${B.CATALOG.map(c => `<button class="cat" data-cat="${c.id}"><i>${c.emoji}</i>${cap(c.name)}</button>`).join('')}</div><p class="hint">Jo chahiye, uski tasveer par dabaiye${AI.ready ? ', ya kuch aur boliye' : ''}</p>`);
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
  $('#bzCount').textContent = show ? `"${query()}" ke ${opts.length} nateeje` : '';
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
    <div class="price-row"><b>₹${o.price}</b><s>₹${mrp(o)}</s><em>${off}% chhoot</em></div>
    <div class="deliv"><svg class="ic"><use href="#i-truck"/></svg>Kal tak muft delivery</div>
    <ul><li>${esc(meta(o))}</li><li>${esc(o.paper || o.strength || '')}</li><li>7 din mein wapsi</li></ul>`;
  $('#bzAdd').hidden = false; $('#bzGoCart').hidden = true;
}
function addToCart() {
  $('#bzAdd').hidden = true; $('#bzGoCart').hidden = false;
  $('#bzCartBadge').hidden = false;
  const t = $('#toast'); t.textContent = '✓ Cart mein jud gaya'; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 1800);
}
function renderCart() {
  const o = S.chosen;
  $('#bzCartBody').innerHTML = `<div class="bz-block"><div class="bz-item"><span class="art" style="background:${tint(o)}">${art(o)}</span><span><span class="t">${esc(o.title)}</span><br><span class="bz-qty">− 1 +</span></span><b>₹${o.price}</b></div></div>
    <div class="bz-block"><h6>Bill</h6><div class="bz-bill"><span>Saaman</span><span>₹${mrp(o)}</span><span>Chhoot</span><span class="free">−₹${mrp(o) - o.price}</span><span>Delivery</span><span class="free">Muft</span><span class="tot">Kul</span><span class="tot">₹${o.price}</span></div></div>`;
  $('#bzCartTotal').textContent = `₹${o.price}`;
  setBz('cart');
}
function renderCheckout() {
  const o = S.chosen;
  $('#bzCheckoutBody').innerHTML = `<div class="bz-block"><h6>Pata</h6><div class="bz-addr"><svg class="ic"><use href="#i-pin"/></svg><div><b>Ghar</b><span>12, Shanti Nagar, Gali no. 3, 110001</span></div></div></div>
    <div class="bz-block"><h6>Delivery</h6><div class="bz-addr"><svg class="ic"><use href="#i-truck"/></svg><div><b>Kal tak</b><span>${esc(o.title)} · ₹${o.price}</span></div></div></div>
    <div class="bz-block bz-paylist"><h6>Payment</h6><div><i></i>Cash on Delivery</div><div><i></i>UPI</div></div>`;
}

/* =================== Baat-Cheet (made-up calling app) =================== */
const AVATAR = { raju: '👦', meena: '👩', suresh: '👨' };
const LAST_MSG = { raju: 'Dadi, kab baat karogi? 😊', meena: 'Maa, khana kha liya?', suresh: 'Kal aata hoon 🙏' };
function setChat(view) {
  body.dataset.chat = view;
  document.querySelectorAll('.ch-view').forEach(v => v.classList.toggle('on', v.id === `ch-${view}`));
}
function renderContacts() {
  const order = ['meena', 'raju', 'suresh'].map(id => B.PEOPLE.find(p => p.id === id));
  $('#chContacts').innerHTML = order.map((p, i) => `
    <button class="ch-contact" id="ct-${p.id}"><span class="ch-av">${AVATAR[p.id]}</span>
      <span class="ch-c"><b>${p.name} <small>(${p.relation})</small></b><span>${LAST_MSG[p.id]}</span></span><span class="ch-time">${['9:12', '8:40', 'Kal'][i]}</span></button>`).join('');
}
function renderChat() {
  const p = S.person;
  $('#chAv').textContent = AVATAR[p.id]; $('#chName').textContent = p.name;
  $('#chBody').innerHTML = `<div class="ch-day">Aaj</div><div class="ch-msg">${LAST_MSG[p.id]}</div><div class="ch-msg">Video call karna, mujhe aapko kuch dikhana hai 🎨</div>`;
  setChat('chat');
}
function startCallScreen() {
  const p = S.person;
  $('#chCallAv').textContent = AVATAR[p.id]; $('#chCallName').textContent = p.name;
  $('#chCallState').textContent = 'Video call ja rahi hai…';
  $('#ch-call').classList.remove('live');
  clearInterval(S.callTimer);
  setTimeout(() => {
    if (S.step !== 'cCall') return;
    $('#ch-call').classList.add('live');
    let t = 0;
    const show = () => { $('#chCallState').textContent = `${p.name} se baat ho rahi hai · ${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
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
  const opt = e.target.closest('[data-opt]');
  if (opt && (S.stage === 'options' || S.stage === 'confirm')) { interrupt(); return choose(S.options.find(o => o.id === opt.dataset.opt), false); }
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
  if (S.stage === 'idle') { body.classList.remove('idle'); S.stage = 'ask'; renderSuggest(); return say(GREETING); }
  const wasListening = body.classList.contains('listening');
  interrupt(); S.silences = 0;
  if (wasListening) return setStatus(idleStatus());
  hear(++S.gen);
}
$('#orb').addEventListener('click', orbTap);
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
  showHeard(v);
  handle([v]);
});

/* =================== start =================== */
const GUIDE_LINES = [
  "Theek hai, main 'Mujhe dikhao' button chalu karta hoon.",
  "Iske liye mujhe doosre apps ke upar dikhne ki ijazat chahiye. 'Ijazat dein' dabaiye.",
  "Ho gaya! Ab aap jis bhi page par hon, wahan 'Mujhe dikhao' ka peela button dikhega. Abhi us par dabaiye.",
  'Accha, aapko ek peele rang ka gola dikh raha hai? Uske andar wale button par dabaiye.',
  'Haan haan, wahi! Us par dabaiye.', 'Main aapke liye likh deta hoon.',
];
body.classList.add('idle');
renderWelcome();
setStatus(idleStatus());
caption('');
Voice.prefetch([GREETING, 'Main sun raha hoon, aaram se boliye.', 'Theek hai, copy. Kitne rupaye tak ki dekhoon?',
  'Ji zaroor, bas ek minute dijiye. Main dekh kar batata hoon ki kaun kaun si available hain.',
  'Aapko upar search ka dabba dikh raha hai? Us par dabaiye.']);

const tick = () => { const d = new Date(); $('#clock').textContent = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
tick(); setInterval(tick, 20000);

(() => {
  const notes = [];
  if (!SR) notes.push('Is browser mein awaaz pehchaan nahi hoti. Google Chrome mein kholiye.');
  else if (IS_BRAVE) notes.push('Brave mein awaaz pehchaan nahi chalti. Google Chrome mein kholiye.');
  if (!window.isSecureContext) notes.push('Mic ke liye https ya localhost chahiye.');
  if (notes.length) { $('#kb').hidden = false; setStatus(notes.join(' ')); }
})();

// for automated tests
window.__basbolo = { S, handle, missingWords: () => [...Voice.missing] };
