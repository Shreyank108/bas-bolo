// One-time welcome: 3 steps (language, name + age, the helper's WhatsApp number).
// Everything can be said; tapping is the fallback. What we heard is read back before we move on.
// Saved only on this phone (localStorage 'bb.profile'). The number is used only for a wa.me link
// that the person sends themselves.
import { normalize, yesNo } from './nlu.js';
import { L, setLang } from './i18n.js';

/* =================== understanding (pure, tested) =================== */
export const LANGS = [
  { id: 'hindi', big: 'हिंदी', small: 'Hindi', say: 'Hindi' },
  { id: 'hinglish', big: 'Hinglish', small: 'Hindi + English mix', say: 'Hinglish' },
  { id: 'english', big: 'English', small: 'Angrezi', say: 'English' },
  { id: 'kannada', big: 'ಕನ್ನಡ', small: 'Kannada', say: 'Kannada' },
];
export function parseLang(alts) {
  const t = alts.map(a => `${a} ${normalize(a)}`).join(' ').toLowerCase();
  if (/kannada|kannad|kanada|kannar|कन्नड|कनड़|ಕನ್ನಡ/.test(t)) return 'kannada';
  if (/hinglish|हिंग्लिश|हिंगलिश|mix|मिक्स|dono|दोनों/.test(t)) return 'hinglish';
  if (/english|angrezi|angreji|इंग्लिश|अंग्रेज़ी|अंग्रेजी/.test(t)) return 'english';
  if (/hindi|हिंदी|हिन्दी/.test(t)) return 'hindi';
  return null;
}

const NAME_FILLER = new Set(('mera meraa meri naam nam name hai he h main mai mein hoon hun hu mujhe mujhko bulaiye bulao bulana boliye bolo kahiye kaho se ko ' +
  'unka unki uska uski inka inki is my is am i call me its it\'s ka ki ke ji the this hello hi you can his her their name\'s ' +
  'ನನ್ನ ಹೆಸರು ನಾನು ಅವರ ಅವರು ಅವರೇ ಇವರ ಎಂದು ಅಂತ ಇದೆ ಕರೆಯಿರಿ ಕರೆಯಿ ಹೇಳಿ ' +
  'nanna hesaru naanu avara avaru avare emdu anta ide ' +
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
/** The age band (stored in Hinglish) as the person's language writes it. */
export const ageLabel = (a) => (!a ? '' : L(a, { '50 se kam': 'Under 50', '70 se zyada': 'Over 70' }[a] || a,
  { '50 se kam': '50 ಕ್ಕಿಂತ ಕಡಿಮೆ', '70 se zyada': '70 ಕ್ಕಿಂತ ಹೆಚ್ಚು' }[a] || a));
const AGE_WORDS = {
  chalis: 40, chaalis: 40, pachas: 50, pachaas: 50, pachpan: 55, saath: 60, sath: 60, painsath: 65, paisath: 65,
  sattar: 70, pachattar: 75, pachhattar: 75, assi: 80, pachasi: 85, nabbe: 90,
  forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  'ನಲವತ್ತು': 40, 'ಐವತ್ತು': 50, 'ಅರವತ್ತು': 60, 'ಎಪ್ಪತ್ತು': 70, 'ಎಂಬತ್ತು': 80, 'ತೊಂಬತ್ತು': 90,
  'चालीस': 40, 'पचास': 50, 'पचपन': 55, 'साठ': 60, 'पैंसठ': 65, 'सत्तर': 70, 'पचहत्तर': 75, 'अस्सी': 80, 'नब्बे': 90,
};
/** "saath saal" -> "60 – 70"; "72" -> "70 se zyada"; "nahi batana" -> 'skip'. */
export function parseAge(alts) {
  const t = alts.join(' ');
  const n0 = normalize(t);
  if (/nahi batana|chhodo|chodo|zaroori nahi|rehne do|skip|rather not|don'?t want|leave it|छोड़ो|नहीं बताना|रहने दो|ಬೇಡ|ಬಿಡಿ|ಹೇಳಲ್ಲ/i.test(`${t} ${n0}`)) return 'skip';
  if (/50 se kam|pachas se kam|under 50|less than 50|पचास से कम/i.test(`${t} ${n0}`)) return AGES[0];
  if (/70 se zyada|sattar se zyada|over 70|more than 70|above 70|सत्तर से ज़्यादा|सत्तर से ज्यादा/i.test(`${t} ${n0}`)) return AGES[3];
  let n = null;
  const d = /(\d{2})/.exec(t.replace(/[०-९]/g, c => '०१२३४५६७८९'.indexOf(c)).replace(/[೦-೯]/g, c => '೦೧೨೩೪೫೬೭೮೯'.indexOf(c)));
  if (d) n = +d[1];
  else for (const w of `${t} ${n0}`.split(/\s+/)) if (AGE_WORDS[w]) { n = AGE_WORDS[w]; break; }
  if (n == null || n < 20 || n > 110) return null;
  return n < 50 ? AGES[0] : n < 60 ? AGES[1] : n < 70 ? AGES[2] : AGES[3];
}

export const RELATIONS = ['Beta', 'Beti', 'Pota', 'Aur koi'];
const REL_EN = { Beta: 'Son', Beti: 'Daughter', Pota: 'Grandchild', 'Aur koi': 'Someone else', Bahu: 'Daughter-in-law', Papa: 'Father', Mummy: 'Mother', Bhai: 'Brother', Behen: 'Sister' };
const REL_KN = { Beta: 'ಮಗ', Beti: 'ಮಗಳು', Pota: 'ಮೊಮ್ಮಗು', 'Aur koi': 'ಬೇರೆ ಯಾರಾದರೂ', Bahu: 'ಸೊಸೆ', Papa: 'ಅಪ್ಪ', Mummy: 'ಅಮ್ಮ', Bhai: 'ಅಣ್ಣ/ತಮ್ಮ', Behen: 'ಅಕ್ಕ/ತಂಗಿ' };
/** A relation (stored in Hinglish: 'Beta', 'Pota'…) as the person's language writes it. Unknown words pass through. */
export const relLabel = (r) => {
  if (!r) return '';
  const k = Object.keys(REL_EN).find(x => x.toLowerCase() === String(r).toLowerCase()) || r; // the demo people say 'pota'
  return L(r, REL_EN[k] || r, REL_KN[k] || r);
};
export function parseRelation(alts) {
  const t = alts.map(a => `${a} ${normalize(a)}`).join(' ').toLowerCase();
  if (/\b(pota|poti|pote|nati|natin|grandson|granddaughter|grandchild|mommaga\w*)\b|पोता|पोती|नाती|नातिन|ಮೊಮ್ಮಗ/.test(t)) return 'Pota';
  if (/\b(beti|bitiya|daughter|magalu)\b|बेटी|बिटिया|ಮಗಳು/.test(t)) return 'Beti';
  if (/\b(beta|bete|son|ladka|maga|magane)\b|बेटा|बेटे|ಮಗ(?!ಳ)/.test(t)) return 'Beta';
  if (/\b(bahu|damad|damaad|bhai|behen|bahan|pati|patni|dost|padosi|aur koi|koi aur|brother|sister|wife|husband|friend|neighbou?r|someone else|other|anna|akka|tamma|tangi|sose|snehita)\b|बहू|दामाद|भाई|बहन|पति|पत्नी|दोस्त|पड़ोसी|ಅಣ್ಣ|ಅಕ್ಕ|ತಮ್ಮ|ತಂಗಿ|ಸೊಸೆ|ಗಂಡ|ಹೆಂಡತಿ|ಸ್ನೇಹಿತ|ಬೇರೆ/.test(t)) return 'Aur koi';
  return null;
}

const DIGIT = {
  zero: 0, shunya: 0, sunya: 0, sifar: 0, ek: 1, one: 1, do: 2, two: 2, teen: 3, tin: 3, three: 3, char: 4, chaar: 4, four: 4,
  paanch: 5, panch: 5, five: 5, chhe: 6, chhah: 6, che: 6, chah: 6, six: 6, saat: 7, sat: 7, seven: 7, aath: 8, ath: 8, eight: 8,
  nau: 9, no: 9, nine: 9,
  'ಸೊನ್ನೆ': 0, 'ಒಂದು': 1, 'ಎರಡು': 2, 'ಮೂರು': 3, 'ನಾಲ್ಕು': 4, 'ಐದು': 5, 'ಆರು': 6, 'ಏಳು': 7, 'ಎಂಟು': 8, 'ಒಂಬತ್ತು': 9,
  'शून्य': 0, 'ज़ीरो': 0, 'जीरो': 0, 'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'छे': 6, 'सात': 7, 'आठ': 8, 'नौ': 9,
};
const REPEATS = { double: 2, dabal: 2, 'डबल': 2, triple: 3, tripal: 3, 'ट्रिपल': 3 };
/** Digits said in Hindi or English, or as numbers: "nau aath double seven…" -> "98776…". Drops a leading +91 / 0. */
export function parseDigits(alts) {
  let best = '';
  for (const a of alts) {
    const words = String(a).replace(/[०-९]/g, c => '०१२३४५६७८९'.indexOf(c)).replace(/[೦-೯]/g, c => '೦೧೨೩೪೫೬೭೮೯'.indexOf(c)).toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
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
const CHANGE = /\b(badal\w*|badl\w*|change|chenj|edit|update|sudhar\w*|sahi kar\w*|theek kar\w*|thik kar\w*|galat|ghalat|wrong)\b|बदल\w*|बदलो|चेंज|एडिट|अपडेट|सुधार\w*|ठीक कर\w*|सही कर\w*|ग़लत|गलत/i;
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
// Step 1 is said before a language is chosen: in Hinglish, naming every choice. Once one is picked, the rest follows it.
const LINES = () => ({
  1: L('Namaste! Aap kis bhasha mein baat karna chahenge?', 'Namaste! Which language would you like to talk in?', 'ನಮಸ್ಕಾರ! ಯಾವ ಭಾಷೆಯಲ್ಲಿ ಮಾತನಾಡಲು ಬಯಸುತ್ತೀರಿ?'),
  2: L('Main aapko kis naam se bulaaun?', 'What shall I call you?', 'ನಿಮ್ಮನ್ನು ಯಾವ ಹೆಸರಿನಿಂದ ಕರೆಯಲಿ?'),
  3: L('Atak gaye to main kisse madad maangoon?', 'If you get stuck, whom shall I ask for help?', 'ನೀವು ಸಿಲುಕಿದರೆ, ನಾನು ಯಾರ ಸಹಾಯ ಕೇಳಲಿ?'),
});
const START = () => L('Shuru karein', 'Start', 'ಶುರು ಮಾಡಿ');
const YOU_SAID = (x) => L(`Aapne ${x} kaha. Sahi hai?`, `You said ${x}. Is that right?`, `ನೀವು ${x} ಎಂದು ಹೇಳಿದಿರಿ. ಸರಿಯೇ?`);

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
    root.setAttribute('aria-label', L('Bas Bolo: shuruaat', 'Bas Bolo: getting started', 'Bas Bolo: ಆರಂಭ'));
    host.appendChild(root);

    const $ = (s) => root.querySelector(s);
    let sayText = LINES()[1];
    // the chosen language takes over at once: words on screen, the voice, the recognizer
    const pickLang = (l) => { P.lang = l; setLang(l); };
    const bubble = (t) => { sayText = t; const b = $('.onb-say'); if (b) b.textContent = t; };
    const setListening = (on, which) => {
      root.querySelectorAll('[data-mic]').forEach(m => m.classList.toggle('on', on && (!which || m.dataset.mic === which)));
    };

    function render() {
      const top = step === 1 ? '<b class="onb-brand">Bas Bolo</b>'
        : `<button class="onb-back" data-back aria-label="${L('Peeche jaaiye', 'Go back', 'ಹಿಂದೆ ಹೋಗಿ')}">${BACK}</button>`;
      let content = '';
      if (step === 1) {
        content = `<div class="onb-cards" role="radiogroup" aria-label="${L('Bhasha', 'Language', 'ಭಾಷೆ')}">${LANGS.map(l => `
          <button class="onb-card${P.lang === l.id ? ' sel' : ''}" role="radio" aria-checked="${P.lang === l.id}" data-lang="${l.id}">
            <span class="big">${l.big}</span><span class="small">${l.small}</span></button>`).join('')}</div>
          <div class="onb-micwrap"><button class="onb-mic xl" data-mic="lang" aria-label="${L('Bhasha boliye', 'Say the language', 'ಭಾಷೆ ಹೇಳಿ')}">${MIC}</button>
          <p class="onb-hint strong">${L("Boliye, jaise 'Hindi'", "Say it, like 'English'", "ಹೇಳಿ, ಉದಾ. 'ಕನ್ನಡ'")}</p><p class="onb-hint">${L('ya upar se dabaiye', 'or tap one above', 'ಅಥವಾ ಮೇಲೆ ಒತ್ತಿ')}</p></div>`;
      } else if (step === 2) {
        content = `<label class="onb-label" for="onbName">${L('Aapka naam', 'Your name', 'ನಿಮ್ಮ ಹೆಸರು')}</label>
          <input id="onbName" class="onb-input" autocomplete="name" placeholder="${L('Jaise: Kamla ji', 'Like: Kamla', 'ಉದಾ: ಕಮಲಾ')}" value="${esc(P.name)}">
          <p class="onb-hint">${L('Naam boliye, hum likh denge', 'Say your name, we will write it', 'ಹೆಸರು ಹೇಳಿ, ನಾವು ಬರೆಯುತ್ತೇವೆ')}</p>
          <p class="onb-label" id="ageL">${L('Umar', 'Age', 'ವಯಸ್ಸು')} <span class="onb-opt">${L('(zaroori nahi)', '(optional)', '(ಕಡ್ಡಾಯವಲ್ಲ)')}</span></p>
          <div class="onb-chips grid" role="radiogroup" aria-labelledby="ageL">${AGES.map(a => `
            <button class="onb-chip tall${P.age === a ? ' sel' : ''}" role="radio" aria-checked="${P.age === a}" data-age="${a}">${ageLabel(a)}</button>`).join('')}</div>
          <p class="onb-hint">${L('Akshar bade, awaaz dheemi rakhne ke liye', 'For bigger letters and a slower voice', 'ದೊಡ್ಡ ಅಕ್ಷರ ಮತ್ತು ನಿಧಾನ ಧ್ವನಿಗಾಗಿ')}</p>
          <div class="onb-micwrap"><button class="onb-mic lg" data-mic="name" aria-label="${L('Naam boliye', 'Say your name', 'ಹೆಸರು ಹೇಳಿ')}">${MIC}</button>
          <p class="onb-hint strong">${L("Boliye, jaise 'Mera naam Kamla hai'", "Say it, like 'My name is Kamla'", "ಹೇಳಿ, ಉದಾ. 'ನನ್ನ ಹೆಸರು ಕಮಲಾ'")}</p></div>`;
      } else {
        const h = P.helper;
        content = `<p class="onb-label" id="relL">${L('Woh aapke kaun hain?', 'Who are they to you?', 'ಅವರು ನಿಮಗೆ ಏನಾಗಬೇಕು?')}</p>
          <div class="onb-chips" role="radiogroup" aria-labelledby="relL">${RELATIONS.map(r => `
            <button class="onb-chip${h.relation === r ? ' sel' : ''}" role="radio" aria-checked="${h.relation === r}" data-rel="${r}">${relLabel(r)}</button>`).join('')}</div>
          <label class="onb-label" for="onbHName">${L('Unka naam', 'Their name', 'ಅವರ ಹೆಸರು')}</label>
          <div class="onb-field"><input id="onbHName" class="onb-input" placeholder="${L('Jaise: Rahul', 'Like: Rahul', 'ಉದಾ: ರಾಹುಲ್')}" value="${esc(h.name)}">
            <button class="onb-mic sm" data-mic="hname" aria-label="${L('Unka naam boliye', 'Say their name', 'ಅವರ ಹೆಸರು ಹೇಳಿ')}">${MIC}</button></div>
          <label class="onb-label" for="onbNum">${L('Unka WhatsApp number', 'Their WhatsApp number', 'ಅವರ WhatsApp ನಂಬರ್')}</label>
          <div class="onb-field"><span class="onb-cc">+91</span><input id="onbNum" class="onb-input num" inputmode="numeric" autocomplete="tel-national" maxlength="11" placeholder="98XXX XXXXX" value="${esc(pretty(h.number))}">
            <button class="onb-mic sm" data-mic="num" aria-label="${L('Number boliye', 'Say the number', 'ನಂಬರ್ ಹೇಳಿ')}">${MIC}</button></div>
          <p class="onb-info">${L("Order se pehle hum list WhatsApp pe taiyaar kar denge. Bhejne ke liye aap khud 'Send' dabayenge.", "Before an order we get the list ready on WhatsApp. You press 'Send' yourself to send it.", "ಆರ್ಡರ್ ಮೊದಲು ಪಟ್ಟಿಯನ್ನು WhatsApp ನಲ್ಲಿ ಸಿದ್ಧಪಡಿಸುತ್ತೇವೆ. ಕಳುಹಿಸಲು 'Send' ನೀವೇ ಒತ್ತುತ್ತೀರಿ.")}</p>`;
      }
      root.innerHTML = `
        <header class="onb-top">${top}<span class="onb-step">${L('Kadam', 'Step', 'ಹಂತ')} ${step} / 3</span></header>
        <div class="onb-progress" aria-hidden="true">${[1, 2, 3].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>
        <div class="onb-body">
          <div class="onb-row"><span class="onb-av" aria-hidden="true">${MIC}</span><p class="onb-say" aria-live="polite">${esc(sayText)}</p></div>
          ${content}
        </div>
        <footer class="onb-foot"><button class="onb-primary" data-next>${step === 3 ? START() : L('Aage badhein', 'Continue', 'ಮುಂದುವರಿಸಿ')}</button>
          ${step === 3 ? `<button class="onb-link" data-skip>${L('Abhi nahi, baad mein', 'Not now, later', 'ಈಗ ಬೇಡ, ನಂತರ')}</button>` : ''}</footer>`;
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
        if (r.error === 'no-speech' && tries < 1) return ask(L('Main sun rahi hoon. Aaram se boliye.', 'I am listening. Take your time.', 'ನಾನು ಕೇಳುತ್ತಿದ್ದೇನೆ. ನಿಧಾನವಾಗಿ ಹೇಳಿ.'), which, parse, readBack, g, tries + 1);
        bubble(r.error === 'no-speech' ? L('Jab tayyar hon, mic dabaiye. Ya dabakar chuniye.', 'When you are ready, tap the mic. Or tap to choose.', 'ಸಿದ್ಧವಾದಾಗ ಮೈಕ್ ಒತ್ತಿ. ಅಥವಾ ಒತ್ತಿ ಆರಿಸಿ.')
          : L('Mic nahi chal raha. Dabakar ya likhkar bhariye.', 'The mic is not working. Fill it in by tapping or typing.', 'ಮೈಕ್ ಕೆಲಸ ಮಾಡುತ್ತಿಲ್ಲ. ಒತ್ತಿ ಅಥವಾ ಬರೆದು ತುಂಬಿ.'));
        return null;
      }
      // names as they were said (not turned into Hinglish words); everything else reads both
      const v = parse(which === 'name' || which === 'hname' ? (r.raw || r.alts) : r.alts);
      if (v == null) {
        if (tries >= 2) { await talk(L('Koi baat nahi, aap dabakar ya likhkar bhi bhar sakte hain.', 'No problem, you can also fill it in by tapping or typing.', 'ಪರವಾಗಿಲ್ಲ, ಒತ್ತಿ ಅಥವಾ ಬರೆದೂ ತುಂಬಬಹುದು.'), g); return null; }
        return ask(L('Maaf kijiye, theek se samajh nahi paayi. Ek baar phir boliye.', 'Sorry, I did not quite understand. Please say it once more.', 'ಕ್ಷಮಿಸಿ, ಸರಿಯಾಗಿ ಅರ್ಥವಾಗಲಿಲ್ಲ. ಇನ್ನೊಮ್ಮೆ ಹೇಳಿ.'), which, parse, readBack, g, tries + 1);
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
        if (!(await talk(L('Haan ya nahi boliye.', 'Please say yes or no.', 'ಹೌದು ಅಥವಾ ಇಲ್ಲ ಎಂದು ಹೇಳಿ.'), g))) return null;
      }
      return null;
    }
    // Ask until a value is confirmed (or the person stops / taps something).
    async function askConfirmed(line, which, parse, readBack, apply, g) {
      for (let round = 0; round < 3; round++) {
        const v = await ask(round ? L('Theek hai, phir se boliye.', 'Okay, say it again.', 'ಸರಿ, ಮತ್ತೆ ಹೇಳಿ.') : line, which, parse, readBack, g);
        if (v == null || g !== gen) return null;
        apply(v);
        const rb = readBack ? readBack(v) : null;
        if (!rb) return v;
        const ok = await confirm(rb, g);
        if (ok === true) return v;
        if (ok === null) { // no clear "haan": keep it on screen to check, but do not move on by ourselves
          await talk(L('Theek lage to aage badhein dabaiye, warna mic dabakar phir boliye.', 'If it looks right, tap Continue, otherwise tap the mic and say it again.', 'ಸರಿ ಎನಿಸಿದರೆ ಮುಂದುವರಿಸಿ ಒತ್ತಿ, ಇಲ್ಲದಿದ್ದರೆ ಮೈಕ್ ಒತ್ತಿ ಮತ್ತೆ ಹೇಳಿ.'), g);
          return null;
        }
      }
      return null;
    }

    async function voiceStep(g) {
      if (step === 1) {
        const v = await askConfirmed(`${LINES()[1]} Hindi, Hinglish, English, ya Kannada?`, 'lang', parseLang,
          (l) => YOU_SAID(LANGS.find(x => x.id === l).say), (l) => { pickLang(l); renderKeep(); }, g);
        if (v && g === gen) next();
      } else if (step === 2) {
        const v = await askConfirmed(LINES()[2], 'name', parseName, YOU_SAID,
          (n) => { P.name = n; const i = $('#onbName'); if (i) i.value = n; }, g);
        if (!v || g !== gen) return;
        const a = await askConfirmed(L(`Dhanyavaad ${v} ji. Aapki umar kitni hai? Ye zaroori nahi hai, 'chhodo' bhi keh sakte hain.`, `Thank you, ${v}. How old are you? This is optional, you can also say 'skip'.`,
          `ಧನ್ಯವಾದ ${v} ಅವರೇ. ನಿಮ್ಮ ವಯಸ್ಸು ಎಷ್ಟು? ಇದು ಕಡ್ಡಾಯವಲ್ಲ, 'ಬೇಡ' ಎಂದೂ ಹೇಳಬಹುದು.`), 'name', parseAge,
          (x) => (x === 'skip' ? null : L(`${x} saal, sahi hai?`, `${ageLabel(x)} years, is that right?`, `${ageLabel(x)} ವರ್ಷ, ಸರಿಯೇ?`)), (x) => { P.age = x === 'skip' ? '' : x; renderKeep(); }, g);
        if (a && g === gen) next();
      } else {
        const rel = await askConfirmed(`${LINES()[3]} ${L('Woh aapke kaun hain? Beta, beti, pota, ya koi aur?', 'Who are they to you? Son, daughter, grandchild, or someone else?', 'ಅವರು ನಿಮಗೆ ಏನಾಗಬೇಕು? ಮಗ, ಮಗಳು, ಮೊಮ್ಮಗು, ಅಥವಾ ಬೇರೆ ಯಾರಾದರೂ?')}`, null, parseRelation, null,
          (r) => { P.helper.relation = r; renderKeep(); }, g);
        if (!rel || g !== gen) return;
        const nm = await askConfirmed(L('Unka naam kya hai?', 'What is their name?', 'ಅವರ ಹೆಸರೇನು?'), 'hname', parseName, YOU_SAID,
          (n) => { P.helper.name = n; const i = $('#onbHName'); if (i) i.value = n; }, g);
        if (!nm || g !== gen) return;
        await askNumber(g);
      }
    }
    async function askNumber(g, line = L('Unka WhatsApp number boliye. Ek ek ank bol sakte hain.', 'Please say their WhatsApp number. You can say one digit at a time.', 'ಅವರ WhatsApp ನಂಬರ್ ಹೇಳಿ. ಒಂದೊಂದೇ ಅಂಕಿ ಹೇಳಬಹುದು.')) {
      let have = '';
      for (let round = 0; round < 4 && g === gen; round++) {
        const v = await ask(round === 0 ? line : have ? L('Aage ke ank boliye.', 'Say the next digits.', 'ಮುಂದಿನ ಅಂಕಿಗಳನ್ನು ಹೇಳಿ.') : L('Phir se boliye.', 'Say it again.', 'ಮತ್ತೆ ಹೇಳಿ.'), 'num', parseDigits, null, g);
        if (v == null || g !== gen) return;
        have = (have + v).slice(0, 10);
        P.helper.number = have; const i = $('#onbNum'); if (i) i.value = pretty(have);
        if (have.length < 10) continue;
        const ok = await confirm(L(`Number hai: ${spaced(have)}. Sahi hai?`, `The number is: ${spaced(have)}. Is that right?`, `ನಂಬರ್: ${spaced(have)}. ಸರಿಯೇ?`), g);
        if (ok === false) { have = ''; P.helper.number = ''; if (i) i.value = ''; continue; }
        if (g === gen) await talk(L("Sab taiyaar. 'Shuru karein' dabaiye.", `All set. Tap '${START()}'.`, `ಎಲ್ಲಾ ಸಿದ್ಧ. '${START()}' ಒತ್ತಿ.`), g);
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
    function go(s) { stopVoice(); syncInputs(); step = s; sayText = LINES()[s]; render(); voiceStep(gen); }
    function next() {
      syncInputs();
      if (step === 3) {
        const d = P.helper.number;
        if (d && d.length !== 10) { stopVoice(); const g = gen; talk(L('Number mein 10 ank hone chahiye. Ek baar dekh lijiye.', 'The number should have 10 digits. Please check it once.', 'ನಂಬರ್‌ನಲ್ಲಿ 10 ಅಂಕಿಗಳಿರಬೇಕು. ಒಮ್ಮೆ ನೋಡಿ.'), g); $('#onbNum')?.focus(); return; }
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
      if (t.dataset.lang) { stopVoice(); pickLang(t.dataset.lang); if (step === 1) sayText = LINES()[1]; return renderKeep(); }
      if (t.dataset.age) { stopVoice(); P.age = P.age === t.dataset.age ? '' : t.dataset.age; return renderKeep(); }
      if (t.dataset.rel) { stopVoice(); P.helper.relation = t.dataset.rel; return renderKeep(); }
      if (t.hasAttribute('data-back')) return go(Math.max(1, step - 1));
      if (t.hasAttribute('data-next')) return next();
      if (t.hasAttribute('data-skip')) return finish(false);
      const m = t.dataset.mic;
      if (m) {
        stopVoice(); syncInputs();
        const g = gen;
        if (m === 'lang') return askConfirmed(L('Boliye, jaise Hindi.', 'Say it, like English.', 'ಹೇಳಿ, ಉದಾ. ಕನ್ನಡ.'), 'lang', parseLang, (l) => YOU_SAID(LANGS.find(x => x.id === l).say), (l) => { pickLang(l); renderKeep(); }, g).then(v => v && g === gen && next());
        if (m === 'name') return askConfirmed(L('Apna naam boliye.', 'Say your name.', 'ನಿಮ್ಮ ಹೆಸರು ಹೇಳಿ.'), 'name', parseName, YOU_SAID, (n) => { P.name = n; const i = $('#onbName'); if (i) i.value = n; }, g);
        if (m === 'hname') return askConfirmed(L('Unka naam boliye.', 'Say their name.', 'ಅವರ ಹೆಸರು ಹೇಳಿ.'), 'hname', parseName, YOU_SAID, (n) => { P.helper.name = n; const i = $('#onbHName'); if (i) i.value = n; }, g);
        if (m === 'num') return askNumber(g, L('Number boliye.', 'Say the number.', 'ನಂಬರ್ ಹೇಳಿ.'));
      }
    });
    root.addEventListener('input', (e) => {
      if (e.target.id === 'onbNum') { const d = e.target.value.replace(/\D/g, '').slice(0, 10); e.target.value = pretty(d); }
      if (e.target.matches('input')) stopVoice();
    });
    root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.target.blur(); } });

    render();
    if (started) voiceStep(gen);
    else bubble(`${LINES()[1]} ${L('(Sunne ke liye screen par kahin bhi dabaiye)', '(Tap anywhere on the screen to hear me)', '(ಕೇಳಲು ಸ್ಕ್ರೀನ್ ಮೇಲೆ ಎಲ್ಲಿಯಾದರೂ ಒತ್ತಿ)')}`);
  });
}
