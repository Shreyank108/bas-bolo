// One-time welcome: 3 steps (language, name + age, the helper's WhatsApp number).
// Everything can be said; tapping is the fallback. What we heard is read back before we move on.
// Saved only on this phone (localStorage 'bb.profile'). The number is used only for a wa.me link
// that the person sends themselves.
import { normalize, yesNo } from './nlu.js';

/* =================== understanding (pure, tested) =================== */
export const LANGS = [
  { id: 'hindi', big: 'हिंदी', small: 'Hindi', say: 'Hindi' },
  { id: 'hinglish', big: 'Hinglish', small: 'Hindi + English mix', say: 'Hinglish' },
  { id: 'english', big: 'English', small: 'Angrezi', say: 'English' },
];
export function parseLang(alts) {
  const t = alts.map(a => `${a} ${normalize(a)}`).join(' ').toLowerCase();
  if (/hinglish|हिंग्लिश|हिंगलिश|mix|मिक्स|dono|दोनों/.test(t)) return 'hinglish';
  if (/english|angrezi|angreji|इंग्लिश|अंग्रेज़ी|अंग्रेजी/.test(t)) return 'english';
  if (/hindi|हिंदी|हिन्दी/.test(t)) return 'hindi';
  return null;
}

const NAME_FILLER = new Set(('mera meraa meri naam nam name hai he h main mai mein hoon hun hu mujhe mujhko bulaiye bulao bulana boliye bolo kahiye kaho se ko ' +
  'unka unki uska uski inka inki is my is am i call me its it\'s ka ki ke ji ' +
  'मेरा मेरी नाम है मैं में हूं हूँ हु मुझे मुझको बुलाइए बुलाओ बुलाना बोलिए बोलो कहिए कहो से को उनका उनकी उसका उसकी इनका इनकी का की के').split(' '));
/** "Mera naam Kamla hai" -> "Kamla"; "मेरा नाम कमला है" -> "कमला". Keeps "ji" if it was said after the name. */
export function parseName(alts) {
  for (const a of alts) {
    const words = String(a).replace(/[.,!?।]/g, ' ').split(/\s+/).filter(Boolean);
    const keep = words.filter(w => !NAME_FILLER.has(w.toLowerCase()));
    if (!keep.length || keep.length > 3) continue;
    if (keep.some(w => /\d/.test(w))) continue;
    return keep.map(w => (/^[a-z]/.test(w) ? w[0].toUpperCase() + w.slice(1) : w)).join(' ');
  }
  return null;
}

export const AGES = ['50 se kam', '50 – 60', '60 – 70', '70 se zyada'];
const AGE_WORDS = {
  chalis: 40, chaalis: 40, pachas: 50, pachaas: 50, pachpan: 55, saath: 60, sath: 60, painsath: 65, paisath: 65,
  sattar: 70, pachattar: 75, pachhattar: 75, assi: 80, pachasi: 85, nabbe: 90,
  'चालीस': 40, 'पचास': 50, 'पचपन': 55, 'साठ': 60, 'पैंसठ': 65, 'सत्तर': 70, 'पचहत्तर': 75, 'अस्सी': 80, 'नब्बे': 90,
};
/** "saath saal" -> "60 – 70"; "72" -> "70 se zyada"; "nahi batana" -> 'skip'. */
export function parseAge(alts) {
  const t = alts.join(' ');
  const n0 = normalize(t);
  if (/nahi batana|chhodo|chodo|zaroori nahi|rehne do|skip|छोड़ो|नहीं बताना|रहने दो/.test(`${t} ${n0}`)) return 'skip';
  if (/50 se kam|pachas se kam|पचास से कम/.test(`${t} ${n0}`)) return AGES[0];
  if (/70 se zyada|sattar se zyada|सत्तर से ज़्यादा|सत्तर से ज्यादा/.test(`${t} ${n0}`)) return AGES[3];
  let n = null;
  const d = /(\d{2})/.exec(t.replace(/[०-९]/g, c => '०१२३४५६७८९'.indexOf(c)));
  if (d) n = +d[1];
  else for (const w of `${t} ${n0}`.split(/\s+/)) if (AGE_WORDS[w]) { n = AGE_WORDS[w]; break; }
  if (n == null || n < 20 || n > 110) return null;
  return n < 50 ? AGES[0] : n < 60 ? AGES[1] : n < 70 ? AGES[2] : AGES[3];
}

export const RELATIONS = ['Beta', 'Beti', 'Pota', 'Aur koi'];
export function parseRelation(alts) {
  const t = alts.map(a => `${a} ${normalize(a)}`).join(' ').toLowerCase();
  if (/\b(pota|poti|pote|nati|natin|grandson|granddaughter)\b|पोता|पोती|नाती|नातिन/.test(t)) return 'Pota';
  if (/\b(beti|bitiya|daughter)\b|बेटी|बिटिया/.test(t)) return 'Beti';
  if (/\b(beta|bete|son|ladka)\b|बेटा|बेटे/.test(t)) return 'Beta';
  if (/\b(bahu|damad|damaad|bhai|behen|bahan|pati|patni|dost|padosi|aur koi|koi aur)\b|बहू|दामाद|भाई|बहन|पति|पत्नी|दोस्त|पड़ोसी/.test(t)) return 'Aur koi';
  return null;
}

const DIGIT = {
  zero: 0, shunya: 0, sunya: 0, sifar: 0, ek: 1, one: 1, do: 2, two: 2, teen: 3, tin: 3, three: 3, char: 4, chaar: 4, four: 4,
  paanch: 5, panch: 5, five: 5, chhe: 6, chhah: 6, che: 6, chah: 6, six: 6, saat: 7, sat: 7, seven: 7, aath: 8, ath: 8, eight: 8,
  nau: 9, no: 9, nine: 9,
  'शून्य': 0, 'ज़ीरो': 0, 'जीरो': 0, 'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'छे': 6, 'सात': 7, 'आठ': 8, 'नौ': 9,
};
const REPEATS = { double: 2, dabal: 2, 'डबल': 2, triple: 3, tripal: 3, 'ट्रिपल': 3 };
/** Digits said in Hindi or English, or as numbers: "nau aath double seven…" -> "98776…". Drops a leading +91 / 0. */
export function parseDigits(alts) {
  let best = '';
  for (const a of alts) {
    const words = String(a).replace(/[०-९]/g, c => '०१२३४५६७८९'.indexOf(c)).toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
    let out = '', rep = 1;
    for (const w of words) {
      if (REPEATS[w]) { rep = REPEATS[w]; continue; }
      let d = null;
      if (/^\d+$/.test(w)) d = w;
      else if (w in DIGIT) d = String(DIGIT[w]);
      if (d == null) { rep = 1; continue; }
      out += rep > 1 && d.length === 1 ? d.repeat(rep) : d;
      rep = 1;
    }
    if (out.length > 10 && /^(91|0)/.test(out)) out = out.replace(/^(91|0)/, '');
    if (out.length > best.length) best = out;
  }
  return best ? best.slice(0, 10) : null;
}
export const spaced = (digits) => String(digits).split('').join(' ');
export const pretty = (digits) => (digits.length > 5 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : digits);

/* =================== changing it later, by voice =================== */
// "Mera naam galat hai", "umar badalni hai", "emergency number change karna hai", "Shreyank ka number badlo".
// Needs a change word, so "Shreyank ko phone lagao" or "mera naam Kamla hai" never start an edit.
const CHANGE = /\b(badal\w*|badl\w*|change|chenj|edit|update|sudhar\w*|sahi kar\w*|theek kar\w*|thik kar\w*|galat|ghalat)\b|बदल\w*|बदलो|चेंज|एडिट|अपडेट|सुधार\w*|ठीक कर\w*|सही कर\w*|ग़लत|गलत/i;
const HELPER = /\b(emergency|emarjency|helper|madad wal\w*|ghar wal\w*|contact|sampark)\b|इमरजेंसी|हेल्पर|मदद वाल\S*|घर वाल\S*|कॉन्टैक्ट|संपर्क/i;
/** -> 'name' | 'age' | 'helperName' | 'helperNumber' | 'helper' | 'any' | null. helperName: the saved helper's name, if any. */
export function editIn(alts, helperName = '') {
  const t = alts.map(a => `${a} ${normalize(a)}`).join(' ');
  if (!CHANGE.test(t)) return null;
  const hn = String(helperName || '').trim().toLowerCase();
  const aboutHelper = HELPER.test(t) || (hn.length > 1 && t.toLowerCase().includes(hn));
  const number = /\b(number|nambar|numbar)\b|नंबर|नम्बर/i.test(t);
  const name = /\b(naam|nam|name)\b|नाम/i.test(t);
  if (number) return 'helperNumber'; // the only number we keep is the helper's
  if (aboutHelper) return name ? 'helperName' : 'helper';
  if (name) return 'name';
  if (/\b(umar|umr|umra|age|saal)\b|उम्र|उमर|आयु/i.test(t)) return 'age';
  if (/\b(jaankari|jankari|profile|details|setting\w*)\b|जानकारी|प्रोफाइल|सेटिंग/i.test(t)) return 'any';
  return null;
}
/** "Meri jaankari dikhao", "profile kholo", "मेरी जानकारी": open the profile page. Not "tamatar ki jaankari". */
export function profileIn(alts) {
  const t = alts.map(a => `${a} ${normalize(a)}`).join(' ');
  return /\b(profile|profail|setting\w*)\b|प्रोफाइल|प्रोफ़ाइल|सेटिंग/i.test(t)
    || /\b(meri|apni|mera|apna)\s+(jaankari|jankari|details|detail|account)\b|(मेरी|अपनी|मेरा|अपना)\s+(जानकारी|डिटेल\S*|अकाउंट)/i.test(t);
}
/** Change some fields of the saved profile; returns the new profile. */
export function updateProfile(changes) {
  const old = savedProfile() || { lang: 'hindi', done: true };
  const p = { ...old, ...changes, helper: { ...(old.helper || {}), ...(changes.helper || {}) }, at: Date.now() };
  save(p);
  return p;
}

/* =================== the screens =================== */
const PROFILE_KEY = 'bb.profile';
export function savedProfile() {
  try { return JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null'); } catch { return null; }
}
const save = (p) => { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch { /* private mode */ } };

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MIC = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-mic"/></svg>';
const BACK = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-back"/></svg>';
const LINES = {
  1: 'Namaste! Aap kis bhasha mein baat karna chahenge?',
  2: 'Main aapko kis naam se bulaaun?',
  3: 'Atak gaye to main kisse madad maangoon?',
};

/**
 * Shows the welcome inside `host` and resolves with the saved profile (or null if skipped).
 * io: { listen() -> Promise<{alts}|{error}>, speak(text, rate) -> Promise, stop(), native: bool }
 */
export function runOnboarding(host, io) {
  return new Promise((resolve) => {
    const P = { lang: 'hindi', name: '', age: '', helper: { relation: 'Beta', name: '', number: '' } };
    let step = 1, gen = 0, started = io.native, done = false;
    const root = document.createElement('section');
    root.className = 'onb'; root.id = 'onb';
    root.setAttribute('aria-label', 'Bas Bolo: shuruaat');
    host.appendChild(root);

    const $ = (s) => root.querySelector(s);
    let sayText = LINES[1];
    const bubble = (t) => { sayText = t; const b = $('.onb-say'); if (b) b.textContent = t; };
    const setListening = (on, which) => {
      root.querySelectorAll('[data-mic]').forEach(m => m.classList.toggle('on', on && (!which || m.dataset.mic === which)));
    };

    function render() {
      const top = step === 1 ? '<b class="onb-brand">Bas Bolo</b>'
        : '<button class="onb-back" data-back aria-label="Peeche jaaiye">' + BACK + '</button>';
      let content = '';
      if (step === 1) {
        content = `<div class="onb-cards" role="radiogroup" aria-label="Bhasha">${LANGS.map(l => `
          <button class="onb-card${P.lang === l.id ? ' sel' : ''}" role="radio" aria-checked="${P.lang === l.id}" data-lang="${l.id}">
            <span class="big">${l.big}</span><span class="small">${l.small}</span></button>`).join('')}</div>
          <div class="onb-micwrap"><button class="onb-mic xl" data-mic="lang" aria-label="Bhasha boliye">${MIC}</button>
          <p class="onb-hint strong">Boliye, jaise 'Hindi'</p><p class="onb-hint">ya upar se dabaiye</p></div>`;
      } else if (step === 2) {
        content = `<label class="onb-label" for="onbName">Aapka naam</label>
          <input id="onbName" class="onb-input" autocomplete="name" placeholder="Jaise: Kamla ji" value="${esc(P.name)}">
          <p class="onb-hint">Naam boliye, hum likh denge</p>
          <p class="onb-label" id="ageL">Umar <span class="onb-opt">(zaroori nahi)</span></p>
          <div class="onb-chips grid" role="radiogroup" aria-labelledby="ageL">${AGES.map(a => `
            <button class="onb-chip tall${P.age === a ? ' sel' : ''}" role="radio" aria-checked="${P.age === a}" data-age="${a}">${a}</button>`).join('')}</div>
          <p class="onb-hint">Akshar bade, awaaz dheemi rakhne ke liye</p>
          <div class="onb-micwrap"><button class="onb-mic lg" data-mic="name" aria-label="Naam boliye">${MIC}</button>
          <p class="onb-hint strong">Boliye, jaise 'Mera naam Kamla hai'</p></div>`;
      } else {
        const h = P.helper;
        content = `<p class="onb-label" id="relL">Woh aapke kaun hain?</p>
          <div class="onb-chips" role="radiogroup" aria-labelledby="relL">${RELATIONS.map(r => `
            <button class="onb-chip${h.relation === r ? ' sel' : ''}" role="radio" aria-checked="${h.relation === r}" data-rel="${r}">${r}</button>`).join('')}</div>
          <label class="onb-label" for="onbHName">Unka naam</label>
          <div class="onb-field"><input id="onbHName" class="onb-input" placeholder="Jaise: Rahul" value="${esc(h.name)}">
            <button class="onb-mic sm" data-mic="hname" aria-label="Unka naam boliye">${MIC}</button></div>
          <label class="onb-label" for="onbNum">Unka WhatsApp number</label>
          <div class="onb-field"><span class="onb-cc">+91</span><input id="onbNum" class="onb-input num" inputmode="numeric" autocomplete="tel-national" maxlength="11" placeholder="98XXX XXXXX" value="${esc(pretty(h.number))}">
            <button class="onb-mic sm" data-mic="num" aria-label="Number boliye">${MIC}</button></div>
          <p class="onb-info">Order se pehle hum list WhatsApp pe taiyaar kar denge. Bhejne ke liye aap khud 'Send' dabayenge.</p>`;
      }
      root.innerHTML = `
        <header class="onb-top">${top}<span class="onb-step">Kadam ${step} / 3</span></header>
        <div class="onb-progress" aria-hidden="true">${[1, 2, 3].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>
        <div class="onb-body">
          <div class="onb-row"><span class="onb-av" aria-hidden="true">${MIC}</span><p class="onb-say" aria-live="polite">${esc(sayText)}</p></div>
          ${content}
        </div>
        <footer class="onb-foot"><button class="onb-primary" data-next>${step === 3 ? 'Shuru karein' : 'Aage badhein'}</button>
          ${step === 3 ? '<button class="onb-link" data-skip>Abhi nahi, baad mein</button>' : ''}</footer>`;
    }

    /* ---------- voice ---------- */
    async function talk(text, g) {
      bubble(text);
      if (!started) return g === gen;
      await io.speak(text, 0.85);
      return g === gen;
    }
    // ask -> listen -> parse -> read back -> yes/no. Resolves with the value, or null.
    async function ask(line, which, parse, readBack, g, tries = 0) {
      if (!(await talk(line, g))) return null;
      if (!started) return null;
      setListening(true, which);
      const r = await io.listen();
      setListening(false);
      if (g !== gen) return null;
      if (r.error) {
        if (r.error === 'no-speech' && tries < 1) return ask('Main sun rahi hoon. Aaram se boliye.', which, parse, readBack, g, tries + 1);
        bubble(r.error === 'no-speech' ? 'Jab tayyar hon, mic dabaiye. Ya dabakar chuniye.' : 'Mic nahi chal raha. Dabakar ya likhkar bhariye.');
        return null;
      }
      const v = parse(r.alts);
      if (v == null) {
        if (tries >= 2) { await talk('Koi baat nahi, aap dabakar ya likhkar bhi bhar sakte hain.', g); return null; }
        return ask('Maaf kijiye, theek se samajh nahi paayi. Ek baar phir boliye.', which, parse, readBack, g, tries + 1);
      }
      return v;
    }
    async function confirm(text, g) {
      if (!(await talk(text, g))) return null;
      for (let i = 0; i < 2; i++) {
        setListening(true);
        const r = await io.listen();
        setListening(false);
        if (g !== gen) return null;
        if (r.error) return null;
        const yn = yesNo(r.alts);
        if (yn) return yn === 'yes';
        if (!(await talk("Haan ya nahi boliye.", g))) return null;
      }
      return null;
    }
    // Ask until a value is confirmed (or the person stops / taps something).
    async function askConfirmed(line, which, parse, readBack, apply, g) {
      for (let round = 0; round < 3; round++) {
        const v = await ask(round ? 'Theek hai, phir se boliye.' : line, which, parse, readBack, g);
        if (v == null || g !== gen) return null;
        apply(v);
        const rb = readBack ? readBack(v) : null;
        if (!rb) return v;
        const ok = await confirm(rb, g);
        if (ok === true) return v;
        if (ok === null) { // no clear "haan": keep it on screen to check, but do not move on by ourselves
          await talk('Theek lage to aage badhein dabaiye, warna mic dabakar phir boliye.', g);
          return null;
        }
      }
      return null;
    }

    async function voiceStep(g) {
      if (step === 1) {
        const v = await askConfirmed(`${LINES[1]} Hindi, Hinglish, ya English?`, 'lang', parseLang,
          (l) => `Aapne ${LANGS.find(x => x.id === l).say} kaha. Sahi hai?`, (l) => { P.lang = l; renderKeep(); }, g);
        if (v && g === gen) next();
      } else if (step === 2) {
        const v = await askConfirmed(LINES[2], 'name', parseName, (n) => `Aapne ${n} kaha. Sahi hai?`,
          (n) => { P.name = n; const i = $('#onbName'); if (i) i.value = n; }, g);
        if (!v || g !== gen) return;
        const a = await askConfirmed(`Dhanyavaad ${v} ji. Aapki umar kitni hai? Ye zaroori nahi hai, 'chhodo' bhi keh sakte hain.`, 'name', parseAge,
          (x) => (x === 'skip' ? null : `${x} saal, sahi hai?`), (x) => { P.age = x === 'skip' ? '' : x; renderKeep(); }, g);
        if (a && g === gen) next();
      } else {
        const rel = await askConfirmed(`${LINES[3]} Woh aapke kaun hain? Beta, beti, pota, ya koi aur?`, null, parseRelation, null,
          (r) => { P.helper.relation = r; renderKeep(); }, g);
        if (!rel || g !== gen) return;
        const nm = await askConfirmed(`Unka naam kya hai?`, 'hname', parseName, (n) => `Aapne ${n} kaha. Sahi hai?`,
          (n) => { P.helper.name = n; const i = $('#onbHName'); if (i) i.value = n; }, g);
        if (!nm || g !== gen) return;
        await askNumber(g);
      }
    }
    async function askNumber(g, line = 'Unka WhatsApp number boliye. Ek ek ank bol sakte hain.') {
      let have = '';
      for (let round = 0; round < 4 && g === gen; round++) {
        const v = await ask(round === 0 ? line : have ? 'Aage ke ank boliye.' : 'Phir se boliye.', 'num', parseDigits, null, g);
        if (v == null || g !== gen) return;
        have = (have + v).slice(0, 10);
        P.helper.number = have; const i = $('#onbNum'); if (i) i.value = pretty(have);
        if (have.length < 10) continue;
        const ok = await confirm(`Number hai: ${spaced(have)}. Sahi hai?`, g);
        if (ok === false) { have = ''; P.helper.number = ''; if (i) i.value = ''; continue; }
        if (g === gen) await talk("Sab taiyaar. 'Shuru karein' dabaiye.", g);
        return;
      }
    }
    // re-render but keep typed text
    function renderKeep() { syncInputs(); render(); }
    function syncInputs() {
      const n = $('#onbName'), hn = $('#onbHName'), num = $('#onbNum');
      if (n) P.name = n.value.trim();
      if (hn) P.helper.name = hn.value.trim();
      if (num) P.helper.number = num.value.replace(/\D/g, '').slice(0, 10);
    }
    function stopVoice() { gen++; io.stop(); setListening(false); }
    function go(s) { stopVoice(); syncInputs(); step = s; sayText = LINES[s]; render(); voiceStep(gen); }
    function next() {
      syncInputs();
      if (step === 3) {
        const d = P.helper.number;
        if (d && d.length !== 10) { stopVoice(); const g = gen; talk('Number mein 10 ank hone chahiye. Ek baar dekh lijiye.', g); $('#onbNum')?.focus(); return; }
        return finish(true);
      }
      go(step + 1);
    }
    function finish(keep) {
      if (done) return;
      done = true; stopVoice();
      const prof = keep ? { ...P, done: true, at: Date.now() } : { lang: P.lang, name: P.name, done: true, skipped: true, at: Date.now() };
      save(prof);
      root.classList.add('out');
      setTimeout(() => root.remove(), 350);
      resolve(prof);
    }

    /* ---------- taps ---------- */
    root.addEventListener('click', (e) => {
      const first = !started;
      if (first) { started = true; io.unlock?.(); }
      const t = e.target.closest('button');
      // on the web, sound may only start after a tap: a tap on empty space starts the voice
      if (!t) { if (first) voiceStep(gen); return; }
      if (t.dataset.lang) { stopVoice(); P.lang = t.dataset.lang; return renderKeep(); }
      if (t.dataset.age) { stopVoice(); P.age = P.age === t.dataset.age ? '' : t.dataset.age; return renderKeep(); }
      if (t.dataset.rel) { stopVoice(); P.helper.relation = t.dataset.rel; return renderKeep(); }
      if (t.hasAttribute('data-back')) return go(Math.max(1, step - 1));
      if (t.hasAttribute('data-next')) return next();
      if (t.hasAttribute('data-skip')) return finish(false);
      const m = t.dataset.mic;
      if (m) {
        stopVoice(); syncInputs();
        const g = gen;
        if (m === 'lang') return askConfirmed('Boliye, jaise Hindi.', 'lang', parseLang, (l) => `Aapne ${LANGS.find(x => x.id === l).say} kaha. Sahi hai?`, (l) => { P.lang = l; renderKeep(); }, g).then(v => v && g === gen && next());
        if (m === 'name') return askConfirmed('Apna naam boliye.', 'name', parseName, (n) => `Aapne ${n} kaha. Sahi hai?`, (n) => { P.name = n; const i = $('#onbName'); if (i) i.value = n; }, g);
        if (m === 'hname') return askConfirmed('Unka naam boliye.', 'hname', parseName, (n) => `Aapne ${n} kaha. Sahi hai?`, (n) => { P.helper.name = n; const i = $('#onbHName'); if (i) i.value = n; }, g);
        if (m === 'num') return askNumber(g, 'Number boliye.');
      }
    });
    root.addEventListener('input', (e) => {
      if (e.target.id === 'onbNum') { const d = e.target.value.replace(/\D/g, '').slice(0, 10); e.target.value = pretty(d); }
      if (e.target.matches('input')) stopVoice();
    });
    root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.target.blur(); } });

    render();
    if (started) voiceStep(gen);
    else bubble(`${LINES[1]} (Sunne ke liye screen par kahin bhi dabaiye)`);
  });
}
