// Reading a real shop's screen (Blinkit), as sent by the Android app's GuideService.
// Pure functions only: what to search, which products match, how many packs, what to say.
// The conversation that uses them lives in app.js ("5. the real shop").

// What to type in the shop's search box, per item / category id.
export const SHOP_TERM = {
  tomato: 'tomato', onion: 'onion', potato: 'potato', milk: 'milk', bread: 'bread',
  agarbatti: 'agarbatti', diya: 'diya', kapoor: 'camphor', notebook: 'notebook', pen: 'pen', tea: 'tea',
};
// A product is the thing asked for only if its name says so ...
const MATCH = {
  tomato: /tomato|tamatar/i, onion: /onion|pyaz/i, potato: /potato|aloo/i, milk: /\bmilk\b/i, bread: /\bbread\b/i,
  agarbatti: /agarbatti|incense/i, diya: /\bdiyas?\b|\bdiye\b/i, kapoor: /camphor|kapoor/i,
  notebook: /notebook|note book|register|copy/i, pen: /\bpens?\b/i, tea: /\btea\b|chai/i,
};
// ... and it is not something made from it (tomato ketchup is not tomato).
const NOT = /ketchup|sauce|pur[eé]e|chutney|soup|paste|powder|seeds?\b|chips|pickle|achar|masala|flavou?r|shake|biscuit|cake|sandwich|toast|rusk|refill|holder|stand|spray|cherry tomato/i;

const toBase = (v, u) => (/^(kg|l|ltr|litre)$/.test(u) ? v * 1000 : v);
const unitOf = (u) => (/^(g|gm|kg)$/.test(u) ? 'g' : /^(ml|l|ltr|litre)$/.test(u) ? 'ml' : 'pc');
const UNIT = '(kg|gm|g|ml|ltr|litre|l)\\b';

/** "500 g" -> {amt: 500, unit: 'g'}; "2 x 500 g" -> 1000 g; "1 pc (approx. 200-250 g)" -> 225 g; "6 pcs" -> 6 pc. */
export function sizeOf(size = '') {
  const s = String(size).toLowerCase().replace(/,/g, '');
  let m = new RegExp(`(\\d+)\\s*[x×]\\s*(\\d+(?:\\.\\d+)?)\\s*${UNIT}`).exec(s);
  if (m) return { amt: +m[1] * toBase(+m[2], m[3]), unit: unitOf(m[3]) };
  m = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*-\\s*(\\d+(?:\\.\\d+)?)\\s*${UNIT}`).exec(s);
  if (m) return { amt: toBase((+m[1] + +m[2]) / 2, m[3]), unit: unitOf(m[3]) };
  m = new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${UNIT}`).exec(s);
  if (m) return { amt: toBase(+m[1], m[2]), unit: unitOf(m[2]) };
  m = /(\d+)\s*(pcs?|pieces?|units?|n)\b/.exec(s);
  if (m) return { amt: +m[1], unit: 'pc' };
  return null;
}

/** How much the person asked for, in the shop's units. item: nlu.js ITEMS entry (null for catalogue things). */
export function needOf(item, qty) {
  if (item?.kind === 'weight') return { amt: qty * 1000, unit: 'g' };
  if (item?.kind === 'volume') return { amt: qty * 1000, unit: 'ml' };
  return { amt: qty || 1, unit: 'pack' };
}

/** Packs of `size` that make up `need`: 1 kg from 500 g = 2; 1.5 kg from 1 kg = 2; 1 kg from ~225 g pieces = 4. */
export function packsFor(need, size) {
  if (need.unit === 'pack') return Math.max(1, Math.round(need.amt));
  if (!size || size.unit !== need.unit || !size.amt) return 1;
  const r = need.amt / size.amt;
  return Math.max(1, r - Math.floor(r) < 0.25 ? Math.floor(r) : Math.ceil(r));
}

export function relevant(p, id) {
  const name = `${p.name || ''}`;
  if (!name || !(p.price > 0) || p.ad) return false;
  if (/out of stock|sold out|unavailable/i.test(`${p.left || ''}`)) return false;
  if (MATCH[id] && !MATCH[id].test(name)) return false;
  return !NOT.test(name);
}

/** "Desi Tomato (Tamatar) - Local" -> "Desi Tomato" (short enough to say aloud). */
export function shortName(name = '') {
  const s = String(name).replace(/\(.*?\)/g, ' ').split(/\s[-–|]\s|,/)[0].replace(/\s+/g, ' ').trim();
  return s.split(' ').slice(0, 4).join(' ');
}

/** "500 g" -> "500 gram", "1 kg" -> "1 kilo", "6 pcs" -> "6 piece" (for speaking). */
export function sizeSay(size = '') {
  return String(size).replace(/\(.*?\)/g, ' ')
    .replace(/(\d)\s*kg\b/gi, '$1 kilo').replace(/(\d)\s*(g|gm)\b/gi, '$1 gram')
    .replace(/(\d)\s*(l|ltr)\b/gi, '$1 litre').replace(/(\d)\s*pcs?\b/gi, '$1 piece')
    .replace(/\s*[x×]\s*/g, ' ke ').replace(/\s+/g, ' ').trim();
}

/** One product as an option to offer: what it costs for the whole need. */
export function asOption(p, need) {
  const size = sizeOf(p.size) || sizeOf(p.name);
  const packs = packsFor(need, size);
  const say = shortName(p.name);
  return {
    key: p.key, name: p.name, size: p.size || '', price: p.price, qty: p.qty || 0, inCart: !!p.inCart,
    packs, total: Math.round(p.price * packs), brand: say, say,
    perUnit: size && size.amt ? p.price / size.amt : Infinity,
    packText: /\b(pc|pcs|piece)\b/i.test(p.size || '') && size?.unit === 'g'
      ? `${packs} piece, lagbhag ${Math.round(size.amt * packs / 50) * 50} gram` // loose sabzi sold by the piece
      : packs > 1 ? `${sizeSay(p.size)} ke ${packs} packet` : sizeSay(p.size),
    // the same facts for the English / Kannada line (app.js packT)
    pack: /\b(pc|pcs|piece)\b/i.test(p.size || '') && size?.unit === 'g'
      ? { kind: 'piece', packs, grams: Math.round(size.amt * packs / 50) * 50 } : { kind: packs > 1 ? 'multi' : 'one', packs },
  };
}

/** The products worth offering, cheapest for the whole need first. budget: {max} etc. from brain.js (optional). */
export function rank(products, { id, need, budget } = {}) {
  let opts = (products || []).filter(p => relevant(p, id)).map(p => asOption(p, need));
  if (budget && !budget.any && !budget.cheap) {
    const fits = opts.filter(o => o.total >= (budget.min ?? 0) - 5 && o.total <= (budget.max ?? Infinity) + 5);
    if (fits.length) opts = fits;
  }
  // same name and size twice (lists repeat) -> once
  const seen = new Set();
  opts = opts.filter(o => { const k = `${o.name}|${o.size}|${o.price}`; if (seen.has(k)) return false; seen.add(k); return true; });
  return opts.sort((a, b) => a.total - b.total || a.perUnit - b.perUnit);
}

/** The same product on a later screen (keys change as the list scrolls). */
export function same(p, o) {
  return !!p && !!o && p.name === o.name && (p.size || '') === (o.size || '');
}

/** In the "options" sheet (Pack of 1 / Pack of 2): the variant that covers the need for the least money. */
export function bestVariant(products, need) {
  const opts = (products || []).filter(p => p.price > 0).map(p => asOption(p, need));
  return opts.sort((a, b) => a.total - b.total || a.packs - b.packs)[0] || null;
}

/** The click-to-chat text for the helper. The person presses Send themselves. */
export function waText({ list, shop = 'Blinkit', total }) {
  return `Meri list: ${list}, ${shop} pe${total ? ` ₹${total}` : ''}. Theek hai?`;
}
export function waLink(number, text) {
  const d = String(number || '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  return d.length === 10 ? `https://wa.me/91${d}?text=${encodeURIComponent(text)}` : null;
}

/** The profile saved by the onboarding (on this phone only). */
export function profile() {
  try { return JSON.parse(localStorage.getItem('bb.profile') || 'null') || {}; } catch { return {}; }
}
