// Directions by voice: "India Gate jaana hai", "station ka raasta batao", "मंदिर कैसे जाएं".
// Pure functions (tested). We find the place; Google Maps finds the route; the person presses Start.

const ROUTE = /(jaana|jana|jaane|jaana hai|jaayein|jaaye|jaun|jaaun|jau|chalna|le chalo|pahunchna|pahunche|pahunchu|raasta|rasta|rastaa|direction|navigation|map|जाना|जाने|जाएं|जाएँ|जाऊं|जाऊँ|चलना|ले चलो|पहुंचना|पहुँचना|पहुंचे|पहुँचूँ|रास्ता|मैप)/i;
export const isRoute = (alts) => alts.some(a => ROUTE.test(String(a)) && !/call|कॉल|phone|फोन|video|वीडियो/i.test(String(a)));

// everything after the place: "<place> ka raasta batao", "<place> kaise jaayein", "<place> jaana hai"
const TAIL = new RegExp('\\s*(?:\\b(?:mujhe|hume|humein|hamein)\\s+)?' +
  '(?:ka|ki|ke|tak|ko|par|pe|me|mein|का|की|के|तक|को|पर|पे|में)?\\s*' +
  '(?:raasta|rasta|rastaa|direction|directions|रास्ता)?\\s*' +
  '(?:kaise|kese|kis tarah|कैसे)?\\s*' +
  '(?:jaana|jana|jaane|jaayein|jaaye|jaayen|jaun|jaaun|jau|chalna|pahunchna|pahunche|le chalo|जाना|जाने|जाएं|जाएँ|जाए|जाऊं|जाऊँ|चलना|पहुंचना|पहुँचना|पहुंचे|ले चलो)?\\s*' +
  '(?:hai|hain|he|tha|batao|bataiye|bata do|dikhao|dikhaiye|dikha do|chahiye|है|हैं|था|बताओ|बताइए|बता दो|दिखाओ|दिखाइए|दिखा दो|चाहिए)?\\s*[.?!।]*$', 'i');
const HEAD = /^(?:mujhe|hume|humein|hamein|zara|jara|please|ji|मुझे|हमें|ज़रा|जरा)\s+/i;
const VAGUE = /^(?:kahin|kahi|kidhar|kaha|kahan|bahar|कहीं|किधर|कहाँ|कहां|बाहर|map|maps|मैप|google map|गूगल मैप)$/i;

/** -> { place: 'India Gate'|null, mode: 'walk'|'transit'|'drive' } */
export function parseRoute(alts) {
  const all = alts.map(a => String(a).trim());
  const mode = all.some(a => /paidal|pedal|walk|पैदल/i.test(a)) ? 'walk'
    : all.some(a => /bus|metro|train|बस|मेट्रो|ट्रेन/i.test(a)) ? 'transit' : 'drive';
  for (const a of all) {
    let p = a.replace(/(^|\s)(paidal|pedal|walk karke|bus se|metro se|पैदल|बस से|मेट्रो से)(?=\s|$)/gi, ' ').replace(/\s+/g, ' ').trim();
    for (let i = 0; i < 3; i++) p = p.replace(HEAD, '');
    let prev;
    do { prev = p; p = p.replace(TAIL, '').trim(); } while (p && p !== prev);
    p = p.replace(/\s+(ka|ki|ke|tak|ko|का|की|के|तक|को)$/i, '').trim();
    if (/^(ghar|apne ghar|घर|अपने घर)$/i.test(p)) p = 'Home'; // the home saved in Google Maps
    if (p && !VAGUE.test(p) && p.split(/\s+/).length <= 6) return { place: p, mode };
  }
  return { place: null, mode };
}
