// Bas Bolo — recipes, bhajans and songs, and hearing the person over our own voice.
// Pure functions, no network (tested in Node: tests/media.test.js).
import { normalize } from './nlu.js';

const toks = (t) => (t ? t.split(' ').filter(Boolean) : []);
const has = (norm, phrase) => (` ${norm} `).includes(` ${normalize(phrase)} `);
const anyOf = (norm, list) => list.some(p => has(norm, p));
const norms = (alts) => (alts || []).map(a => normalize(String(a || ''))).filter(Boolean);

/* =================== recipes: "paneer ki sabzi kaise banate hain" =================== */
const HOW_MAKE = ['kaise banate', 'kaise banaate', 'kaise banti', 'kaise banta', 'kaise banaye', 'kaise banaen', 'kaise banayen',
  'kaise banaun', 'kaise banau', 'kaise banana', 'kaise banegi', 'kaise banega', 'kaise banai', 'kaise banayi', 'kese banate',
  'banane ka tarika', 'banane ki vidhi', 'banana sikhao', 'banana sikha do', 'banana batao', 'banana bataiye', 'banana hai',
  'banani hai', 'recipe', 'receipe', 'recipie', 'resipi', 'vidhi',
  'कैसे बनाते', 'कैसे बनती', 'कैसे बनता', 'कैसे बनाएं', 'कैसे बनाये', 'कैसे बनाऊं', 'कैसे बनाऊँ', 'कैसे बनाना', 'कैसे बनेगी',
  'बनाने का तरीका', 'बनाने की विधि', 'बनाना सिखाओ', 'बनाना बताओ', 'बनाना है', 'बनानी है', 'रेसिपी', 'विधि'];
const FILLER = new Set(['mujhe', 'muje', 'hume', 'humein', 'aap', 'zara', 'jara', 'ye', 'yeh', 'batao', 'bataiye', 'bata', 'do',
  'ki', 'ka', 'ke', 'ko', 'aaj', 'achhi', 'achchi', 'tasty', 'swadisht', 'ek', 'hai', 'hain', 'please', 'plz', 'bhai',
  'मुझे', 'हमें', 'ज़रा', 'जरा', 'ये', 'यह', 'बताओ', 'बताइए', 'की', 'का', 'के', 'को', 'आज', 'एक', 'है', 'हैं']);

// The dish they want to cook, or null if this is not a recipe question.
export function recipeIn(alts) {
  for (const n of norms(alts)) {
    const hit = HOW_MAKE.map(normalize).filter(k => has(n, k)).sort((a, b) => b.length - a.length)[0];
    if (!hit) continue;
    const at = ` ${n} `.indexOf(` ${hit} `);
    let before = toks(n.slice(0, Math.max(0, at - 1)));
    let after = toks(n.slice(at + hit.length));
    // "recipe batao paneer ki" / "paneer ki recipe": the dish is on one side
    const trim = (w) => { while (w.length && FILLER.has(w[w.length - 1])) w.pop(); while (w.length && FILLER.has(w[0])) w.shift(); return w; };
    before = trim(before); after = trim(after);
    const dish = (before.length ? before : after).join(' ').trim();
    return dish || '';
  }
  return null;
}

/* =================== step by step: what they say while cooking =================== */
const NEXT = ['aage', 'aage badho', 'agla', 'agla step', 'next', 'ho gaya', 'ho gya', 'hogaya', 'kar liya', 'kar diya', 'phir kya',
  'fir kya', 'uske baad', 'iske baad', 'aur', 'continue', 'chalo', 'theek hai aage', 'आगे', 'अगला', 'हो गया', 'कर लिया', 'फिर क्या',
  'उसके बाद', 'इसके बाद'];
const PREV = ['peeche', 'piche', 'pichla', 'pichhla', 'pehle wala', 'wapas', 'vapas', 'पीछे', 'पिछला', 'वापस'];
const AGAIN = ['phir se', 'fir se', 'dobara', 'repeat', 'kya bola', 'kya kaha', 'samajh nahi', 'फिर से', 'दोबारा', 'क्या बोला', 'समझ नहीं'];
const VIDEO = ['video', 'vedio', 'vidio', 'youtube', 'you tube', 'dikhao', 'dikha do', 'वीडियो', 'यूट्यूब', 'दिखाओ'];
const STUFF = ['saman', 'samaan', 'saamaan', 'saaman', 'ingredients', 'kya kya chahiye', 'kya chahiye', 'सामान', 'क्या क्या चाहिए'];
const STOP = ['bas', 'band karo', 'ruk jao', 'rehne do', 'rahne do', 'khatam', 'stop', 'बस', 'बंद करो', 'रहने दो', 'खत्म'];

// 'next' | 'prev' | 'again' | 'video' | 'stuff' | 'stop' | null
export function stepCommand(alts) {
  const ns = norms(alts);
  const hit = (list) => ns.some(n => anyOf(n, list));
  if (hit(VIDEO)) return 'video';
  if (hit(STUFF)) return 'stuff';
  if (hit(AGAIN)) return 'again';
  if (hit(PREV)) return 'prev';
  if (hit(STOP) && !hit(NEXT)) return 'stop';
  if (hit(NEXT)) return 'next';
  return null;
}

/* =================== bhajans and songs =================== */
export const DEITIES = [
  { id: 'hanuman', name: 'Hanuman ji', hi: 'हनुमान जी', letter: 'ह', query: 'Hanuman ji ke bhajan',
    aliases: ['hanuman', 'hanumaan', 'bajrangbali', 'bajrang bali', 'bajrang', 'pawan putra', 'chalisa', 'हनुमान', 'बजरंगबली', 'बजरंग', 'चालीसा'] },
  { id: 'krishna', name: 'Shri Krishna', hi: 'श्री कृष्ण', letter: 'कृ', query: 'Shri Krishna bhajan',
    aliases: ['krishna', 'krishn', 'krishan', 'kishan', 'kanha', 'kanhaiya', 'shyam', 'govind', 'gopal', 'radhe', 'radha', 'कृष्ण', 'कान्हा', 'कन्हैया', 'श्याम', 'गोविंद', 'गोपाल', 'राधे', 'राधा'] },
  { id: 'shiv', name: 'Shiv ji', hi: 'शिव जी', letter: 'शि', query: 'Shiv ji ke bhajan',
    aliases: ['shiv', 'shiva', 'shivji', 'bhole', 'bholenath', 'bhole nath', 'mahadev', 'shankar', 'shambhu', 'शिव', 'भोले', 'भोलेनाथ', 'महादेव', 'शंकर'] },
  { id: 'ram', name: 'Shri Ram', hi: 'श्री राम', letter: 'रा', query: 'Shri Ram bhajan',
    aliases: ['ram', 'raam', 'shri ram', 'shree ram', 'ramji', 'raghupati', 'सीताराम', 'राम', 'श्री राम'] },
  { id: 'ganesh', name: 'Ganesh ji', hi: 'गणेश जी', letter: 'ग', query: 'Ganesh ji ke bhajan',
    aliases: ['ganesh', 'ganesha', 'ganpati', 'ganapati', 'ganpati bappa', 'vinayak', 'गणेश', 'गणपति', 'विनायक'] },
  { id: 'durga', name: 'Durga Maa', hi: 'दुर्गा माँ', letter: 'दु', query: 'Durga Maa ke bhajan',
    aliases: ['durga', 'mata', 'mata rani', 'maa durga', 'sherawali', 'sheranwali', 'jagdamba', 'vaishno', 'ambe', 'kali', 'दुर्गा', 'माता', 'माता रानी', 'शेरावाली', 'जगदंबा', 'वैष्णो', 'अंबे', 'काली'] },
  { id: 'sai', name: 'Sai Baba', hi: 'साईं बाबा', letter: 'सा', query: 'Sai Baba bhajan',
    aliases: ['sai', 'sai baba', 'saibaba', 'shirdi', 'साईं', 'साई', 'शिरडी'] },
  { id: 'lakshmi', name: 'Lakshmi Maa', hi: 'लक्ष्मी माँ', letter: 'ल', query: 'Lakshmi Maa aarti bhajan',
    aliases: ['lakshmi', 'laxmi', 'लक्ष्मी'] },
];
export const DEITY_BY_ID = Object.fromEntries(DEITIES.map(d => [d.id, d]));

const BHAJAN = ['bhajan', 'bhajans', 'bhajjan', 'aarti', 'arti', 'aarati', 'kirtan', 'keertan', 'bhakti', 'chalisa', 'stuti', 'mantra',
  'भजन', 'आरती', 'कीर्तन', 'भक्ति', 'चालीसा', 'मंत्र'];
const SONG = ['gaana', 'gana', 'gaane', 'gane', 'gaana', 'song', 'songs', 'geet', 'music', 'sangeet', 'गाना', 'गाने', 'गीत', 'संगीत'];
const PLAY = ['sunao', 'sunaao', 'sunaiye', 'suna do', 'sunna', 'sunni', 'sunne', 'chalao', 'chala do', 'chalaiye', 'bajao', 'baja do',
  'lagao', 'laga do', 'play', 'सुनाओ', 'सुनाइए', 'सुना दो', 'सुनना', 'चलाओ', 'चला दो', 'बजाओ', 'लगाओ'];

export function deityIn(alts) {
  for (const n of norms(alts)) {
    let best = null;
    for (const d of DEITIES) for (const a of d.aliases) {
      if (has(n, a) && (!best || normalize(a).length > best.len)) best = { d, len: normalize(a).length };
    }
    if (best) return best.d;
  }
  return null;
}

// {kind: 'bhajan' | 'song', deity, query} when they want to hear something, else null.
export function musicIn(alts) {
  const ns = norms(alts);
  const hit = (list) => ns.some(n => anyOf(n, list));
  const bhajan = hit(BHAJAN), song = hit(SONG);
  if (!bhajan && !song) return null;
  if (!hit(PLAY) && !ns.some(n => /\b(hai|chahiye|लगा|है|चाहिए)\b/.test(n)) && ns[0].split(' ').length > 2) return null;
  const deity = deityIn(alts);
  if (bhajan || deity) return { kind: 'bhajan', deity, query: deity ? deity.query : null };
  // "Kishore Kumar ke gaane sunao": everything before the song word is what to play
  const n = ns[0];
  const word = SONG.map(normalize).find(w => has(n, w));
  const who = toks(n.slice(0, Math.max(0, ` ${n} `.indexOf(` ${word} `) - 1))).filter(w => !FILLER.has(w)).join(' ');
  return { kind: 'song', deity: null, query: who ? `${who} ke gaane` : null };
}

// "Hanuman ji" said on its own, as the answer to "kaunse bhagwaan ka?"
export function musicAnswer(alts) {
  const d = deityIn(alts);
  if (d) return { kind: 'bhajan', deity: d, query: d.query };
  const n = norms(alts)[0] || '';
  const words = toks(n).filter(w => !FILLER.has(w) && !PLAY.map(normalize).includes(w));
  return words.length ? { kind: 'song', deity: null, query: words.join(' ') } : null;
}

// "pehla chalao", "doosra wala", "teesra": which video, 0-based; -1 for a plain "chalao / haan"
// (no bare "ek / do": "chala do" is not "the second one")
const ORD = [['pehla', 'pehli', 'pehle', 'pahla', 'first', 'पहला', 'पहली', 'पहले'], ['doosra', 'dusra', 'doosri', 'dusri', 'second', 'दूसरा', 'दूसरी'],
  ['teesra', 'tisra', 'teesri', 'third', 'तीसरा', 'तीसरी'], ['chautha', 'chotha', 'fourth', 'चौथा', 'चौथी']];
export function videoPick(alts) {
  const ns = norms(alts);
  for (let i = 0; i < ORD.length; i++) if (ns.some(n => anyOf(n, ORD[i]))) return i;
  if (ns.some(n => anyOf(n, PLAY))) return -1;
  return null;
}

export const ytWatch = (id) => `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
export const ytSearch = (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;

/* =================== internet: "tu kar de", "chalu kar do" =================== */
const DO_FOR_ME = ['tu kar de', 'tum kar do', 'aap kar do', 'aap kar dijiye', 'kar do', 'kar de', 'kar dijiye', 'chalu kar do', 'chalu karo',
  'chalu kar de', 'on kar do', 'on karo', 'aap hi kar do', 'khud kar do', 'तू कर दे', 'आप कर दो', 'कर दो', 'कर दीजिए', 'चालू कर दो', 'चालू करो', 'ऑन कर दो'];
export const asksToDoIt = (alts) => norms(alts).some(n => anyOf(n, DO_FOR_ME));

/* =================== barge-in: is the person talking over Bas Bolo? =================== */
// While Bas Bolo speaks, the microphone also hears Bas Bolo. We compare what the recognizer hears with what we are
// saying: words we said are our own echo; new words mean the person is speaking.
const DEV_FOLD = [[/[़]/g, ''], [/[ँं]/g, 'ं'], [/ये$/g, 'ए'], [/यें$/g, 'एं'], [/ी/g, 'ि'], [/ू/g, 'ु'], [/[।,.?!'"“”]/g, ' ']];
export function foldWords(text) {
  let s = String(text || '').toLowerCase();
  for (const [re, to] of DEV_FOLD) s = s.replace(re, to);
  return s.split(/\s+/).map(w => DEV_FOLD.slice(2, 4).reduce((x, [re, to]) => x.replace(re, to), w)).filter(Boolean);
}
function near(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 4) return false;
  // one letter added, dropped or changed
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}
// Words in `heard` that are not in what we are saying.
export function newWords(heard, spoken) {
  const ours = foldWords(spoken);
  return foldWords(heard).filter(w => !ours.some(o => near(w, o)));
}
const STOP_WORDS = ['ruko', 'ruk', 'ruk jao', 'bas', 'suno', 'chup', 'stop', 'wait', 'nahi', 'nahin', 'haan', 'ha', 'ek minute',
  'रुको', 'रुक', 'बस', 'सुनो', 'चुप', 'नहीं', 'हाँ', 'हां'];
const STOP_FOLDED = STOP_WORDS.flatMap(foldWords);
// true when the person is clearly speaking over us: two new words, or one new "ruko / bas / nahi / haan"
export function isBargeIn(heard, spoken) {
  const fresh = newWords(heard, spoken);
  return fresh.length >= 2 || fresh.some(w => STOP_FOLDED.includes(w));
}
// What the person said, without the beginning of our own sentence that the microphone heard first.
export function stripEcho(heard, spoken) {
  const ours = foldWords(spoken);
  const words = String(heard || '').split(/\s+/).filter(Boolean);
  let k = 0;
  while (k < words.length && foldWords(words[k]).every(w => ours.some(o => near(w, o)))) k++;
  return words.slice(k).join(' ');
}

/* =================== emergency: "madad chahiye", "tabiyat kharab hai", "bachao" =================== */
// Strong words: always an emergency. Soft ones ("madad chahiye") mean an emergency only outside a guide,
// where "madad" usually means "help me with this screen".
const SOS_STRONG = ['emergency', 'emergancy', 'imarjensi', 'imergency', 'bachao', 'bachaao', 'ambulance', 'ambulence',
  'tabiyat kharab', 'tabiyat bahut kharab', 'tabeeyat kharab', 'gir gaya', 'gir gayi', 'gir gai', 'gir gya', 'chot lag gayi',
  'chot lagi', 'saans nahi', 'sans nahi', 'seene mein dard', 'chakkar aa', 'sos',
  'इमरजेंसी', 'बचाओ', 'एम्बुलेंस', 'एंबुलेंस', 'तबीयत खराब', 'तबियत खराब', 'गिर गया', 'गिर गई', 'गिर गयी', 'चोट लग गई', 'चोट लगी',
  'सांस नहीं', 'सीने में दर्द', 'चक्कर आ'];
const SOS_SOFT = ['madad chahiye', 'madad karo', 'help chahiye', 'help karo', 'help me', 'मदद चाहिए', 'मदद करो', 'हेल्प'];
// 'strong' | 'soft' | null
export function emergencyIn(alts) {
  const ns = norms(alts);
  if (ns.some(n => anyOf(n, SOS_STRONG))) return 'strong';
  if (ns.some(n => anyOf(n, SOS_SOFT))) return 'soft';
  return null;
}

/* =================== food from a restaurant: "biryani mangwa do", "zomato se pizza order karo" =================== */
// [search word for the app, what we say, other ways people say it]
export const DISHES = [
  ['biryani', 'biryani', ['biriyani', 'biryaani', 'briyani', 'beryani', 'बिरयानी', 'बिरियानी']],
  ['pizza', 'pizza', ['piza', 'pizaa', 'पिज्जा', 'पिज़्ज़ा', 'पिज़ा']],
  ['burger', 'burger', ['bargar', 'barger', 'बर्गर']],
  ['masala dosa', 'masala dosa', ['masala dosa', 'मसाला डोसा']],
  ['dosa', 'dosa', ['dosha', 'डोसा']],
  ['idli', 'idli', ['idly', 'इडली']],
  ['thali', 'thali', ['thaali', 'थाली']],
  ['momos', 'momos', ['momo', 'मोमो', 'मोमोज', 'मोमोज़']],
  ['chole bhature', 'chole bhature', ['chhole bhature', 'chole bhature', 'छोले भटूरे']],
  ['pav bhaji', 'pav bhaji', ['paav bhaji', 'पाव भाजी']],
  ['paneer tikka', 'paneer tikka', ['पनीर टिक्का']],
  ['butter chicken', 'butter chicken', ['बटर चिकन']],
  ['chowmein', 'chowmein', ['chow mein', 'chaumin', 'chaumeen', 'noodles', 'चाउमीन', 'नूडल्स']],
  ['fried rice', 'fried rice', ['फ्राइड राइस']],
  ['samosa', 'samosa', ['samose', 'समोसा', 'समोसे']],
  ['khichdi', 'khichdi', ['khichadi', 'खिचड़ी', 'खिचडी']],
  ['dal makhani', 'dal makhani', ['daal makhani', 'दाल मखनी']],
  ['paratha', 'paratha', ['parantha', 'parathe', 'पराठा', 'पराठे']],
  ['sandwich', 'sandwich', ['sendwich', 'सैंडविच']],
  ['cake', 'cake', ['केक']],
  ['ice cream', 'ice cream', ['icecream', 'आइसक्रीम', 'आइस क्रीम']],
  ['rajma chawal', 'rajma chawal', ['राजमा चावल']],
  ['north indian', 'north indian khana', ['नॉर्थ इंडियन']],
  ['south indian', 'south indian khana', ['साउथ इंडियन']],
  ['chinese', 'chinese khana', ['चाइनीज']],
  ['sweets', 'mithai', ['mithai', 'मिठाई']],
];
const FOOD_APP = [['zomato', ['zomato', 'jomato', 'zomoto', 'जोमैटो', 'ज़ोमैटो', 'जोमाटो']], ['swiggy', ['swiggy', 'swigy', 'sviggy', 'स्विगी']]];
const ORDER_PREFIX = ['mangw', 'mangv', 'mangaa', 'mangao', 'mangai', 'mangat', 'मंगव', 'मंगा', 'मँगा', 'मंगवा', 'मंगाओ'];
const ORDER_WORD = ['order', 'ordar', 'ordr', 'oder', 'आर्डर', 'ऑर्डर', 'bhijwa', 'bhijwao', 'delivery', 'डिलीवरी'];
const EAT = ['khana hai', 'khani hai', 'khaana hai', 'khaani hai', 'khane ka man', 'khana chahiye', 'khani chahiye', 'खाना है', 'खानी है', 'खाना चाहिए'];
const FOOD_ANY = ['khana mangwa', 'khana mangwana', 'khana mangwao', 'khana mangao', 'khana order', 'food order', 'bahar se khana',
  'bahar ka khana', 'restaurant se', 'hotel se khana', 'खाना मंगवा', 'खाना मंगवाना', 'खाना मंगाओ', 'खाना ऑर्डर', 'बाहर से खाना', 'बाहर का खाना'];

// { dish: 'biryani' | '' (they want food, not said what), say, app: 'zomato' | 'swiggy' | null } or null.
// Groceries ("tamatar mangwana") and Instamart are not restaurant food.
export function foodIn(alts) {
  const ns = norms(alts);
  if (ns.some(n => /instamart|इंस्टामार्ट/.test(n))) return null;
  const app = (FOOD_APP.find(([, ws]) => ns.some(n => anyOf(n, ws))) || [null])[0];
  const ordering = ns.some(n => toks(n).some(t => ORDER_PREFIX.some(p => t.startsWith(normalize(p))) || ORDER_WORD.map(normalize).includes(t)))
    || ns.some(n => anyOf(n, EAT));
  let dish = null;
  for (const n of ns) {
    const d = DISHES.find(([q, , ws]) => has(n, q) || anyOf(n, ws));
    if (d) { dish = d; break; }
  }
  if (dish && (ordering || app)) return { dish: dish[0], say: dish[1], app };
  if (app || ns.some(n => anyOf(n, FOOD_ANY))) return { dish: '', say: '', app };
  return null;
}
// Their answer to "kya khana mangwana hai?": a dish we know, or their own words
export function dishAnswer(alts) {
  const ns = norms(alts);
  for (const n of ns) {
    const d = DISHES.find(([q, , ws]) => has(n, q) || anyOf(n, ws));
    if (d) return { dish: d[0], say: d[1] };
  }
  const words = toks(ns[0] || '').filter(w => !FILLER.has(w) && !['chahiye', 'mangwa', 'mangwao', 'mangwana', 'order', 'karo', 'khana', 'चाहिए', 'खाना'].includes(w));
  const d = words.slice(0, 3).join(' ');
  return d ? { dish: d, say: d } : null;
}

/* =================== "home par chalo": back to the start screen =================== */
const HOME = ['home screen', 'home par', 'home pe', 'home pr', 'home page', 'ghar wali screen', 'shuru se', 'shuruaat se', 'main menu',
  'pehli screen', 'होम स्क्रीन', 'होम पर', 'होम पे', 'होम पेज', 'शुरू से', 'मेन मेनू', 'पहली स्क्रीन'];
export const goHomeIn = (alts) => norms(alts).some(n => anyOf(n, HOME));
