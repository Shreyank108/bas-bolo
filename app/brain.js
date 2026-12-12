// Bas Bolo — what the person means, in the shopping conversation.
// Pure functions, no network (tested in Node: tests/brain.test.js).
import { normalize, isBlocked, yesNo, ITEMS, parseOrder, findPerson, PEOPLE } from './nlu.js';
export { PEOPLE };

/* ---------------- sabzi: same item at three (made-up) shops, sample prices from nlu.js ---------------- */
export const SHOPS = [
  { id: 'jhatpat', name: 'Jhatpat', alias: ['jhatpat', 'jhat pat', 'झटपट'], eta: '10 minute', rating: 4.3 },
  { id: 'turant', name: 'Turant', alias: ['turant', 'तुरंत'], eta: '15 minute', rating: 4.1 },
  { id: 'pados', name: 'Pados ki Dukaan', alias: ['pados', 'padosi', 'kirana', 'local', 'पड़ोस', 'किराना'], eta: '30 minute', rating: 4.5 },
];
const SABZI_IDS = ['tomato', 'onion', 'potato', 'milk'];
export const SABZI_ITEMS = ITEMS.filter(i => SABZI_IDS.includes(i.id));
// the sabzi item (and quantity, if said) in a sentence: "dedh kilo tamatar" -> {item, qty: 1.5}
export function findItem(text) {
  const p = parseOrder(text);
  const line = p.lines.find(l => SABZI_IDS.includes(l.item.id));
  return line ? { item: line.item, qty: line.qty } : null;
}

/* ---------------- catalogue (made-up brands, demo prices) ---------------- */
export const CATALOG = [
  {
    id: 'sabzi', name: 'sabzi', plural: 'sabzi', emoji: '🥬', search: 'sabzi', shops: true,
    aliases: ['sabzi', 'sabji', 'sabziyan', 'sabjiyan', 'सब्ज़ी', 'सब्जी', 'सब्ज़ियाँ', ...SABZI_ITEMS.flatMap(i => i.aliases)],
    options: [],
  },
  {
    id: 'notebook', name: 'copy', plural: 'copies', emoji: '📓', search: 'notebook',
    aliases: ['notebook', 'note book', 'notebooks', 'copy', 'copi', 'kopi', 'kapi', 'copiyan', 'register', 'long book', 'longbook', 'कॉपी', 'कापी', 'कोपी', 'नोटबुक', 'नोट बुक', 'रजिस्टर'],
    options: [
      { id: 'lekhni100', brand: 'Lekhni', title: 'Lekhni Classic Notebook', pages: 100, gsm: 70, price: 50, rating: 4.6, reviews: 2140, cover: '#1F4E8C', paper: 'Mota kaagaz, syahi peeche nahi aati' },
      { id: 'sahyadri200', brand: 'Sahyadri', title: 'Sahyadri Long Book', pages: 200, gsm: 52, price: 55, rating: 3.9, reviews: 860, cover: '#B23A2E', paper: 'Zyada page, par kaagaz patla' },
      { id: 'akshar160', brand: 'Akshar', title: 'Akshar Spiral Notebook', pages: 160, gsm: 60, price: 85, rating: 4.3, reviews: 1210, cover: '#2E7D5B', paper: 'Spiral, page aasaani se mudte hain' },
      { id: 'saral72', brand: 'Saral', title: 'Saral School Copy', pages: 72, gsm: 55, price: 25, rating: 4.0, reviews: 540, cover: '#7A4FB5', paper: 'Halki aur sasti' },
    ],
  },
  {
    id: 'pen', name: 'pen', plural: 'pen', emoji: '🖊️', search: 'pen',
    aliases: ['pen', 'pens', 'ball pen', 'gel pen', 'kalam', 'पेन', 'कलम'],
    options: [
      { id: 'likho5', brand: 'Likho', title: 'Likho Gel Pen (5 ka pack)', count: 5, price: 50, rating: 4.5, reviews: 1830, cover: '#1F4E8C', paper: 'Chikna likhta hai, syahi nahi failti' },
      { id: 'rekha10', brand: 'Rekha', title: 'Rekha Ball Pen (10 ka pack)', count: 10, price: 60, rating: 3.8, reviews: 640, cover: '#B23A2E', paper: 'Zyada pen, par jaldi ruk jaate hain' },
      { id: 'sulekh2', brand: 'Sulekh', title: 'Sulekh Fountain Pen (2 ka pack)', count: 2, price: 120, rating: 4.4, reviews: 410, cover: '#2E7D5B', paper: 'Sundar likhawat ke liye' },
    ],
  },
  {
    id: 'tea', name: 'chai patti', plural: 'chai patti', emoji: '🍵', search: 'chai patti',
    aliases: ['chai patti', 'chaipatti', 'chai ki patti', 'tea', 'chai', 'चाय पत्ती', 'चायपत्ती', 'चाय'],
    options: [
      { id: 'assam250', brand: 'Assam Gold', title: 'Assam Gold Chai Patti 250g', grams: 250, price: 120, rating: 4.5, reviews: 3200, cover: '#7A3E12', paper: 'Gaadha rang, tez swaad' },
      { id: 'chuski250', brand: 'Chuski', title: 'Chuski Chai Patti 250g', grams: 250, price: 95, rating: 4.0, reviews: 1500, cover: '#C26A1B', paper: 'Halki, roz ke liye' },
    ],
  },
];
export const CATEGORY_BY_ID = Object.fromEntries(CATALOG.map(c => [c.id, c]));

// how we name an option out loud: "Lekhni ki 100 page wali"
export function optionName(cat, o) {
  if (o.pages) return `${o.brand} ki ${o.pages} page wali`;
  if (o.count) return `${o.brand} ka ${o.count} pen wala pack`;
  if (o.grams) return `${o.brand} ki ${o.grams} gram wali`;
  return o.brand;
}
export const quality = (o) => o.rating * 10 + (o.gsm || 0) / 10;
export const bestOf = (opts) => opts.reduce((a, b) => (quality(b) > quality(a) ? b : a));

/* ---------------- helpers ---------------- */
const toks = (t) => (t ? t.split(' ') : []);
const has = (norm, phrase) => (' ' + norm + ' ').includes(' ' + normalize(phrase) + ' ');
const any = (norm, list) => list.some(p => has(norm, p));
const stem = (norm, list) => toks(norm).some(t => list.some(p => t.startsWith(normalize(p))));

export function findCategory(text) {
  const n = normalize(text);
  let best = null;
  for (const c of CATALOG) for (const a of c.aliases) {
    if (has(n, a) && (!best || normalize(a).length > best.len)) best = { cat: c, len: normalize(a).length };
  }
  return best ? best.cat : null;
}

/* ---------------- budget: "50-60 rs ki", "100 tak", "pachaas ki" ---------------- */
const NUM = {
  das: 10, dus: 10, bees: 20, tees: 30, chalis: 40, chaalis: 40, pachas: 50, pachaas: 50, pachchis: 25, pachees: 25,
  sattar: 70, assi: 80, nabbe: 90, sau: 100, 'ek sau': 100, 'डेढ़ सौ': 150, 'दस': 10, 'बीस': 20, 'पच्चीस': 25, 'तीस': 30,
  'चालीस': 40, 'पचास': 50, 'साठ': 60, 'सत्तर': 70, 'अस्सी': 80, 'नब्बे': 90, 'सौ': 100,
};
const NUM_N = Object.fromEntries(Object.entries(NUM).map(([k, v]) => [normalize(k), v]));
function numbersIn(text) {
  const t = toks(normalize(text).replace(/(\d)(rs|rupay\w*|rupe\w*)\b/g, '$1 rs'));
  const out = [];
  t.forEach((w, i) => {
    if (/^\d+(\.\d+)?$/.test(w)) out.push(parseFloat(w));
    else if (w in NUM_N) out.push(NUM_N[w]);
    // "saath" is 60 only next to another number ("pachaas saath"), otherwise it means "with"
    else if ((w === 'saath' || w === 'sath') && (/^\d+$/.test(t[i - 1] || '') || (t[i - 1] in NUM_N))) out.push(60);
  });
  return out;
}
export function parseBudget(text) {
  const n = normalize(text);
  if (any(n, ['koi bhi', 'kitni bhi', 'kitna bhi', 'pata nahi', 'kuch bhi', 'jo bhi', 'कोई भी', 'पता नहीं'])) return { any: true };
  if (any(n, ['sasti', 'sasta', 'sabse sasti', 'kam wali', 'सस्ती', 'सस्ता'])) return { cheap: true };
  const nums = numbersIn(text).filter(x => x >= 5 && x <= 100000);
  if (!nums.length) return null;
  if (nums.length >= 2) return { min: Math.min(nums[0], nums[1]), max: Math.max(nums[0], nums[1]) };
  const x = nums[0];
  if (any(n, ['tak', 'se kam', 'under', 'andar', 'तक', 'से कम'])) return { max: x };
  return { min: Math.round(x * 0.8), max: Math.round(x * 1.2) };
}
export function withinBudget(cat, budget) {
  const opts = cat.options;
  if (!budget || budget.any) return [...opts].sort((a, b) => quality(b) - quality(a)).slice(0, 2);
  if (budget.cheap) return [...opts].sort((a, b) => a.price - b.price).slice(0, 2);
  const lo = (budget.min ?? 0) - 5, hi = (budget.max ?? Infinity) + 5;
  const fit = opts.filter(o => o.price >= lo && o.price <= hi).sort((a, b) => a.price - b.price);
  if (fit.length) return fit.slice(0, 3);
  const mid = budget.max ?? budget.min; // nothing fits: the two closest
  return [...opts].sort((a, b) => Math.abs(a.price - mid) - Math.abs(b.price - mid)).slice(0, 2);
}

/* ---------------- picking one of the shown options ---------------- */
const ORD = [['pehli', 'pehla', 'pehle', 'pahli', 'pahla', 'first', 'ek number', 'पहली', 'पहला', 'पहले'], ['doosri', 'dusri', 'doosra', 'dusra', 'second', 'doosre', 'dusre', 'दूसरी', 'दूसरा', 'दूसरे'], ['teesri', 'tisri', 'teesra', 'tisra', 'teesre', 'tisre', 'third', 'तीसरी', 'तीसरा', 'तीसरे']];
export function pickOption(text, options) {
  const n = normalize(text);
  const hits = new Set();
  ORD.forEach((words, i) => { if (options[i] && any(n, words)) hits.add(options[i]); });
  if (any(n, ['aakhri', 'last', 'आखिरी'])) hits.add(options[options.length - 1]);
  for (const o of options) if (has(n, o.brand) || (o.alias || []).some(a => has(n, a))) hits.add(o);
  for (const x of numbersIn(text)) {
    const byPrice = options.filter(o => o.price === x);
    const byAmount = options.filter(o => o.pages === x || o.count === x || o.grams === x);
    (byPrice.length ? byPrice : byAmount).forEach(o => hits.add(o));
  }
  if (!hits.size) {
    if (stem(n, ['sasti', 'sasta', 'सस्ती'])) hits.add(options.reduce((a, b) => (b.price < a.price ? b : a)));
    else if (any(n, ['zyada page', 'jyada page', 'zyada wali', 'mehngi', 'ज़्यादा पेज'])) hits.add(options.reduce((a, b) => ((b.pages || b.count || b.price) > (a.pages || a.count || a.price) ? b : a)));
    else if (stem(n, ['achhi', 'acchi', 'achchi', 'badhiya', 'behtar', 'quality', 'अच्छी', 'बढ़िया'])) hits.add(bestOf(options));
  }
  return hits.size === 1 ? [...hits][0] : null;
}

/* ---------------- the main reader ---------------- */
const REPEAT = ['samajh nahi', 'samajh nhi', 'samjh nahi', 'samajh na', 'samjha nahi', 'samjhi nahi', 'samajh me nahi', 'samajh nahi aa', 'phir se', 'fir se', 'dobara batao', 'dobara bolo', 'kya bola', 'kya kaha', 'repeat', 'समझ नहीं', 'समझ में नहीं', 'फिर से', 'दोबारा बताओ', 'क्या बोला'];
const WHERE = ['kahan hai', 'kaha hai', 'kahan dabana', 'kaha dabana', 'kidhar', 'nahi dikh', 'nahi mil', 'dikh nahi', 'mil nahi', 'कहाँ है', 'कहां है', 'नहीं दिख', 'कहां दबाना'];
const SHOW = ['mujhe dikhao', 'dikhao', 'dikha do', 'dikhaiye', 'मुझे दिखाओ', 'दिखाओ', 'दिखा दो'];
const PICTURE = ['tasveer', 'tasvir', 'photo', 'foto', 'picture', 'image', 'तस्वीर', 'फोटो'];
const PAUSE = ['ruko', 'ruk jao', 'ek minute', 'thoda ruko', 'रुको', 'रुक जाओ'];
const BACK = ['wapas', 'vapas', 'peeche', 'piche', 'वापस', 'पीछे'];
const QUIT = ['rehne do', 'rahne do', 'nahi chahiye', 'cancel', 'band karo', 'रहने दो', 'नहीं चाहिए'];
const SECRET = ['pin', 'otp', 'password', 'cvv', 'पिन', 'ओटीपी', 'पासवर्ड'];
const FRUSTRATION = ['bekaar', 'bekar', 'bakwas', 'bakwaas', 'pagal', 'pareshan', 'bewakoof', 'stupid', 'useless', 'बेकार', 'बकवास', 'परेशान'];
const QUALITY = ['quality', 'kwality', 'kawality', 'achhi', 'acchi', 'achchi', 'badhiya', 'behtar', 'better', 'mazboot', 'kaagaz', 'kagaz', 'paper', 'tikau', 'farak', 'fark', 'difference', 'antar', 'salah', 'suggest', 'kaun si', 'kaunsi', 'kaun sa', 'kaunsa', 'क्वालिटी', 'अच्छी', 'बढ़िया', 'बेहतर', 'कागज़', 'कागज', 'फर्क', 'सलाह', 'कौन सी', 'कौनसी'];
const CHOOSE = ['book', 'order', 'mangwa', 'mangana', 'mangani', 'lena', 'le lo', 'le lunga', 'le lungi', 'lunga', 'lungi', 'karna hai', 'kar do', 'wali do', 'final', 'pakka', 'wahi wali', 'yahi wali', 'बुक', 'ऑर्डर', 'मंगवा', 'लेना', 'ले लो', 'करना है'];
const HOW = ['kaise', 'kese', 'kaise karein', 'kaise karu', 'kaise kare', 'sikhao', 'guide', 'batao kaise', 'कैसे'];
const CONFIRMQ = ['ye wala', 'yeh wala', 'yahi', 'yehi', 'ye na', 'yeh na', 'wala na', 'wali na', 'isi', 'is par', 'ispe', 'is pe', 'yahan', 'wahi na', 'ye hai', 'ye button', 'यही', 'ये वाला', 'यह वाला', 'इस पर', 'वाला ना'];
const DID = ['kar diya', 'kiya', 'kar liya', 'daba diya', 'dabaya', 'dab gaya', 'ho gaya', 'click kiya', 'kar di', 'dabaa diya', 'कर दिया', 'किया', 'दबा दिया', 'हो गया'];
const WANT = ['chahiye', 'mangwa', 'mangwana', 'mangwani', 'mangana', 'kharid', 'lena', 'leni', 'order', 'चाहिए', 'मंगवा', 'खरीद', 'लेना'];
const CALL = ['call karo', 'call kar do', 'call lagao', 'call milao', 'phone karo', 'phone kar do', 'phone milao', 'phone lagao', 'कॉल करो', 'कॉल लगाओ', 'फोन करो', 'फोन लगाओ', 'फ़ोन लगाओ', 'फोन मिलाओ', 'video call', 'videocall', 'video kol', 'vidio call', 'video call karni', 'call karni', 'call karna', 'call lagao', 'call laga do', 'phone lagao', 'phone karna', 'phone karni', 'baat karni', 'baat karna', 'baat karao', 'baat kara do', 'वीडियो कॉल', 'वीडियो काल', 'कॉल करनी', 'कॉल करना', 'फोन लगाओ', 'बात करनी', 'बात करना', 'बात कराओ'];
const DO_IT = ['aap hi', 'aap khud', 'tum hi', 'aap kar do', 'khud kar do', 'आप ही', 'आप खुद'];

/**
 * Read what the person said, given where we are in the conversation.
 * stage: 'ask' | 'budget' | 'options' | 'confirm' | 'guide' | 'done'
 * ctx:   { options: [...] } for the options stage
 */
/* ---------------- several things in one sentence, in the order said ---------------- */
// "copy aur doodh chahiye" -> [copy, doodh]. Calls are handled separately.
export function findWants(text) {
  const toks = normalize(text).split(' ');
  const posOf = (aliases) => {
    let best = -1;
    for (const alias of aliases) {
      const a = normalize(alias).split(' ');
      for (let i = 0; i + a.length <= toks.length; i++) {
        if (a.every((w, k) => toks[i + k] === w)) { if (best < 0 || i < best) best = i; break; }
      }
    }
    return best;
  };
  const out = [];
  for (const c of CATALOG) {
    if (c.shops) continue;
    const p = posOf(c.aliases);
    if (p >= 0) out.push({ kind: 'cat', cat: c, pos: p });
  }
  for (const l of parseOrder(text).lines.filter(l => SABZI_IDS.includes(l.item.id))) {
    out.push({ kind: 'sabzi', item: l.item, qty: l.qty, pos: Math.max(0, posOf(l.item.aliases)) });
  }
  return out.sort((a, b) => a.pos - b.pos);
}
const ONLY = ['bas', 'sirf', 'only', 'sirf yahi', 'बस', 'सिर्फ', 'सिर्फ़'];
const ALSO = ['bhi', 'aur bhi', 'saath mein', 'भी'];

// The reading of one sentence, plus what it asks for (wants) and how:
// quit ("copy nahi chahiye"), negated ("nahi, ..."), only ("doodh bas"), also ("doodh bhi").
export function interpret(alternatives, stage, ctx = {}) {
  const u = interpretCore(alternatives, stage, ctx);
  if (['blocked', 'secret', 'empty'].includes(u.type)) return u;
  const alts = (alternatives || []).map(a => String(a || '')).filter(a => a.trim());
  const norms = alts.map(normalize);
  u.wants = alts.map(findWants).find(w => w.length) || [];
  u.quit = norms.some(x => any(x, QUIT));
  u.negated = yesNo(alts) === 'no';
  u.only = norms.some(x => any(x, ONLY));
  u.also = norms.some(x => any(x, ALSO));
  return u;
}

function interpretCore(alternatives, stage, ctx = {}) {
  const alts = (alternatives || []).map(a => String(a || '')).filter(a => a.trim());
  if (!alts.length) return { type: 'empty' };
  if (alts.some(isBlocked)) return { type: 'blocked' };
  const norms = alts.map(normalize);
  const n = norms[0];
  const anyAlt = (list) => norms.some(x => any(x, list));
  const stemAlt = (list) => norms.some(x => stem(x, list));

  if (norms.some(x => any(x, SECRET))) return { type: 'secret' };
  if (anyAlt(PAUSE)) return { type: 'pause' };
  if (anyAlt(REPEAT)) return { type: 'repeat' };
  if (stemAlt(FRUSTRATION)) return { type: 'frustration' };

  if (stage === 'guide') {
    if (anyAlt(WHERE)) return { type: 'stuck' };
    if (anyAlt(SHOW) && !anyAlt(PICTURE)) return { type: 'show' };
    if (anyAlt(BACK)) return { type: 'back' };
    if (anyAlt(DO_IT)) return { type: 'doIt' };
    if (anyAlt(CONFIRMQ)) return { type: 'confirmQ' };
    if (anyAlt(DID)) return { type: 'did' };
    const yn = yesNo(alts);
    if (yn) return { type: yn };
    return { type: 'unknown' };
  }

  // a video call, from anywhere outside the guide ("pote ko video call karni hai")
  if (anyAlt(CALL)) return { type: 'call', person: findPerson(alts) };
  if (stage === 'who') { const p = findPerson(alts); if (p) return { type: 'call', person: p }; }

  if (anyAlt(QUIT)) return { type: 'quit' };
  if (anyAlt(BACK)) return { type: 'back' };

  if (stage === 'qty') {
    for (const a of alts) {
      const p = parseOrder(a);
      const line = p.lines.find(l => l.qty);
      if (line) return { type: 'want', category: CATEGORY_BY_ID.sabzi, item: line.item, qty: line.qty };
      if (p.loneQty) return { type: 'qty', loneQty: p.loneQty };
    }
    if (alts.some(a => /^\s*(do|दो)\b/i.test(a))) return { type: 'qty', loneQty: { n: 2, unit: null } };
  }

  const cat = alts.map(findCategory).find(Boolean);
  if (cat?.id === 'sabzi' && stage !== 'options') {
    const found = alts.map(findItem).find(Boolean);
    return { type: 'want', category: cat, item: found?.item || null, qty: found?.qty || null };
  }
  const budget = alts.map(parseBudget).find(Boolean);

  if (stage === 'options' && ctx.options?.length) {
    const wantsHow = anyAlt(HOW);
    const chooses = stemAlt(CHOOSE) || wantsHow;
    const picked = alts.map(a => pickOption(a, ctx.options)).find(Boolean) || null;
    const asksQuality = stemAlt(QUALITY) || anyAlt(QUALITY);
    if (anyAlt(PICTURE)) return { type: 'pictures', option: picked };
    if (asksQuality && !chooses) return { type: 'askQuality', option: picked };
    if (picked) return { type: 'choose', option: picked, how: wantsHow || chooses };
    if (wantsHow) return { type: 'how' };
    if (cat && cat.id !== ctx.category) return { type: 'want', category: cat, budget };
    if (budget && !budget.any) return { type: 'budget', budget };
    const yn = yesNo(alts);
    if (yn) return { type: yn };
    return { type: 'unknown' };
  }

  if (stage === 'confirm') {
    const yn = yesNo(alts);
    if (anyAlt(HOW) || stemAlt(CHOOSE)) return { type: 'yes' };
    if (yn) return { type: yn };
  }

  if (cat) return { type: 'want', category: cat, budget };
  if (stage === 'budget' && budget) return { type: 'budget', budget };
  if (stemAlt(WANT)) return { type: 'unknownProduct' };
  const yn = yesNo(alts);
  if (yn) return { type: yn };
  return { type: 'unknown' };
}
