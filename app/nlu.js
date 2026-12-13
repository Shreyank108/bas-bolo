// Bas Bolo — Hinglish / Devanagari understanding. No network, no API keys.
// Pure functions so they can be tested in Node (see tests/nlu.test.js).

export const STORES = ['Zepto', 'Blinkit', 'Local Store'];

// prices are for 1 unit, in rupees, order = STORES
export const ITEMS = [
  { id: 'tomato', name: 'tamatar', emoji: '🍅', unit: 'kilo', kind: 'weight', prices: [20, 24, 26],
    aliases: ['tamatar', 'tamaatar', 'tamater', 'tomato', 'tomatoes', 'tomatar', 'टमाटर', 'टोमेटो'] },
  { id: 'onion', name: 'pyaaz', emoji: '🧅', unit: 'kilo', kind: 'weight', prices: [32, 30, 35],
    aliases: ['pyaaz', 'pyaz', 'piyaz', 'piyaaz', 'pyaj', 'piyaj', 'kanda', 'onion', 'onions', 'प्याज़', 'प्याज', 'पियाज', 'कांदा'] },
  { id: 'potato', name: 'aalu', emoji: '🥔', unit: 'kilo', kind: 'weight', prices: [27, 25, 22],
    aliases: ['aalu', 'aloo', 'alu', 'aaloo', 'potato', 'potatoes', 'batata', 'आलू', 'आलु', 'बटाटा'] },
  { id: 'milk', name: 'doodh', emoji: '🥛', unit: 'litre', kind: 'volume', prices: [66, 64, 62],
    aliases: ['doodh', 'dudh', 'dood', 'milk', 'दूध', 'दुध'] },
  { id: 'bread', name: 'bread', emoji: '🍞', unit: 'packet', kind: 'count', prices: [40, 42, 45],
    aliases: ['bread', 'bred', 'double roti', 'doubleroti', 'pav roti', 'ब्रेड', 'डबल रोटी'] },
  { id: 'agarbatti', name: 'agarbatti', emoji: '🪔', unit: 'packet', kind: 'count', prices: [55, 50, 45],
    aliases: ['agarbatti', 'agarbatti', 'agarbati', 'agarbattiyan', 'agar batti', 'incense', 'अगरबत्ती', 'अगरबत्तियां', 'अगरबती'] },
  { id: 'diya', name: 'diye', emoji: '🕯️', unit: 'set', kind: 'count', prices: [65, 60, 50], note: '12 diye',
    aliases: ['diya', 'diye', 'diyas', 'deeya', 'deeye', 'deepak', 'दिया', 'दिये', 'दीये', 'दीया', 'दीपक'] },
  { id: 'kapoor', name: 'kapoor', emoji: '🧴', unit: 'dibba', kind: 'grams', grams: 50, prices: [70, 75, 80], note: '50 gram',
    aliases: ['kapoor', 'kapur', 'kafur', 'camphor', 'कपूर', 'कर्पूर'] },
];
export const ITEM_BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));

const NUM_WORDS = {
  ek: 1, ik: 1, one: 1, 'एक': 1,
  do: 2, two: 2, 'दो': 2,
  teen: 3, tin: 3, three: 3, 'तीन': 3,
  char: 4, chaar: 4, four: 4, 'चार': 4,
  paanch: 5, panch: 5, five: 5, 'पांच': 5, 'पाँच': 5,
  chhe: 6, che: 6, chhah: 6, six: 6, 'छह': 6, 'छः': 6, 'छे': 6,
  saat: 7, seven: 7, 'सात': 7,
  aath: 8, eight: 8, 'आठ': 8,
  nau: 9, nine: 9, 'नौ': 9,
  das: 10, dus: 10, ten: 10, 'दस': 10,
  aadha: 0.5, adha: 0.5, aadhi: 0.5, adhi: 0.5, half: 0.5, 'आधा': 0.5, 'आधी': 0.5,
  dedh: 1.5, dhedh: 1.5, derh: 1.5, 'डेढ़': 1.5, 'डेढ': 1.5,
  dhai: 2.5, dhaai: 2.5, dhayi: 2.5, 'ढाई': 2.5,
  paav: 0.25, pav: 0.25, pao: 0.25, quarter: 0.25, 'पाव': 0.25,
  pauna: 0.75, 'पौना': 0.75,
  sava: 1.25, sawa: 1.25, 'सवा': 1.25,
};
const HUNDRED = new Set(['sau', 'so', 'hundred', 'सौ']);
const UNIT_WORDS = {
  gram: 'g', grams: 'g', gm: 'g', g: 'g', gms: 'g', 'ग्राम': 'g',
  kilo: 'kg', kg: 'kg', kilogram: 'kg', kgs: 'kg', 'किलो': 'kg',
  ml: 'g', litre: 'l', liter: 'l', litres: 'l', liters: 'l', ltr: 'l', l: 'l', 'लीटर': 'l',
  packet: 'n', packets: 'n', pack: 'n', packs: 'n', paket: 'n', dibba: 'n', dibbe: 'n', dabba: 'n', set: 'n', piece: 'n', pcs: 'n', 'पैकेट': 'n', 'डिब्बा': 'n',
};

// order matters: checked top to bottom, before yes/no
const COMMANDS = [
  ['repeat', ['samajh nahi', 'samajh nhi', 'samjh nahi', 'samjha nahi', 'samjhi nahi', 'samajh me nahi', 'phir se', 'fir se', 'firse', 'phirse', 'dobara batao', 'dobara bolo', 'kya bola', 'kya kaha', 'repeat', 'समझ नहीं', 'समझ में नहीं', 'फिर से', 'दोबारा बताओ', 'क्या बोला']],
  ['show', ['mujhe dikhao', 'dikhao', 'dikha do', 'dikhaiye', 'kahan dabana', 'kaha dabana', 'कहां दबाना', 'दिखाओ', 'दिखा दो']],
  ['pause', ['ruko', 'ruk jao', 'ruk ja', 'ek minute', 'thoda ruko', 'ruk', 'रुको', 'रुक जाओ', 'एक मिनट']],
  ['back', ['wapas', 'vapas', 'waapas', 'peeche', 'piche', 'pichhe', 'वापस', 'पीछे']],
  ['reorder', ['wahi order', 'vahi order', 'wohi order', 'pichla order', 'purana order', 'same order', 'wahi saaman', 'वही ऑर्डर', 'वही आर्डर', 'पिछला ऑर्डर']],
  ['sendFamily', ['beta ko bhej', 'bete ko bhej', 'beti ko bhej', 'bahu ko bhej', 'whatsapp', 'ghar wale ko bhej', 'बेटे को भेज', 'बेटी को भेज', 'बेटा को भेज']],
  ['videoCall', ['video call', 'videocall', 'video kol', 'pote se baat', 'pota se baat', 'baat karni', 'baat karna', 'call karna', 'call karni', 'वीडियो कॉल', 'बात करनी', 'बात करना']],
];

const YES = ['haan ji', 'han ji', 'ji haan', 'theek hai', 'thik hai', 'thik ba', 'theek ba', 'sahi hai', 'haan', 'haa', 'han', 'ha', 'hanji', 'haanji', 'ji', 'jee', 'sahi', 'bilkul', 'ok', 'okay', 'yes', 'yeah', 'chalo', 'kholo', 'khol do', 'kar do', 'हाँ', 'हां', 'हा', 'जी', 'ठीक है', 'सही', 'बिल्कुल', 'ओके'];
const NO = ['ji nahi', 'nahi', 'nahin', 'nhi', 'nai', 'na', 'naa', 'no', 'konya', 'kona', 'mat', 'galat', 'nope', 'नहीं', 'नही', 'ना', 'गलत', 'मत'];
const ENOUGH = ['bas', 'itna hi', 'itna hai', 'bas itna', 'aur nahi', 'aur kuch nahi', 'kuch nahi', 'nahi bas', 'बस', 'इतना ही', 'और कुछ नहीं'];

const GROCERY = ['sabzi', 'sabji', 'saaman', 'saman', 'samaan', 'kirana', 'kharid', 'mangwa', 'mangana', 'order', 'grocery', 'ration', 'puja ka', 'pooja', 'सब्ज़ी', 'सब्जी', 'सामान', 'खरीद', 'मंगवा', 'किराना'];

const OUT_OF_SCOPE = ['ticket', 'train', 'flight', 'bijli', 'bill', 'recharge', 'doctor', 'daktar', 'appointment', 'dawai', 'dawa', 'medicine', 'bank', 'loan', 'paise bhej', 'paisa bhej', 'money', 'movie', 'film', 'gaana', 'gana', 'song', 'mausam', 'weather', 'news', 'khabar', 'cricket', 'pension', 'aadhaar', 'aadhar', 'टिकट', 'बिजली', 'डॉक्टर', 'दवाई', 'बैंक', 'गाना'];
const SECRET = ['pin', 'otp', 'password', 'cvv', 'पिन', 'ओटीपी', 'पासवर्ड'];

// Small blocklist, checked BEFORE item matching so these are never "corrected" into an item.
// Words are never repeated back to the user.
const BLOCK = ['chutiya', 'chutiye', 'chutia', 'madarchod', 'maderchod', 'mc', 'bhenchod', 'behenchod', 'bhencho', 'bc', 'bsdk', 'bhosdike', 'bhosdi', 'gandu', 'gaandu', 'harami', 'haraami', 'randi', 'lund', 'loda', 'lauda', 'chut', 'kamina', 'kamine', 'saala', 'saali', 'kutta', 'kutte', 'kutiya', 'fuck', 'fucking', 'shit', 'bitch', 'bastard', 'asshole', 'sex', 'sexy', 'porn', 'nude', 'चूतिया', 'मादरचोद', 'भेनचोद', 'बहनचोद', 'गांडू', 'हरामी', 'रंडी', 'लंड', 'कमीना', 'साला', 'कुत्ता', 'कुत्ते', 'कुतिया', 'सेक्स'];
const FRUSTRATION = ['bekaar', 'bekar', 'bakwas', 'bakwaas', 'pagal', 'gussa', 'pareshan', 'tang', 'bewakoof', 'bevkoof', 'stupid', 'useless', 'idiot', 'kuch nahi hota', 'kuch samajh nahi', 'chhodo', 'chodo', 'बेकार', 'बकवास', 'पागल', 'गुस्सा', 'परेशान', 'बेवकूफ', 'छोड़ो'];

const DEV_DIGITS = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9' };

export function normalize(text) {
  return String(text || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/\u093C/g, '') // nukta: ढ़ = ढ, ज़ = ज (Chrome sends both forms)
    .replace(/[०-९]/g, d => DEV_DIGITS[d])
    .replace(/(\d)\s*(kg|g|gm|l|ltr)\b/g, '$1 $2')
    .replace(/[^\p{L}\p{M}\p{N}.\s]/gu, ' ')
    .replace(/\.(?!\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
const tokens = t => (t ? t.split(' ') : []);
const normKeys = obj => Object.fromEntries(Object.entries(obj).map(([k, v]) => [normalize(k), v]));

// phrase match on token boundaries
function hasPhrase(norm, phrase) {
  phrase = normalize(phrase);
  return (' ' + norm + ' ').includes(' ' + phrase + ' ');
}
function anyPhrase(norm, list) {
  return list.find(p => hasPhrase(norm, p)) || null;
}
// phrase whose last word may be a stem: "beta ko bhej" matches "beta ko bhejo"
function hasStemPhrase(norm, phrase) {
  phrase = normalize(phrase);
  const toks = tokens(norm), parts = phrase.split(' ');
  for (let i = 0; i + parts.length <= toks.length; i++) {
    if (parts.every((p, k) => k === parts.length - 1 ? toks[i + k].startsWith(p) : toks[i + k] === p)) return true;
  }
  return false;
}
// prefix match for stems like "kharid" -> "kharidna"
function anyStem(norm, list) {
  const toks = tokens(norm);
  return list.find(p => p.includes(' ') ? hasPhrase(norm, p) : toks.some(t => t.startsWith(normalize(p)))) || null;
}

const NUMS = normKeys(NUM_WORDS);
const UNITS = normKeys(UNIT_WORDS);
const HUNDREDS = new Set([...HUNDRED].map(normalize));

const ALIAS_INDEX = [];
for (const item of ITEMS) for (const raw of item.aliases) { const a = normalize(raw); ALIAS_INDEX.push({ alias: a, item, words: a.split(' ').length }); }
ALIAS_INDEX.sort((a, b) => b.words - a.words);

// Find items with their token positions. Multi-word aliases first.
function findItems(toks) {
  const used = new Array(toks.length).fill(false);
  const found = [];
  for (const { alias, item, words } of ALIAS_INDEX) {
    const parts = alias.split(' ');
    for (let i = 0; i + words <= toks.length; i++) {
      if (used.slice(i, i + words).some(Boolean)) continue;
      if (parts.every((p, k) => toks[i + k] === p)) {
        // "diya" is also the verb "gave" ("kar diya", "de diya")
        if (item.id === 'diya' && ['kar', 'de', 'le', 'ne', 'maine', 'dila', 'bata', 'कर', 'दे', 'ने'].includes(toks[i - 1])) continue;
        for (let k = 0; k < words; k++) used[i + k] = true;
        found.push({ item, pos: i });
      }
    }
  }
  found.sort((a, b) => a.pos - b.pos);
  // same item twice in a row ("tamatar tamatar") counts once
  return found.filter((f, i) => i === 0 || f.item !== found[i - 1].item);
}

// Find quantity phrases: [number] [sau] [unit]
function findQuantities(toks, itemPositions) {
  const qtys = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    let n = null;
    if (/^\d+(\.\d+)?$/.test(t)) n = parseFloat(t);
    else if (t in NUMS) n = NUMS[t];
    if (n === null) continue;
    let j = i + 1;
    if (HUNDREDS.has(toks[j])) { n *= 100; j++; }
    const unit = UNITS[toks[j]] || null;
    const nextIsItem = itemPositions.has(j);
    // "do" also means "give" ("tamatar do", "de do"): only a number when a unit or an item follows
    if ((t === 'do' || t === 'दो') && !unit && !nextIsItem) continue;
    if (t === 'do' && toks[i - 1] === 'de') continue;
    qtys.push({ n, unit, pos: i, end: unit ? j : j - 1 });
    i = unit ? j : j - 1;
  }
  return qtys;
}

function toItemUnits(item, q) {
  if (!q) return null;
  let n = q.n;
  if (item.kind === 'weight') {
    if (q.unit === 'g') n = n / 1000;
  } else if (item.kind === 'volume') {
    if (q.unit === 'g') n = n / 1000; // "500 ml" is rare; treat gram-ish as ml
    if (q.n >= 100 && !q.unit) n = n / 1000;
  } else if (item.kind === 'grams') {
    if (q.unit === 'g' || q.n >= 20) n = Math.max(1, Math.round(n / item.grams));
  } else {
    n = Math.max(1, Math.round(n));
  }
  if (!(n > 0) || n > 50) return null;
  return Math.round(n * 100) / 100;
}

// Parse one utterance into [{item, qty|null}] plus a lone quantity if no item was named.
export function parseOrder(text) {
  const norm = normalize(text);
  const toks = tokens(norm);
  const found = findItems(toks);
  const itemPos = new Set(found.map(f => f.pos));
  const qtys = findQuantities(toks, itemPos);
  const lines = found.map(f => ({ item: f.item, qty: null, pos: f.pos }));
  const taken = new Set();
  // quantity before an item belongs to it ("ek kilo tamatar")
  for (const line of lines) {
    const before = qtys.filter(q => !taken.has(q) && q.end < line.pos);
    const prevItemPos = Math.max(-1, ...lines.filter(l => l.pos < line.pos).map(l => l.pos));
    const q = before.reverse().find(q => q.pos > prevItemPos);
    if (q) { taken.add(q); line.qty = toItemUnits(line.item, q); }
  }
  // quantity after an item ("tamatar ek kilo")
  for (const line of lines) {
    if (line.qty !== null) continue;
    const q = qtys.find(q => !taken.has(q) && q.pos > line.pos);
    if (q) { taken.add(q); line.qty = toItemUnits(line.item, q); }
  }
  const loneQty = lines.length === 0 && qtys.length ? qtys[0] : null;
  return { norm, lines: lines.map(({ item, qty }) => ({ item, qty })), loneQty };
}

export function qtyForItem(item, loneQty) { return toItemUnits(item, loneQty); }

function levenshtein(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

// Closest dictionary item for a misheard word, or null.
export function closestItem(texts) {
  let best = null;
  for (const text of texts) {
    for (const tok of tokens(normalize(text))) {
      if (tok.length < 3 || tok in NUMS || tok in UNITS) continue;
      for (const { alias, item, words } of ALIAS_INDEX) {
        if (words > 1) continue;
        const d = levenshtein(tok, alias);
        const limit = alias.length >= 6 ? 2 : 1;
        if (d > 0 && d <= limit && (!best || d < best.d)) best = { item, d };
      }
    }
  }
  return best ? best.item : null;
}

const BLOCK_N = new Set(BLOCK.map(normalize));
export function isBlocked(text) {
  return tokens(normalize(text)).some(t => BLOCK_N.has(t));
}

// Main classifier over all recognition alternatives.
// Returns { type, ... } — first matching rule wins, in a deliberate order.
export function understand(alternatives) {
  const alts = (alternatives || []).map(a => String(a || '')).filter(a => a.trim());
  if (!alts.length) return { type: 'empty' };
  if (alts.some(isBlocked)) return { type: 'blocked' };
  const norms = alts.map(normalize);
  const first = norms[0];

  for (const [name, list] of COMMANDS) {
    if (norms.some(n => list.some(p => p.endsWith(' bhej') || p.endsWith(' baat') ? hasStemPhrase(n, p) : hasPhrase(n, p)))) return { type: 'command', command: name, text: alts[0] };
  }
  if (norms.some(n => anyStem(n, FRUSTRATION))) return { type: 'frustration' };

  // items from the first alternative that has any
  for (let i = 0; i < alts.length; i++) {
    const p = parseOrder(alts[i]);
    if (p.lines.length) return { type: 'order', lines: p.lines, text: alts[i] };
  }
  const isNo = norms.some(n => anyPhrase(n, NO));
  const isYes = norms.some(n => anyPhrase(n, YES));
  const isEnough = norms.some(n => anyPhrase(n, ENOUGH));
  const secret = norms.some(n => anyPhrase(n, SECRET));
  if (secret) return { type: 'secret' };
  // a lone quantity ("dedh kilo") after a pause
  for (const a of alts) {
    const p = parseOrder(a);
    if (p.loneQty) return { type: 'quantity', loneQty: p.loneQty, yes: isYes && !isNo, text: a };
  }
  if (isEnough) return { type: 'enough', text: alts[0] };
  if (isNo) return { type: 'no', text: alts[0] };
  if (isYes) return { type: 'yes', text: alts[0] };
  if (norms.some(n => anyStem(n, GROCERY))) return { type: 'grocery', text: alts[0] };
  if (norms.some(n => anyStem(n, OUT_OF_SCOPE))) return { type: 'outOfScope', text: alts[0] };
  const guess = closestItem(alts);
  if (guess) return { type: 'guess', item: guess, text: alts[0] };
  return { type: 'unknown', text: first };
}

// Just yes / no / enough, ignoring items and numbers in the sentence.
export function yesNo(alternatives) {
  const norms = (alternatives || []).map(normalize).filter(Boolean);
  if (norms.some(n => anyPhrase(n, NO))) return 'no';
  if (norms.some(n => anyPhrase(n, YES))) return 'yes';
  if (norms.some(n => anyPhrase(n, ENOUGH))) return 'enough';
  return null;
}

// Free-form action words used inside the store/payment steps.
const ACTIONS = {
  fill: ['bhar do', 'bharo', 'likh do', 'likho', 'search', 'dhundho', 'dhoondho', 'khojo', 'भर दो', 'लिखो', 'ढूंढो'],
  add: ['daal do', 'dal do', 'daalo', 'dalo', 'daal', 'plus', 'jod do', 'jodo', 'add', 'dabao', 'daba do', 'डाल दो', 'डालो', 'जोड़ो', 'प्लस'],
  cart: ['thaila', 'thela', 'jhola', 'cart', 'basket', 'टोकरी', 'थैला', 'झोला', 'कार्ट'],
  checkout: ['checkout', 'check out', 'aage', 'aage chalo', 'aage badho', 'order karo', 'order kar do', 'kharido', 'आगे', 'चेकआउट'],
  cash: ['cash', 'nakad', 'nagad', 'nakd', 'cash on delivery', 'cod', 'ghar pe', 'कैश', 'नकद', 'नगद'],
  online: ['online', 'upi', 'phonepe', 'paytm', 'gpay', 'ऑनलाइन', 'यूपीआई'],
};
export function actionIn(alternatives, name) {
  return (alternatives || []).some(a => anyPhrase(normalize(a), ACTIONS[name]));
}

const PEOPLE = [
  { id: 'raju', name: 'Raju', relation: 'pota', words: ['raju', 'pota', 'pote', 'grandson', 'राजू', 'पोता', 'पोते', 'raaju', 'ರಾಜು', 'mommaga', 'ಮೊಮ್ಮಗ'] },
  { id: 'meena', name: 'Meena', relation: 'beti', words: ['meena', 'mina', 'beti', 'daughter', 'मीना', 'बेटी', 'meenaa', 'ಮೀನಾ', 'magalu', 'ಮಗಳು'] },
  { id: 'suresh', name: 'Suresh', relation: 'beta', words: ['suresh', 'beta', 'bete', 'son', 'सुरेश', 'बेटा', 'बेटे', 'sureesh', 'ಸುರೇಶ್', 'maga', 'ಮಗ'] },
];
export { PEOPLE };
export function findPerson(alternatives) {
  for (const a of alternatives || []) {
    const toks = tokens(normalize(a));
    const p = PEOPLE.find(p => p.words.some(w => toks.includes(normalize(w))));
    if (p) return p;
  }
  return null;
}

// ---- speaking helpers ----
export function qtyText(item, qty) {
  const special = { 0.25: 'paav', 0.5: 'aadha', 0.75: 'pauna', 1.25: 'sava', 1.5: 'dedh', 2.5: 'dhai' };
  const word = special[qty] ?? String(qty).replace(/\.0+$/, '');
  if (item.kind === 'weight' && qty < 1 && qty !== 0.25 && qty !== 0.5 && qty !== 0.75) return `${Math.round(qty * 1000)} gram`;
  if (item.kind === 'grams') return `${word} ${item.unit} (${Math.round(qty * item.grams)} gram)`;
  return `${word} ${item.unit}`;
}
export function lineText(line) { return `${qtyText(line.item, line.qty)} ${line.item.name}`; }

export function priceLine(line, storeIndex) { return Math.round(line.item.prices[storeIndex] * line.qty); }
export function compare(lines) {
  const totals = STORES.map((s, i) => ({ store: s, index: i, total: lines.reduce((sum, l) => sum + priceLine(l, i), 0) }));
  const best = totals.reduce((a, b) => (b.total < a.total ? b : a));
  return { totals, best };
}
