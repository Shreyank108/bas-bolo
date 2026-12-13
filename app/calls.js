// Calling someone by voice: "Rahul ko video call karo", "बेटे को फोन लगाओ".
// Pure functions (tested): what kind of call, whom, and which phone contact that name means.
// Speech gives names in Devanagari ("राहुल") while contacts are saved in Roman ("Rahul"), so both are
// turned into a rough sound skeleton before comparing.

const CALL_WORDS = /video|vidio|वीडियो|call|kol|kall|कॉल|काल|phone|fone|फोन|फ़ोन|baat kara|बात करा|baat karni|बात करनी|baat karna|बात करना/i;
export const isCall = (alts) => alts.some(a => CALL_WORDS.test(String(a)));

const FILLER = new Set(('ko se call kol kall video vidio voice audio phone fone karo kar karke do de dena karni karna karne hai hain ' +
  'lagao laga lagana lagado milao mila milana baat karao kara karwa karwao mujhe mujhko meri mera mere please zara jara whatsapp ' +
  'watsapp par pe pr ek abhi jaldi chahiye chahta chahti hoon hu na ji unko usko inko ' +
  'my our to the a an please now me him her with can you i want make give dial ring talk speak nanna nanage avarige avanige maadi kare kaal ' +
  'को से कॉल काल वीडियो वॉइस ऑडियो फोन फ़ोन करो कर करके दो दे देना करनी करना करने है हैं लगाओ लगा लगाना मिलाओ मिला मिलाना बात कराओ ' +
  'करा करवाओ मुझे मुझको मेरी मेरा मेरे ज़रा जरा व्हाट्सएप व्हाट्सऐप पर पे एक अभी जल्दी चाहिए हूं हूँ ना जी उनको उसको इनको ಕರೆ ಮಾಡಿ ಮಾಡು ಮಾಡಬೇಕು ಫೋನ್ ವಿಡಿಯೋ ವೀಡಿಯೋ ಕಾಲ್ ನನ್ನ ನನಗೆ ಅವರಿಗೆ ದಯವಿಟ್ಟು ಈಗ ಜೊತೆ ಮಾತನಾಡಬೇಕು ವಾಟ್ಸಾಪ್').split(' '));

const RELATIONS = [
  ['Beta', /^(beta|bete|betey|son|बेटा|बेटे)$/i], ['Beti', /^(beti|bitiya|daughter|बेटी|बिटिया)$/i],
  ['Pota', /^(pota|pote|poti|nati|natin|grandson|granddaughter|पोता|पोते|पोती|नाती|नातिन)$/i],
  ['Bahu', /^(bahu|बहू)$/], ['Papa', /^(papa|pitaji|dad|daddy|father|पापा|पिताजी)$/i], ['Mummy', /^(mummy|mummy|maa|mammi|mom|mother|मम्मी|माँ|मां)$/i],
  ['Bhai', /^(bhai|bhaiya|brother|भाई|भैया)$/i], ['Behen', /^(behen|bahan|didi|sister|बहन|दीदी)$/i],
  // Kannada, as said (script) and as i18n.js writes it in Latin letters
  ['Pota', /^(mommaga\w*|ಮೊಮ್ಮಗ\S*)$/i], ['Beti', /^(magalu|magal[ai]ge|ಮಗಳು|ಮಗಳಿಗೆ)$/i], ['Beta', /^(maga|magane|magan[ai]ge|ಮಗ|ಮಗನೇ|ಮಗನಿಗೆ)$/i],
  ['Bahu', /^(sose|sosege|ಸೊಸೆ\S*)$/i], ['Papa', /^(appa|appage|appanige|ಅಪ್ಪ\S*)$/i], ['Mummy', /^(amma|ammage|ammanige|ಅಮ್ಮ\S*)$/i],
  ['Bhai', /^(anna|annage|tamma|tammanige|ಅಣ್ಣ\S*|ತಮ್ಮ\S*)$/i], ['Behen', /^(akka|akkage|tangi|tangige|ಅಕ್ಕ\S*|ತಂಗಿ\S*)$/i],
];

/** -> { kind: 'video'|'voice', name: 'राहुल'|null, relation: 'Beta'|null } */
export function parseCall(alts) {
  const all = alts.map(String);
  const kind = all.some(a => /video|vidio|वीडियो|ವಿಡಿಯ|ವೀಡಿಯ/i.test(a)) ? 'video' : 'voice';
  for (const a of all) {
    const words = a.replace(/[.,!?।]/g, ' ').split(/\s+/).filter(Boolean);
    let relation = null;
    const rest = [];
    for (const w of words) {
      const r = RELATIONS.find(([, re]) => re.test(w));
      if (r) { relation = relation || r[0]; continue; }
      if (!FILLER.has(w.toLowerCase())) rest.push(w);
    }
    const name = rest.length && rest.length <= 3 && !rest.some(w => /\d/.test(w)) ? rest.join(' ') : null;
    if (name || relation) return { kind, name, relation };
  }
  return { kind, name: null, relation: null };
}

/* ---------- names: Devanagari -> Roman, then a sound skeleton ---------- */
const CONS = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh',
  'ष': 'sh', 'स': 's', 'ह': 'h', 'ळ': 'l',
};
const NUKTA = { 'क': 'q', 'ज': 'z', 'फ': 'f', 'ड': 'r', 'ढ': 'rh', 'ग': 'g', 'ख': 'kh' };
const VOWELS = { 'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऋ': 'ri', 'ऑ': 'o' };
const MATRA = { 'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri', 'ॉ': 'o', 'ं': 'n', 'ँ': 'n', 'ः': 'h' };

export function toRoman(text) {
  const s = String(text || '').normalize('NFC');
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i], next = s[i + 1];
    if (CONS[c]) {
      let r = CONS[c];
      if (next === '़') { r = NUKTA[c] || r; i++; }
      const after = s[i + 1];
      out += r;
      if (after === '्') { i++; continue; }          // virama: no vowel
      if (MATRA[after] && !/[ंँः]/.test(after)) continue; // the matra comes next
      if (after && (CONS[after] || VOWELS[after] || /[ंँ]/.test(after))) out += 'a'; // inherent a (dropped at word end)
    } else if (VOWELS[c]) out += VOWELS[c];
    else if (MATRA[c]) out += MATRA[c];
    else if (c === '्' || c === '़') continue;
    else out += c;
  }
  return out.toLowerCase();
}

/** A rough sound skeleton: "Rahul", "राहुल" and "Raahul" all -> "rhl". */
export function nameKey(name) {
  let s = toRoman(name).toLowerCase().replace(/[^a-z ]/g, ' ').trim();
  s = s.replace(/chh|ch/g, 'c').replace(/ph/g, 'f').replace(/([kgjtdb])h/g, '$1').replace(/sh/g, 's')
    .replace(/w/g, 'v').replace(/z/g, 'j').replace(/q/g, 'k').replace(/ck/g, 'k').replace(/x/g, 'ks');
  return s.split(/\s+/).map(w => (w[0] || '') + w.slice(1).replace(/[aeiou]/g, '')).map(w => w.replace(/(.)\1+/g, '$1')).join(' ');
}

/**
 * Contacts whose name sounds like `said`. contacts: [{ name, number }].
 * Best first: whole name equal, then first name equal, then starts with.
 */
export function matchContacts(said, contacts) {
  const k = nameKey(said);
  if (!k) return [];
  const kw = k.split(' ');
  const scored = [];
  for (const c of contacts || []) {
    const ck = nameKey(c.name);
    if (!ck) continue;
    const cw = ck.split(' ');
    let score = 0;
    if (ck === k) score = 3;
    else if (cw[0] === kw[0] && kw.length === 1) score = 2;
    else if (kw.every((w, i) => cw[i] === w)) score = 2;
    else if (cw[0].startsWith(kw[0]) && kw[0].length >= 2) score = 1;
    if (score) scored.push({ ...c, score });
  }
  scored.sort((a, b) => b.score - a.score || a.name.length - b.name.length);
  // the same person saved twice with one number
  const seen = new Set();
  return scored.filter(c => { const d = String(c.number).replace(/\D/g, '').slice(-10); if (seen.has(d)) return false; seen.add(d); return true; });
}

/** "+91 98765 44321" -> "4321": we read the last digits back so the person can check. */
export const lastDigits = (number, n = 4) => String(number || '').replace(/\D/g, '').slice(-n);
