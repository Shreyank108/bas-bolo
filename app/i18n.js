// Bas Bolo — the person's language: Hindi / Hinglish (the original), English, Kannada.
// 1) L(hinglish, english, kannada): the line in their language. Hindi and Hinglish both use the Hinglish line
//    (voice.js turns it into Devanagari for the Hindi voice).
// 2) Which recognizer and which voice to use.
// 3) Understanding: English and Kannada are turned into the Hinglish words our parsers already know
//    ("two kilo tomatoes" -> "do kilo tamatar", "ಎರಡು ಕಿಲೋ ಟೊಮೆಟೊ ಬೇಕು" -> "do kilo tamatar chahiye"), so the tested
//    Hindi rules (nlu.js, brain.js, media.js, calls.js, maps.js) understand every language. Pure, tested (tests/i18n.test.js).

export const LANG_IDS = ['hindi', 'hinglish', 'english', 'kannada'];
let LANG = 'hindi';
export const lang = () => LANG;
export const isHindi = () => LANG === 'hindi' || LANG === 'hinglish';
export function setLang(l) {
  LANG = LANG_IDS.includes(l) ? l : 'hindi';
  if (typeof document !== 'undefined') document.documentElement.lang = { english: 'en', kannada: 'kn' }[LANG] || 'hi';
  try { if (typeof window !== 'undefined') window.BasBoloShop?.setLang?.(LANG); } catch { /* old app */ }
  return LANG;
}

/** The line in the person's language. Leave out (undefined) a translation to fall back; pass null for "nothing". */
export function L(hi, en, kn) {
  if (LANG === 'english') return en === undefined ? hi : en;
  if (LANG === 'kannada') return kn === undefined ? (en === undefined ? hi : en) : kn;
  return hi;
}
export const recogLang = () => ({ english: 'en-IN', kannada: 'kn-IN' }[LANG] || 'hi-IN');
export const deviceLang = recogLang;
export const ttsVoice = () => ({ english: 'neerja', kannada: 'sapna' }[LANG] || 'swara');

/* =================== words we say about things =================== */
const ITEM_NAME = {
  tomato: ['tomatoes', 'ಟೊಮೆಟೊ'], onion: ['onions', 'ಈರುಳ್ಳಿ'], potato: ['potatoes', 'ಆಲೂಗಡ್ಡೆ'], milk: ['milk', 'ಹಾಲು'],
  bread: ['bread', 'ಬ್ರೆಡ್'], agarbatti: ['incense sticks', 'ಊದುಬತ್ತಿ'], diya: ['diyas', 'ದೀಪ'], kapoor: ['camphor', 'ಕರ್ಪೂರ'],
};
const CAT_NAME = { sabzi: ['vegetables', 'ತರಕಾರಿ'], notebook: ['notebook', 'ನೋಟ್‌ಬುಕ್'], pen: ['pen', 'ಪೆನ್'], tea: ['tea', 'ಟೀ ಪುಡಿ'] };
const UNIT_NAME = { kilo: ['kilo', 'ಕಿಲೋ'], litre: ['litre', 'ಲೀಟರ್'], packet: ['packet', 'ಪ್ಯಾಕೆಟ್'], set: ['set', 'ಸೆಟ್'], dibba: ['box', 'ಡಬ್ಬ'] };
const FRACTION = {
  0.25: ['a quarter', 'ಕಾಲು'], 0.5: ['half', 'ಅರ್ಧ'], 0.75: ['three quarter', 'ಮುಕ್ಕಾಲು'],
  1.25: ['one and a quarter', 'ಒಂದೂಕಾಲು'], 1.5: ['one and a half', 'ಒಂದೂವರೆ'], 2.5: ['two and a half', 'ಎರಡೂವರೆ'],
};
const pick = (pair, hi) => (LANG === 'english' ? pair?.[0] : LANG === 'kannada' ? pair?.[1] : null) || hi;
export const itemName = (item) => (item ? pick(ITEM_NAME[item.id], item.name) : '');
export const catName = (cat) => (cat ? pick(CAT_NAME[cat.id], cat.name) : '');
export const unitName = (u) => pick(UNIT_NAME[u], u);
/** "dedh kilo" / "one and a half kilo" / "ಒಂದೂವರೆ ಕಿಲೋ". hiQty: nlu.qtyText (Hinglish). */
export function qtyText(item, qty, hiQty) {
  if (isHindi()) return hiQty(item, qty);
  const gram = LANG === 'english' ? 'grams' : 'ಗ್ರಾಂ';
  if (item.kind === 'weight' && qty < 1 && ![0.25, 0.5, 0.75].includes(qty)) return `${Math.round(qty * 1000)} ${gram}`;
  const word = pick(FRACTION[qty], String(qty).replace(/\.0+$/, ''));
  const unit = unitName(item.unit) + (LANG === 'english' && qty > 1 && item.unit !== 'kilo' ? 's' : '');
  if (item.kind === 'grams') return `${word} ${unit} (${Math.round(qty * item.grams)} ${gram})`;
  return `${word} ${unit}`;
}
export const lineText = (line, hiQty) => `${qtyText(line.item, line.qty, hiQty)} ${itemName(line.item)}`;
/** "500 g" -> "500 grams" / "500 ಗ್ರಾಂ". hiSay: realshop.sizeSay. */
export function sizeSay(size, hiSay) {
  if (isHindi()) return hiSay(size);
  const en = LANG === 'english';
  return String(size || '').replace(/\(.*?\)/g, ' ')
    .replace(/(\d)\s*kg\b/gi, `$1 ${en ? 'kilo' : 'ಕಿಲೋ'}`).replace(/(\d)\s*(g|gm)\b/gi, `$1 ${en ? 'grams' : 'ಗ್ರಾಂ'}`)
    .replace(/(\d)\s*(l|ltr)\b/gi, `$1 ${en ? 'litre' : 'ಲೀಟರ್'}`).replace(/(\d)\s*ml\b/gi, `$1 ml`)
    .replace(/(\d)\s*pcs?\b/gi, `$1 ${en ? 'pieces' : 'ಪೀಸ್'}`)
    .replace(/\s*[x×]\s*/g, en ? ' x ' : ' x ').replace(/\s+/g, ' ').trim();
}

/* =================== understanding: Kannada script -> Latin =================== */
const KN_V = { 'ಅ': 'a', 'ಆ': 'aa', 'ಇ': 'i', 'ಈ': 'ee', 'ಉ': 'u', 'ಊ': 'oo', 'ಋ': 'ri', 'ಎ': 'e', 'ಏ': 'e', 'ಐ': 'ai', 'ಒ': 'o', 'ಓ': 'o', 'ಔ': 'au' };
const KN_C = {
  'ಕ': 'k', 'ಖ': 'kh', 'ಗ': 'g', 'ಘ': 'gh', 'ಙ': 'n', 'ಚ': 'ch', 'ಛ': 'chh', 'ಜ': 'j', 'ಝ': 'jh', 'ಞ': 'n',
  'ಟ': 't', 'ಠ': 'th', 'ಡ': 'd', 'ಢ': 'dh', 'ಣ': 'n', 'ತ': 't', 'ಥ': 'th', 'ದ': 'd', 'ಧ': 'dh', 'ನ': 'n',
  'ಪ': 'p', 'ಫ': 'ph', 'ಬ': 'b', 'ಭ': 'bh', 'ಮ': 'm', 'ಯ': 'y', 'ರ': 'r', 'ಱ': 'r', 'ಲ': 'l', 'ವ': 'v',
  'ಶ': 'sh', 'ಷ': 'sh', 'ಸ': 's', 'ಹ': 'h', 'ಳ': 'l', 'ೞ': 'l',
};
const KN_M = { 'ಾ': 'aa', 'ಿ': 'i', 'ೀ': 'ee', 'ು': 'u', 'ೂ': 'oo', 'ೃ': 'ri', 'ೆ': 'e', 'ೇ': 'e', 'ೈ': 'ai', 'ೊ': 'o', 'ೋ': 'o', 'ೌ': 'au' };
const KN_NUKTA = { 'ಫ': 'f', 'ಜ': 'z' };
export const hasKannada = (t) => /[ಀ-೿]/.test(String(t || ''));
/** "ಎರಡು ಕಿಲೋ ಟೊಮೆಟೊ" -> "eradu kilo tometo". Anything not Kannada is kept. */
export function knToLatin(text) {
  const s = String(text || '').normalize('NFC').replace(/[‌‍]/g, '');
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (KN_C[c]) {
      let r = KN_C[c];
      if (s[i + 1] === '಼') { r = KN_NUKTA[c] || r; i++; }
      out += r;
      const n = s[i + 1];
      if (n === '್') { i++; continue; }
      if (KN_M[n]) { out += KN_M[n]; i++; continue; }
      out += 'a';
    } else if (KN_V[c]) out += KN_V[c];
    else if (KN_M[c]) out += KN_M[c];
    else if (c === 'ಂ') out += /[pbm]/.test(KN_C[s[i + 1]] || '') ? 'm' : 'n';
    else if (c === 'ಃ') out += 'h';
    else if (c >= '೦' && c <= '೯') out += String(c.charCodeAt(0) - 0x0CE6);
    else if (c === '್' || c === '಼') continue;
    else out += c;
  }
  return out;
}

/* =================== understanding: English / Kannada words -> Hinglish words =================== */
const clean = (t) => ` ${String(t || '').toLowerCase().replace(/[’'`]/g, '').replace(/[^\p{L}\p{M}\p{N}₹.\s]/gu, ' ').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim()} `;
// [phrase(s), Hinglish]: all replaced in ONE pass (longest phrase first), so a word we put in is never changed again
function rules(...lists) {
  const map = new Map();
  for (const list of lists) for (const [from, to] of list) for (const f of [].concat(from)) map.set(f, to);
  const keys = [...map.keys()].sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return { re: new RegExp(` (${keys.join('|')})(?= )`, 'g'), map };
}
const applyRules = (s, r) => s.replace(r.re, (m, k) => ` ${r.map.get(k)}`);

const EN_LIST = [
  // calling first, so "call again" is a yes and not a repeat
  [['call again', 'try again', 'redial', 'call once more'], 'haan'],
  [['make a video call to', 'make a video call', 'video call to', 'whatsapp video call', 'video chat with', 'video chat'], 'video call'],
  [['make a call to', 'make a phone call to', 'give a call to', 'phone call to', 'place a call to', 'dial'], 'call karo'],
  [['talk to', 'speak to', 'speak with', 'talk with'], 'se baat karni hai'],
  // yes / no
  [['yes please', 'yeah', 'yep', 'yup', 'sure', 'of course', 'correct', 'thats right', 'that is right', 'thats correct', 'alright',
    'all right', 'absolutely', 'definitely', 'please do', 'go ahead', 'right', 'fine', 'yes', 'ok', 'okay'], 'haan'],
  [['no problem', 'no worries', 'its okay', 'its ok', 'thats fine'], 'theek hai'],
  [['no thanks', 'no thank you', 'nope', 'not now', 'never mind', 'nevermind', 'not this', 'not that one', 'not that'], 'nahi'],
  [['i dont want', 'i do not want', 'dont want', 'do not want', 'dont need', 'no need'], 'nahi chahiye'],
  [['leave it', 'forget it', 'skip it', 'let it be', 'cancel it'], 'rehne do'],
  [['stop it', 'stop'], 'band karo'],
  [['wrong', 'incorrect', 'mistake'], 'galat'],
  [['dont', 'do not', 'not'], 'nahi'],
  // pause / repeat / back / next / done
  [['wait a minute', 'wait a second', 'hold on', 'hang on', 'one minute', 'one moment', 'just a minute', 'just a moment', 'give me a minute', 'pause', 'wait'], 'ruko'],
  [['say that again', 'say it again', 'say again', 'repeat that', 'repeat it', 'once more', 'come again', 'pardon', 'what did you say',
    'i didnt understand', 'didnt understand', 'did not understand', 'i didnt get that', 'didnt get it', 'i dont understand', 'dont understand', 'again', 'repeat'], 'phir se'],
  [['go back', 'previous step', 'previous', 'back'], 'peeche'],
  [['next step', 'whats next', 'what next', 'then what', 'what now', 'next', 'continue', 'move on', 'go on'], 'aage'],
  [['i did it', 'ive done it', 'i have done it', 'did it', 'i pressed it', 'pressed it', 'i pressed', 'i clicked', 'clicked', 'i tapped', 'tapped', 'its done', 'done', 'finished', 'ready'], 'ho gaya'],
  // in another app
  [['show me on the screen', 'show on screen', 'show me the screen', 'show screen', 'show me where', 'show me', 'show it'], 'screen dikhao'],
  [['where is it', 'where is the button', 'where do i press', 'where should i press', 'where to press', 'which button', 'where'], 'kahan hai'],
  [['i cant find it', 'i cant find', 'cant find', 'i cant see it', 'i cant see', 'cant see', 'not visible', 'i dont see'], 'nahi dikh raha'],
  [['is it this one', 'is this it', 'is it this', 'this one right', 'this button', 'is it here', 'this one', 'here'], 'ye wala na'],
  [['you do it for me', 'do it for me', 'you do it', 'can you do it', 'do it yourself', 'you press it', 'you press'], 'aap kar do'],
  [['turn it on', 'switch it on', 'turn on', 'switch on', 'put it on'], 'chalu kar do'],
  [['how do i order', 'how to order', 'how do i buy', 'how to buy', 'help me order', 'help me buy', 'guide me', 'show me how', 'teach me', 'how'], 'kaise karein'],
  // emergency
  [['i need help', 'need help', 'please help', 'help me please', 'help'], 'madad chahiye'],
  [['save me', 'rescue me'], 'bachao'],
  [['i fell down', 'i have fallen', 'i fell', 'fell down', 'i slipped'], 'gir gayi'],
  [['not feeling well', 'feeling unwell', 'i am unwell', 'im unwell', 'unwell', 'i am sick', 'im sick', 'feeling sick', 'feel sick', 'not well'], 'tabiyat kharab'],
  [['chest pain', 'pain in my chest', 'pain in chest'], 'seene mein dard'],
  [['cant breathe', 'cannot breathe', 'difficulty breathing', 'breathless', 'short of breath'], 'saans nahi'],
  [['feeling dizzy', 'i feel dizzy', 'dizzy'], 'chakkar aa'],
  [['i got hurt', 'got hurt', 'i am hurt', 'im hurt', 'injured'], 'chot lagi'],
  // home, profile
  [['home screen'], 'home screen'],
  [['go to home screen', 'go to the home screen', 'back to home', 'go back home', 'go home', 'home page', 'main screen', 'start screen', 'home'], 'home screen'],
  [['my information', 'my details', 'my info', 'my account', 'my profile'], 'meri jaankari'],
  // wanting
  [['i want to buy', 'i would like', 'id like', 'i want', 'i need', 'get me', 'bring me', 'please get', 'want', 'need', 'buy'], 'chahiye'],
  [['ill take it', 'i will take it', 'ill take', 'i will take', 'take this', 'take it'], 'le lo'],
  [['thats all', 'that is all', 'thats it', 'nothing else', 'nothing more', 'enough'], 'bas'],
  [['as well', 'also', 'too'], 'bhi'],
  // things and amounts
  [['vegetables', 'vegetable', 'veggies', 'groceries'], 'sabzi'],
  [['tea leaves', 'tea powder', 'tea dust'], 'chai patti'],
  [['earthen lamps', 'oil lamps', 'lamps'], 'diye'],
  [['one and a half', 'one and half', 'one half'], 'dedh'], [['two and a half', 'two and half'], 'dhai'],
  [['one and a quarter'], 'sava'], [['three quarters', 'three quarter', 'three fourth'], 'pauna'],
  [['a quarter', 'quarter of a', 'quarter'], 'paav'], [['half a', 'half of a', 'half'], 'aadha'],
  [['a kilo', 'one kilo'], 'ek kilo'], [['a litre', 'a liter'], 'ek litre'], [['a packet', 'a pack'], 'ek packet'],
  [['kilos', 'kilograms'], 'kilo'], [['a dozen', 'dozen'], '12'],
  [['rupees', 'rupee', 'bucks', 'rs'], 'rupaye'],
  [['up to', 'upto', 'till', 'maximum', 'max', 'within', 'not more than'], 'tak'],
  [['less than', 'below'], 'se kam'],
  [['cheapest one', 'cheaper one', 'cheapest', 'cheaper', 'cheap', 'lowest price', 'low price', 'less expensive'], 'sasta'],
  [['any price', 'any budget', 'anything is fine', 'doesnt matter', 'does not matter', 'no limit', 'i dont know', 'dont know', 'whatever'], 'koi bhi'],
  [['better one', 'best one', 'good one', 'good quality', 'best quality', 'better quality'], 'achhi'],
  [['more pages'], 'zyada page'],
  [['ingredients', 'what do i need', 'what all do i need'], 'saaman'],
  [['food'], 'khana'], [['videos'], 'video'],
];
const EN_WORDS = rules(EN_LIST);
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, eleven: 11, twelve: 12, fifteen: 15, twenty_five: 25 };
const SMALL = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };

function englishToHinglish(text) {
  let s = clean(text);
  let mode = '';
  // directions: "directions to India Gate by bus" -> "India Gate ka raasta bus se"
  s = s.replace(/ (?:by|on|in a|using|in the) (bus|metro|train|foot|walk|walking)(?= )| walking(?= )/g, (m, w) => { mode = /bus|metro|train/.test(w || '') ? ' bus se' : ' paidal'; return ''; });
  s = s.replace(/ take me home /, ' ghar ka raasta ');
  s = s.replace(/ (?:give me |show me |get me |find )?(?:the )?(?:directions?|route|way|path|navigation|navigate|map) (?:to|for|till) (.+?) (?=$)/, ' $1 ka raasta ');
  s = s.replace(/ (?:take me|guide me|i (?:want|need|have) to go|i wanna go|how (?:do|can|should) i (?:get|go|reach)|how to (?:get|go|reach)) (?:to )?(.+?) (?=$)/, (m, p) => ` ${p.trim() === 'home' ? 'ghar' : p} ka raasta `);
  if (mode && / ka raasta /.test(s)) s = s.replace(/ ka raasta /, ` ka raasta${mode} `);
  // recipes: "how do I make paneer butter masala" -> "paneer butter masala kaise banate hain"
  s = s.replace(/ (?:how (?:do (?:i|you|we)|to|can i|should i|is) (?:make|cook|prepare|made)|recipe (?:of|for)|teach me (?:to make|how to make|to cook|how to cook)|tell me how to (?:make|cook)) (?:a |an |the |some )?(.+?) (?=$)/, ' $1 kaise banate hain ');
  // music: "play Kishore Kumar songs" / "songs of Lata" -> "... ke gaane sunao"
  s = s.replace(/ (?:devotional songs?|devotional music|prayers?|hymns?|aartis?) /g, ' bhajan ');
  s = s.replace(/ play (?:some )?(?:songs?|music) (?:of|by|from) (.+?) (?=$)/, ' $1 ke gaane sunao ');
  s = s.replace(/ (?:play )?(?:some )?(.+?)(?: s)? (?:songs?|music) (?=$)/, (m, who) => (/^(play|some|bhajan)$/.test(who) ? ' gaane sunao ' : ` ${who} ke gaane sunao `));
  s = s.replace(/ play (?:some )?(?:songs?|music) /, ' gaane sunao ');
  // food: "I want to eat biryani"
  s = s.replace(/ (?:i (?:want|would like|feel like) to eat|i feel like eating|want to eat|i want to have) (.+?) (?=$)/, ' $1 khana hai ');
  s = s.replace(/ order (?:some )?food /, ' khana mangwana ');
  // calls: "call Raju", "can you phone my son" -> "Raju ko call karo"; "talk to Meena" -> "Meena se baat karni hai"
  s = s.replace(/^ (?:please |can you |could you |i want to |i need to |i would like to |id like to |i wanna )*(video call|call|phone|ring) (?!karo|again|back)(.+) $/,
    (m, how, who) => ` ${who} ko ${how === 'video call' ? 'video call' : 'call'} karo `);
  s = s.replace(/ (?:i (?:want|need|would like) to |i wanna |let me )?(?:talk|speak) (?:to|with) (.+) $/, ' $1 se baat karni hai ');
  // "a hundred", "two hundred", "fifty"
  s = s.replace(/ (?:a |one )?hundred /g, ' 100 ').replace(/ (\d+|one|two|three|four|five) 100 /g, (m, n) => ` ${(SMALL[n] || +n) * 100} `);
  s = s.replace(/ (twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?: (one|two|three|four|five|six|seven|eight|nine))? /g, (m, t, u) => ` ${TENS[t] + (SMALL[u] || 0)} `);
  s = s.replace(/ (eleven|twelve|fifteen) /g, (m, t) => ` ${TENS[t]} `);
  s = applyRules(s, EN_WORDS);
  // articles and "please" carry nothing for the parsers
  s = s.replace(/ (?:a|an|the|please|some|of|for|to)(?= )/g, '');
  return s.replace(/\s+/g, ' ').trim();
}

const KN_LIST = [
  // calls
  [['vidiyo kaal', 'veediyo kaal', 'vidio kaal', 'video kaal', 'vidiyo kol', 'video kol'], 'video call'],
  [['kare maadi', 'kare maadu', 'kare maadabeku', 'kaal maadi', 'kaal maadu', 'kol maadi', 'phon maadi', 'phone maadi', 'fon maadi', 'kaal maadabeku'], 'ko call karo'],
  [['jote maatanaadabeku', 'jote maataadabeku', 'jote maatadabeku', 'jothe maatanaadabeku', 'jote maatanaadisi', 'jote maataadisi'], 'se baat karni hai'],
  [['mommagalu', 'mommagal', 'mommagalige'], 'poti'], [['mommaga', 'mommagan', 'mommaganige', 'mommaganu'], 'pota'],
  [['magalu', 'magal', 'magalige'], 'beti'], [['maga', 'magan', 'maganige', 'maganu'], 'beta'],
  [['ammanige', 'amma'], 'mummy'], [['appanige', 'appa'], 'papa'], [['annanige', 'anna', 'tamma'], 'bhai'], [['akkanige', 'akka', 'tangi'], 'behen'],
  // yes / no / enough / also
  [['maadi', 'maadu'], 'karo'],
  [['houdu', 'haudu', 'hoon', 'hum', 'sari ide', 'sariyide', 'aagali', 'khandita', 'khanditaa', 'oke', 'sari'], 'haan'],
  [['aaytu', 'aayitu', 'aaytu sari', 'maadide', 'maadiddene', 'ottide', 'ottiddene', 'otti aaytu', 'mugitu'], 'theek hai ho gaya'],
  [['beda', 'bedaa', 'beku illa'], 'nahi chahiye'],
  [['illa', 'illaa', 'alla', 'allaa'], 'nahi'],
  [['tappu'], 'galat'],
  [['saaku', 'saakaaytu', 'ishte'], 'bas'], [['kooda', 'koodaa'], 'bhi'], [['maatra'], 'sirf'],
  // pause / repeat / back / next / show
  [['matte heli', 'matte helu', 'innomme heli', 'innondu sala', 'artha aagilla', 'arthavaagilla', 'artha aaglilla', 'gottaagilla', 'gottagilla', 'matte'], 'phir se'],
  [['ondu nimisha', 'swalpa iri', 'swalpa nilli', 'nilli', 'nillu', 'tadi', 'tadiri'], 'ruko'],
  [['hindakke', 'hinde hogi', 'hinde'], 'peeche'], [['mundina', 'mundakke', 'munde'], 'aage'],
  [['skreen', 'skrin'], 'screen'], [['biriyaani', 'biriyani', 'biryaani'], 'biryani'],
  [['skreen torisi', 'skrin torisi', 'screen torisi', 'parade torisi', 'torisi', 'toorisi', 'torsi'], 'screen dikhao'],
  [['elli ide', 'ellide', 'elli', 'kaantilla', 'kaanuttilla', 'sikkilla', 'kaanalla'], 'kahan hai'],
  [['idenaa', 'idu naa', 'ide naa', 'idena', 'ide na', 'idu na', 'idaa', 'idey', 'idu tane', 'ide tane'], 'ye wala na'],
  [['neeve maadi', 'neene maadi', 'nivu maadi', 'neevu maadi'], 'aap kar do'],
  [['aan maadi', 'on maadi', 'chaalu maadi', 'chalu maadi', 'aan karo', 'on karo'], 'chalu kar do'],
  [['hege', 'heege'], 'kaise'],
  // emergency
  [['sahaaya beku', 'sahaya beku', 'sahaaya maadi', 'sahaya maadi', 'help maadi', 'help beku', 'sahaaya', 'sahaya'], 'madad chahiye'],
  [['kaapaadi', 'kapadi', 'kaapadi', 'rakshisi'], 'bachao'],
  [['biddu bitte', 'biddubitte', 'biddide', 'bidde', 'biddu'], 'gir gayi'],
  [['husharilla', 'hushaar illa', 'hushaarilla', 'aarogya sari illa', 'aarogya sariyilla', 'mai sari illa', 'mai sariyilla'], 'tabiyat kharab'],
  [['ede novu', 'edenovu'], 'seene mein dard'], [['usiraata', 'usiru kattide', 'usiraadalu aaguttilla'], 'saans nahi'],
  [['tale suttu', 'talesuttu', 'tale suttuttide'], 'chakkar aa'], [['gaaya aaytu', 'gaaya'], 'chot lagi'],
  [['emarjensi', 'emergensi', 'emarjansi'], 'emergency'], [['aambulens', 'ambulens', 'aambulence'], 'ambulance'],
  // home, profile
  [['mukhya parade', 'mukhyaputa', 'mane parade', 'modala parade', 'hom screen', 'hom', 'home'], 'home screen'],
  [['nanna maahiti', 'nanna mahiti', 'nanna vivara', 'nanna profail'], 'meri jaankari'],
  [['hesaru', 'hesru'], 'naam'], [['vayassu', 'vayasu'], 'umar'], [['sankhye', 'nambar', 'nambaru'], 'number'],
  [['badalaayisi', 'badalayisi', 'badalisi', 'change maadi', 'badalaavane'], 'badalna'],
  // wanting, buying
  [['beku', 'bekagide', 'bekittu', 'kodi'], 'chahiye'],
  [['tarisi', 'tarsi', 'tarisabeku'], 'mangwa do'], [['order maadi', 'aardar maadi', 'order karo'], 'order karo'],
  [['kharidisi', 'kondko', 'tagolli'], 'lena'],
  // things
  [['tometo', 'tomyaato', 'tamaato', 'tomaato', 'tomato', 'tomyato'], 'tamatar'],
  [['eerulli', 'irulli', 'eeruli', 'ullaagadde', 'ullagadde'], 'pyaaz'],
  [['aaloogadde', 'aalugadde', 'aloogadde', 'aalu gadde', 'batate'], 'aalu'],
  [['haalu', 'haalina'], 'doodh'], [['oodubatti', 'udubatti', 'oodu batti'], 'agarbatti'],
  [['deepagalu', 'deepa', 'hanate'], 'diye'], [['karpoora', 'karpura'], 'kapoor'],
  [['tarakaari', 'tarkaari', 'tarakari'], 'sabzi'], [['notbuk', 'notbook', 'pustaka'], 'notebook'],
  [['tee pudi', 'chahaa pudi', 'chahaa', 'chaha', 'tee'], 'chai patti'],
  [['oota', 'oot'], 'khana'], [['masaale dose', 'masala dose'], 'masala dosa'], [['dose'], 'dosa'], [['pijja'], 'pizza'],
  [['bhajane', 'bhajanegalu', 'bhajana'], 'bhajan'], [['haadugalu', 'haadu', 'haadannu'], 'gaana'],
  [['haaki', 'haaku', 'kelisi', 'play maadi', 'haakii'], 'lagao'],
  [['hanumanta', 'hanuma', 'aanjaneya', 'anjaneya'], 'hanuman'], [['raama', 'shree raama', 'shri raama'], 'ram'],
  [['shivana', 'shiva'], 'shiv'], [['saayi', 'saayibaaba', 'saayi baaba'], 'sai baba'], [['lakshmi devi'], 'lakshmi'],
  [['vidiyo', 'veediyo', 'vidio'], 'video'], [['saamaagri', 'saamagri', 'saamaagrigalu'], 'saaman'],
  [['daari', 'maarga'], 'raasta'], [['mane', 'manege'], 'ghar'],
  // amounts and money
  [['ondoovare', 'onduvare', 'ondu vare'], 'dedh'], [['eraduvare', 'eradoovare'], 'dhai'], [['kaalu kilo', 'kaal kilo'], 'paav kilo'],
  [['mukkaalu'], 'pauna'], [['ardha'], 'aadha'], [['sonne'], 'zero'],
  [['ondu'], 'ek'], [['eradu'], 'do'], [['mooru'], 'teen'], [['naalku'], 'chaar'], [['aidu'], 'paanch'], [['aaru'], 'chhe'],
  [['elu', 'eelu'], 'saat'], [['entu'], 'aath'], [['ombattu'], 'nau'], [['hattu'], '10'], [['ippattu'], '20'], [['moovattu'], '30'],
  [['nalavattu', 'nalvattu'], '40'], [['aivattu', 'aivvattu'], '50'], [['aravattu'], '60'], [['eppattu'], '70'], [['embattu'], '80'],
  [['tombattu'], '90'], [['nooru'], '100'],
  [['keji', 'kejee'], 'kg'], [['graam', 'graan'], 'gram'], [['leetar', 'litar', 'leetaru'], 'litre'], [['pyaaket', 'paaket', 'pyaket'], 'packet'],
  [['rupaayi', 'roopaayi', 'rupayi', 'rupaayigalu'], 'rupaye'], [['olage', 'varege', 'tanaka', 'varegu'], 'tak'],
  [['kadime bele', 'kammi bele', 'kadime', 'kammi'], 'sasta'], [['yaavudaadaru', 'yavudadru', 'yaavudadru', 'enaadaru'], 'koi bhi'],
  [['modalaneyadu', 'modalanedu', 'modalane', 'modaladu', 'modalu'], 'pehla'], [['eradaneyadu', 'eradanedu', 'eradane'], 'doosra'],
  [['mooraneyadu', 'mooranedu', 'moorane'], 'teesra'], [['koneyadu', 'kone'], 'aakhri'],
  [['chennaagiruvudu', 'chennagiruvudu', 'olleyadu', 'chennaagiruva', 'chennaagide'], 'achhi'], [['yaavudu'], 'kaunsi'],
  [['salahe'], 'salah'],
];
const KN_WORDS = rules(EN_LIST, KN_LIST); // Kannada speech also carries English words ("video call", "tomato")
// Kannada fillers the parsers would take for a name or a place
const KN_DROP = / (?:nanage|nange|nanna|nanu|naanu|nimma|avarige|avanige|avalige|avaru|avara|swalpa|dayavittu|please|bekaagide) /g;

function kannadaToHinglish(text) {
  let s = clean(knToLatin(text));
  // "Mysore ge hogabeku" / "Mysoorige daari torisi" -> "Mysoor ka raasta dikhao"
  s = s.replace(/ (\S+?)(?:ige|ge|kke) (?:hogabeku|hogbeku|hoga beku|hogodu hege|hogalu|hogo|hoguva|hogi)(?= )/g, ' $1 jaana hai')
    .replace(/ (\S+?)(?:ige|kke|ge)? (?:hogo |hoguva |hogalu )?(?:daari|maarga)(?: (?:torisi|toorisi|heli|beku|tilisi))?(?= )/g, ' $1 ka raasta');
  // "paneer hege maadodu" -> "paneer kaise banate hain"
  s = s.replace(/ (?:hege|heege) (?:maadodu|maaduvudu|maadbeku|maadabeku|maadudu|maadodu heli|maadodu antha heli)(?= )| (?:maaduva|maado) (?:vidhaana|vidhana|reeti)(?= )| resipi(?= )/g, ' kaise banate hain');
  // "Raju ge kare maadi" -> name stays, "ge" goes
  s = s.replace(/ (\S+?)(?:ige|ge) (?=(?:kare|kaal|kol|phon|phone|fon|vidiyo|video|veediyo) )/g, ' $1 ');
  s = s.replace(/ (\S+?) jote (?=maata)/g, ' $1 jote ');
  s = s.replace(KN_DROP, ' ');
  s = applyRules(` ${s.replace(/\s+/g, ' ').trim()} `, KN_WORDS);
  return s.replace(/\s+/g, ' ').trim();
}

/** One heard sentence in the Hinglish our parsers know. */
export function toHinglish(text, l = LANG) {
  if (l === 'english') return hasKannada(text) ? kannadaToHinglish(text) : englishToHinglish(text);
  if (l === 'kannada') return hasKannada(text) ? kannadaToHinglish(text) : kannadaToHinglish(englishToHinglish(text));
  return String(text || '');
}
/** All recognizer alternatives: the Hinglish readings first (the parsers take the first that fits), then what was heard. */
export function convertAlts(alts, l = LANG) {
  const raw = (alts || []).map(a => String(a || '')).filter(a => a.trim());
  if (l !== 'english' && l !== 'kannada') return raw;
  const out = [];
  for (const a of raw) { const h = toHinglish(a, l); if (h && !out.includes(h)) out.push(h); }
  for (const a of raw) if (!out.includes(a)) out.push(a);
  return out;
}
