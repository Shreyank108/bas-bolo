// Bas Bolo — the voice.
// 1) A warm neural Hindi voice (Swara) from /api/tts, when that service is reachable.
// 2) Otherwise the device's own Hindi voice (best one available).
// Either way the sentence is spoken in Devanagari: Hindi voices read Roman Hinglish like English,
// which is what makes them sound robotic. The screen keeps the Roman text.

const DICT = {
  aadha: 'आधा', aaj: 'आज', aakar: 'आकर', aalu: 'आलू', aane: 'आने', aap: 'आप', aapka: 'आपका', aapki: 'आपकी',
  aapke: 'आपके', aapko: 'आपको', aapne: 'आपने', aaram: 'आराम', aas: 'आस', aaya: 'आया', ab: 'अब', abhi: 'अभी',
  address: 'एड्रेस', agarbatti: 'अगरबत्ती', agli: 'अगली', allow: 'अलाउ', android: 'एंड्रॉइड', apne: 'अपने',
  app: 'ऐप', aur: 'और', awaaz: 'आवाज़', baar: 'बार', baat: 'बात', badhiya: 'बढ़िया', bahut: 'बहुत', bar: 'बार',
  bas: 'बस', bataiye: 'बताइए', batata: 'बताता', beta: 'बेटा', beti: 'बेटी', bhej: 'भेज', bhejo: 'भेजो', bhi: 'भी',
  bhugtaan: 'भुगतान', blinkit: 'ब्लिंकिट', boliye: 'बोलिए', bolo: 'बोलो', bread: 'ब्रेड', browser: 'ब्राउज़र',
  button: 'बटन', call: 'कॉल', camera: 'कैमरा', cash: 'कैश', chahiye: 'चाहिए', chalta: 'चलता', chamakta: 'चमकता',
  checkout: 'चेकआउट', cheez: 'चीज़', chrome: 'क्रोम', chun: 'चुन', chuniye: 'चुनिए', computer: 'कंप्यूटर',
  daal: 'डाल', daaliye: 'डालिए', dabaiye: 'दबाइए', dabana: 'दबाना', dabaye: 'दबाए', dabba: 'डब्बा', dedh: 'डेढ़',
  delivery: 'डिलीवरी', dhai: 'ढाई', dibba: 'डिब्बा', dijiye: 'दीजिए', dikhao: 'दिखाओ', dikhata: 'दिखाता',
  diya: 'दिया', diye: 'दीये', do: 'दो', dobara: 'दोबारा', doodh: 'दूध', dukaan: 'दुकान', ek: 'एक', gaya: 'गया',
  ghar: 'घर', google: 'गूगल', gram: 'ग्राम', haan: 'हाँ', hai: 'है', hain: 'हैं', ho: 'हो', hon: 'हों', hoon: 'हूँ',
  hoti: 'होती', hua: 'हुआ', ijazat: 'इजाज़त', is: 'इस', itna: 'इतना', ja: 'जा', jab: 'जब', jaise: 'जैसे', ji: 'जी',
  jis: 'जिस', jo: 'जो', ka: 'का', kabhi: 'कभी', kadam: 'कदम', kaha: 'कहा', kapoor: 'कपूर', kar: 'कर',
  karne: 'करने', karni: 'करनी', karoon: 'करूँ', karta: 'करता', karte: 'करते', kaunsi: 'कौनसी', ke: 'के',
  khatam: 'ख़त्म', khojiye: 'खोजिए', kholiye: 'खोलिए', kholna: 'खोलना', kholo: 'खोलो', kholoon: 'खोलूँ', khud: 'ख़ुद',
  khul: 'खुल', ki: 'की', kijiye: 'कीजिए', kilo: 'किलो', kisi: 'किसी', kisse: 'किससे', kitna: 'कितना',
  kitni: 'कितनी', ko: 'को', koi: 'कोई', koshish: 'कोशिश', kripya: 'कृपया', kuch: 'कुछ', kul: 'कुल', kya: 'क्या',
  laakar: 'लाकर', laal: 'लाल', lag: 'लग', lagbhag: 'लगभग', li: 'ली', litre: 'लीटर', liye: 'लिए', local: 'लोकल',
  maaf: 'माफ़', madad: 'मदद', main: 'मैं', mangaya: 'मँगाया', mangwana: 'मँगवाना', mangwane: 'मँगवाने', mat: 'मत',
  meena: 'मीना', mein: 'में', mic: 'माइक', mil: 'मिल', mila: 'मिला', milaakar: 'मिलाकर',mili: 'मिली',
  mujhe: 'मुझे', munh: 'मुँह', naam: 'नाम', nahi: 'नहीं', namaste: 'नमस्ते', neeche: 'नीचे', on: 'ऑन',
  online: 'ऑनलाइन', order: 'ऑर्डर', otp: 'ओटीपी', paas: 'पास', paav: 'पाव', packet: 'पैकेट', paise: 'पैसे',
  par: 'पर', pauna: 'पौना', peeche: 'पीछे', pehchaan: 'पहचान', phir: 'फिर', phone: 'फ़ोन', pichli: 'पिछली',
  pin: 'पिन', plus: 'प्लस', poochna: 'पूछना', poochta: 'पूछता', poochunga: 'पूछूँगा', pota: 'पोता', pote: 'पोते',
  purana: 'पुराना', pyaaz: 'प्याज़', raha: 'रहा', rahi: 'रही', raju: 'राजू', right: 'राइट', ruk: 'रुक',
  rupaye: 'रुपये', saaman: 'सामान', saath: 'साथ', sab: 'सब', sabse: 'सबसे', sahi: 'सही', sakta: 'सकता',
  samajh: 'समझ', sasta: 'सस्ता', sava: 'सवा', se: 'से', set: 'सेट', shabaash: 'शाबाश', shor: 'शोर', sirf: 'सिर्फ़',
  store: 'स्टोर', sun: 'सुन', sunna: 'सुनना', suresh: 'सुरेश', tamatar: 'टमाटर', tasveer: 'तस्वीर',
  tayyar: 'तैयार', tha: 'था', thaile: 'थैले', theek: 'ठीक', thoda: 'थोड़ा', to: 'तो', upar: 'ऊपर', upi: 'यूपीआई',
  us: 'उस', use: 'उसे', uska: 'उसका', uski: 'उसकी', video: 'वीडियो', wahan: 'वहाँ', wala: 'वाला', walon: 'वालों',
  wahi: 'वही', wapas: 'वापस', whatsapp: 'व्हाट्सऐप', ya: 'या', yaad: 'याद', yahan: 'यहाँ', ye: 'ये', yeh: 'यह', zaroor: 'ज़रूर',
  zepto: 'ज़ेप्टो',
  // shopping conversation + guide
  aa: 'आ', aage: 'आगे', aakhri: 'आख़िरी', aasaani: 'आसानी', aati: 'आती', accha: 'अच्छा', achha: 'अच्छा', achhi: 'अच्छी',
  alag: 'अलग', andar: 'अंदर', apps: 'ऐप्स', available: 'अवेलेबल', bacha: 'बचा', badh: 'बढ़', badhein: 'बढ़ें',
  behtar: 'बेहतर', bilkul: 'बिल्कुल', bolkar: 'बोलकर', bolne: 'बोलने', budget: 'बजट', by: 'बाय', cart: 'कार्ट',
  chai: 'चाय', chalu: 'चालू', chikna: 'चिकना', company: 'कंपनी', copies: 'कॉपियाँ', copy: 'कॉपी', daalein: 'डालें',
  daam: 'दाम', dabaa: 'दबा', dabaakar: 'दबाकर', dein: 'दें', dekh: 'देख', dekhein: 'देखें', dekhiye: 'देखिए',
  dekhoon: 'देखूँ', dene: 'देने', deta: 'देता', dete: 'देते', dheema: 'धीमा', dhoondh: 'ढूँढ', dikh: 'दिख',
  dikha: 'दिखा', dikhega: 'दिखेगा', dikhne: 'दिखने', dono: 'दोनों', doosre: 'दूसरे', failti: 'फैलती', gaadha: 'गाढ़ा',
  gaye: 'गए', gayi: 'गई', gola: 'गोला', gole: 'गोले', halke: 'हल्के', halki: 'हल्की', hi: 'ही', humare: 'हमारे',
  inmein: 'इनमें', internet: 'इंटरनेट', ise: 'इसे', iske: 'इसके', jaane: 'जाने', jaate: 'जाते', jaldi: 'जल्दी',
  jud: 'जुड़', kaagaz: 'काग़ज़', kahun: 'कहूँ', kaun: 'कौन', kholta: 'खोलता', kitne: 'कितने', lagta: 'लगता', le: 'ले',
  lijiye: 'लीजिए', likh: 'लिख', likhawat: 'लिखावट', likhta: 'लिखता', log: 'लोग', maine: 'मैंने', meri: 'मेरी',
  minute: 'मिनट', mota: 'मोटा', mudte: 'मुड़ते', nateeje: 'नतीजे', notebook: 'नोटबुक', paaya: 'पाया', pack: 'पैक',
  page: 'पेज', pahunch: 'पहुँच', patla: 'पतला', patti: 'पत्ती', peela: 'पीला', peele: 'पीले', pehla: 'पहला',
  pehle: 'पहले', pen: 'पेन', poochhiye: 'पूछिए', poochhna: 'पूछना', quality: 'क्वालिटी', rahe: 'रहे', rahunga: 'रहूँगा',
  rang: 'रंग', roz: 'रोज़', sach: 'सच', sakte: 'सकते', salah: 'सलाह', sasti: 'सस्ती', screen: 'स्क्रीन', search: 'सर्च',
  seva: 'सेवा', si: 'सी', spiral: 'स्पाइरल', star: 'स्टार', step: 'स्टेप', sundar: 'सुंदर', suniye: 'सुनिए',
  swaad: 'स्वाद', syahi: 'स्याही', taaki: 'ताकि', tak: 'तक', tez: 'तेज़', thodi: 'थोड़ी', uske: 'उसके', wale: 'वाले',
  wali: 'वाली', woh: 'वो', yahin: 'यहीं', zaroorat: 'ज़रूरत', zyada: 'ज़्यादा',
  baad: 'बाद', badhiye: 'बढ़िए', brave: 'ब्रेव', chalti: 'चलती', der: 'देर', dukaanon: 'दुकानों', kam: 'कम', mile: 'मिले',
  paaye: 'पाए', payment: 'पेमेंट', pehchaanne: 'पहचानने', sa: 'सा', service: 'सर्विस', settings: 'सेटिंग्स', dukaanein: 'दुकानें', karke: 'करके', khulengi: 'खुलेंगी', saste: 'सस्ते', mere: 'मेरे', hisaab: 'हिसाब', instamart: 'इंस्टामार्ट', gulaabi: 'गुलाबी', pal: 'पल', swiggy: 'स्विगी', kaunsa: 'कौनसा', lena: 'लेना', usi: 'उसी', di: 'दी', lage: 'लगे', dekhta: 'देखता', password: 'पासवर्ड', tomato: 'टोमैटो', desi: 'देसी', onion: 'अनियन', potato: 'पोटैटो', milk: 'मिल्क', fresh: 'फ्रेश', hybrid: 'हाइब्रिड', doosra: 'दूसरा', add: 'ऐड', view: 'व्यू', number: 'नंबर', asli: 'असली', chahta: 'चाहता', usme: 'उसमें', dikhana: 'दिखाना', aaiye: 'आइए', saamne: 'सामने', rahega: 'रहेगा', hare: 'हरे', list: 'लिस्ट', taiyaar: 'तैयार', doon: 'दूँ', bhejne: 'भेजने', send: 'सेंड', dabayenge: 'दबाएँगे', pata: 'पता', karein: 'करें', patte: 'पत्ते', kis: 'किस', bhasha: 'भाषा', karna: 'करना', chahenge: 'चाहेंगे', hindi: 'हिंदी', hinglish: 'हिंग्लिश', english: 'इंग्लिश', kannada: 'कन्नड़', bulaaun: 'बुलाऊँ', dhanyavaad: 'धन्यवाद', umar: 'उमर', zaroori: 'ज़रूरी', chhodo: 'छोड़ो', keh: 'कह', saal: 'साल', atak: 'अटक', maangoon: 'माँगूँ', unka: 'उनका', ank: 'अंक', bol: 'बोल', shuru: 'शुरू', dabakar: 'दबाकर', chal: 'चल', likhkar: 'लिखकर', bhariye: 'भरिए', bhar: 'भर', sunne: 'सुनने', kahin: 'कहीं', parde: 'पर्दे', khaali: 'खाली', pachchees: 'पच्चीस', dhoondhta: 'ढूँढता', namoone: 'नमूने', piece: 'पीस', unhe: 'उन्हें', padhta: 'पढ़ता',soch: 'सोच', tab: 'तब', vikalp: 'विकल्प', contacts: 'कॉन्टैक्ट्स', dhoondhne: 'ढूँढने', agle: 'अगले', kaunse: 'कौनसे', teesra: 'तीसरा', hota: 'होता', dikhaunga: 'दिखाऊँगा', jaayegi: 'जाएगी', hara: 'हरा', raasta: 'रास्ता', dikhaun: 'दिखाऊँ', maps: 'मैप्स', ban: 'बन', start: 'स्टार्ट', batayega: 'बताएगा', kahan: 'कहाँ', jaana: 'जाना', jagah: 'जगह', india: 'इंडिया', gate: 'गेट', hospital: 'हॉस्पिटल', gaadi: 'गाड़ी', paidal: 'पैदल', metro: 'मेट्रो', bus: 'बस', helper: 'हेल्पर', lagaun: 'लगाऊँ', likha: 'लिखा',
  farak: 'फ़र्क', mangwaiye: 'मँगवाइए', milte: 'मिलते', pahunchati: 'पहुँचाती', sabzi: 'सब्ज़ी', teen: 'तीन', teeno: 'तीनों',
  dekhte: 'देखते', lenge: 'लेंगे', rehne: 'रहने', lete: 'लेते', chuniyega: 'चुनिएगा', baari: 'बारी', cheet: 'चीत', dhoondhiye: 'ढूँढिए', isme: 'इसमें', jaaye: 'जाए',
  time: 'टाइम', dabbe: 'डब्बे', kholoon: 'खोलूँ', taaza: 'ताज़ा', phal: 'फल',
  // made-up shops and brands in the demo
  jhatpat: 'झटपट', turant: 'तुरंत', pados: 'पड़ोस',
  akshar: 'अक्षर', assam: 'असम', bazaar: 'बाज़ार', chuski: 'चुस्की', gold: 'गोल्ड', kalam: 'कलम', lekhni: 'लेखनी', likho: 'लिखो',
  rekha: 'रेखा', sahyadri: 'सह्याद्रि', saral: 'सरल', sulekh: 'सुलेख',
  // recipes, bhajans, YouTube, internet
  banana: 'बनाना', bana: 'बना', sikhata: 'सिखाता', vidhi: 'विधि', iski: 'इसकी', bataunga: 'बताऊँगा', agla: 'अगला',
  youtube: 'यूट्यूब', khol: 'खोल', aana: 'आना', dikhane: 'दिखाने', chalaoon: 'चलाऊँ', pasand: 'पसंद', achhe: 'अच्छे',
  bhajan: 'भजन', bhagwaan: 'भगवान', gaana: 'गाना', gaane: 'गाने', gaayak: 'गायक', purane: 'पुराने', ghazal: 'ग़ज़ल',
  shri: 'श्री', hanuman: 'हनुमान', krishna: 'कृष्ण', shiv: 'शिव', ram: 'राम', ganesh: 'गणेश', durga: 'दुर्गा', maa: 'माँ',
  sai: 'साईं', baba: 'बाबा', lakshmi: 'लक्ष्मी', lata: 'लता', mangeshkar: 'मंगेशकर', kishore: 'किशोर', kumar: 'कुमार',
  mohammed: 'मोहम्मद', rafi: 'रफ़ी', band: 'बंद', kahein: 'कहें', wi: 'वाई', fi: 'फ़ाई', mobile: 'मोबाइल', data: 'डेटा',
  // Bas Bolo speaks as a woman: feminine first-person forms
  bulati: 'बुलाती', bulaungi: 'बुलाऊँगी', badalna: 'बदलना', badal: 'बदल', badla: 'बदला', maangti: 'माँगती', maangungi: 'माँगूँगी', kiska: 'किसका', rakhun: 'रखूँ', rakhni: 'रखनी', hone: 'होने', chahein: 'चाहें', keyboard: 'कीबोर्ड', save: 'सेव',
  ne: 'ने', uthaya: 'उठाया', paayi: 'पाई', daalne: 'डालने', sakti: 'सकती', karti: 'करती', deti: 'देती', batati: 'बताती', dekhti: 'देखती', chahti: 'चाहती', kholti: 'खोलती',
  sikhati: 'सिखाती', dhoondhti: 'ढूँढती', dikhati: 'दिखाती', poochti: 'पूछती', padhti: 'पढ़ती', dabati: 'दबाती',
  poochungi: 'पूछूँगी', dikhaungi: 'दिखाऊँगी', badhungi: 'बढ़ूँगी', rahungi: 'रहूँगी', jaungi: 'जाऊँगी', karungi: 'करूँगी', bataungi: 'बताऊँगी',
  aate: 'आते', badhunga: 'बढ़ूँगा', shayad: 'शायद', signal: 'सिग्नल', kamzor: 'कमज़ोर',
  ghabraiye: 'घबराइए', lagaoon: 'लगाऊँ', emergency: 'इमरजेंसी', message: 'मैसेज', bhejoon: 'भेजूँ', chala: 'चला', jaayega: 'जाएगा',
  laga: 'लगा', paneer: 'पनीर', kaise: 'कैसे', banate: 'बनाते', sunaao: 'सुनाओ', shreyank: 'श्रेयांक',
  biryani: 'बिरयानी', mangwa: 'मंगवा', zomato: 'ज़ोमैटो', pizza: 'पिज़्ज़ा', karo: 'करो', item: 'आइटम', dish: 'डिश', restaurant: 'रेस्टोरेंट', restaurants: 'रेस्टोरेंट्स', hatana: 'हटाना', replace: 'रिप्लेस', khana: 'खाना', kholkar: 'खोलकर', har: 'हर', daalwa: 'डलवा', karunga: 'करूँगा', dosa: 'डोसा', thali: 'थाली', dikhe: 'दिखे', maang: 'मांग', see: 'सी', all: 'ऑल', dikhenge: 'दिखेंगे', menu: 'मेनू', yahi: 'यही', ungli: 'उंगली', khiskaiye: 'खिसकाइए', aaye: 'आए', size: 'साइज़', extra: 'एक्स्ट्रा', chuna: 'चुना', pada: 'पड़ा', naya: 'नया', padega: 'पड़ेगा', saved: 'सेव्ड', na: 'ना', pate: 'पते', apna: 'अपना', dhyan: 'ध्यान', daalna: 'डालना', chunenge: 'चुनेंगे', dabane: 'दबाने', pakka: 'पक्का', hoga: 'होगा', lagenge: 'लगेंगे', wahin: 'वहीं', aayega: 'आएगा', jaunga: 'जाऊँगा', chhota: 'छोटा', khula: 'खुला', khulega: 'खुलेगा', home: 'होम', agar: 'अगर', mithai: 'मिठाई', burger: 'बर्गर', momos: 'मोमोज़', idli: 'इडली', chowmein: 'चाउमीन', samosa: 'समोसा', khichdi: 'खिचड़ी', paratha: 'पराठा', sandwich: 'सैंडविच', cake: 'केक',
  // profile page
  jaankari: 'जानकारी', badalni: 'बदलनी', likhiye: 'लिखिए', reh: 'रह', rishta: 'रिश्ता', apni: 'अपनी', hue: 'हुए',
  galat: 'ग़लत', batani: 'बतानी', pichhli: 'पिछली', mitaani: 'मिटानी', mita: 'मिटा', kamla: 'कमला', rahul: 'राहुल', devi: 'देवी',
};

import * as I from './i18n.js';

export const missing = new Set(); // words with no Devanagari yet (checked by the e2e test)

// Phrases learnt at run time (product and option names from Claude, with their Devanagari form).
const PHRASES = [];
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function learn(roman, hindi) {
  if (!roman || !hindi || /[A-Za-z]/.test(hindi)) return;
  const r = roman.toLowerCase().trim();
  if (PHRASES.some(p => p[0] === r)) return;
  PHRASES.push([r, hindi.trim()]);
  PHRASES.sort((a, b) => b[0].length - a[0].length);
}

export function toDevanagari(text) {
  let s = String(text);
  for (const [r, hindi] of PHRASES) s = s.replace(new RegExp(`(^|[^A-Za-z])${escRe(r)}(?![A-Za-z])`, 'gi'), `$1${hindi}`);
  return s
    .replace(/\(([^)]*)\)/g, ', $1,')
    .replace(/['"“”]/g, '')
    .replace(/[A-Za-z]+/g, (w) => {
      const d = DICT[w.toLowerCase()];
      if (!d) missing.add(w.toLowerCase());
      return d || w;
    })
    .replace(/\s+,/g, ',').replace(/,\s*([.?!])/g, '$1').replace(/\s+/g, ' ').trim();
}

/** What the voice reads: Hindi / Hinglish -> Devanagari for the Hindi voice; English and Kannada as written. */
export function speechText(text) {
  if (I.isHindi()) return toDevanagari(text);
  return String(text).replace(/\(([^)]*)\)/g, ', $1,').replace(/["“”]|(?<!\p{L})['‘’]|['‘’](?!\p{L})/gu, '').replace(/\s+,/g, ',').replace(/,\s*([.?!])/g, '$1').replace(/\s+/g, ' ').trim();
}
// `spoken` is an exact Devanagari line for the Hindi voice; in English / Kannada we read the line itself
const sourceOf = (text, spoken) => (I.isHindi() ? spoken || text : spoken && !/[\u0900-\u097F]/.test(spoken) ? spoken : text);

/* ---------- device voice (fallback) ---------- */
const synth = window.speechSynthesis;
const deviceVoices = {}; // language prefix (hi / en / kn) -> voice
function pickVoice() {
  const all = synth ? synth.getVoices() : [];
  for (const pre of ['hi', 'en', 'kn']) {
    const vs = all.filter(v => new RegExp(`^${pre}`, 'i').test(v.lang));
    const inIndia = vs.filter(v => /IN$/i.test(v.lang.replace('_', '-')));
    const pool = inIndia.length ? inIndia : vs;
    deviceVoices[pre] = pool.find(v => /natural|online|neural/i.test(v.name)) || pool.find(v => /google/i.test(v.name)) || pool[0] || null;
  }
}
if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; }

/* ---------- neural voice ---------- */
// swara = hi-IN, neerja = en-IN, sapna = kn-IN (api/tts.py)
let neuralOff = window.BASBOLO_TTS === 'browser';
let neuralFails = 0;
const audio = new Audio();
audio.preload = 'auto';
const clips = new Map(); // key -> Promise<objectURL>

// Swara is already calm; slowing her a lot makes her drag. 0.85 -> -6%, 0.78 (60+) -> -9%, 0.7 -> -12%
const pct = (rate) => Math.round((rate - 1) * 40);

// One clip per sentence: the first one plays while the rest are still being made, long answers never hit the
// server's 400-character limit (which used to drop us to the robotic device voice), and sentence ends get a natural pause.
export function chunks(dev) {
  const parts = String(dev).split(/(?<=[.?!।])\s+/).map(x => x.trim()).filter(Boolean);
  const out = [];
  for (const p of parts) {
    const last = out[out.length - 1];
    if (last && (last.length < 28 || p.length < 12) && last.length + p.length < 220) out[out.length - 1] = `${last} ${p}`;
    else out.push(p);
  }
  // a very long sentence: split at commas so each piece stays well under the limit
  return out.flatMap(c => (c.length <= 300 ? [c] : c.split(/(?<=,)\s+/).reduce((acc, x) => {
    if (acc.length && acc[acc.length - 1].length + x.length < 280) acc[acc.length - 1] += ` ${x}`; else acc.push(x);
    return acc;
  }, [])));
}
const keyOf = (dev, rate) => `${I.ttsVoice()}|${pct(rate)}|${dev}`;

function fetchClip(dev, rate) {
  const key = keyOf(dev, rate);
  if (clips.has(key)) return clips.get(key);
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  const p = fetch(`api/tts?v=${I.ttsVoice()}&r=${pct(rate)}&t=${encodeURIComponent(dev)}`, { signal: ctl.signal })
    .then(r => {
      if (!r.ok || !(r.headers.get('content-type') || '').includes('audio')) throw new Error('tts ' + r.status);
      return r.blob();
    })
    .then(b => URL.createObjectURL(b))
    .finally(() => clearTimeout(timer));
  p.catch(() => clips.delete(key));
  clips.set(key, p);
  return p;
}

// Warm up sentences we are about to need, so the first word plays without a wait.
export function prefetch(texts, rate = 0.85) {
  if (neuralOff) return;
  for (const t of texts) for (const c of chunks(speechText(t))) fetchClip(c, rate).catch(() => {});
}

// Must run inside a tap, so phones allow audio later on.
export function unlock() {
  try {
    audio.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=';
    audio.play().catch(() => {});
  } catch { /* ignore */ }
  if (synth) synth.cancel();
}

let token = 0;
let finishCurrent = null;

export function stop() {
  token++;
  audio.pause();
  if (synth) synth.cancel();
  if (finishCurrent) finishCurrent();
}

// Resolves when the sentence has been spoken (or stopped).
// `spoken`: an exact Devanagari version to read aloud (Claude's answers come with one).
export function speak(text, rate = 0.85, spoken = null) {
  stop();
  const my = ++token;
  const dev = speechText(sourceOf(text, spoken));
  return new Promise((resolve) => {
    let done = false;
    const finish = () => { if (done) return; done = true; if (finishCurrent === finish) finishCurrent = null; resolve(); };
    finishCurrent = finish;
    const useDevice = () => { if (my === token) speakDevice(dev, rate, finish); else finish(); };
    if (neuralOff) return useDevice();
    const parts = chunks(dev);
    const urls = parts.map(c => fetchClip(c, rate)); // all at once; played in order
    urls.forEach(u => u.catch(() => {}));
    const playFrom = (i) => {
      if (my !== token) return finish();
      if (i >= parts.length) return finish();
      // if Swara fails half way, say the rest with the device voice instead of stopping
      const rest = () => { if (my === token) speakDevice(parts.slice(i).join(' '), rate, finish); else finish(); };
      urls[i].then((url) => {
        if (my !== token) return finish();
        // Never get stuck on a clip: on a phone something else can take the audio (a call, another app, the
        // recognizer) and then 'ended' never comes, and Bas Bolo would wait forever without listening again.
        let moved = false, guard = null;
        const next = () => { if (moved) return; moved = true; clearTimeout(guard); playFrom(i + 1); };
        const arm = (ms) => { clearTimeout(guard); guard = setTimeout(() => { if (my === token) next(); else clearTimeout(guard); }, ms); };
        audio.onended = next;
        audio.onerror = () => { if (moved) return; moved = true; clearTimeout(guard); neuralFail(); rest(); };
        audio.onloadedmetadata = () => {
          const d = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 12;
          arm(d * 1000 + 2500);
        };
        // paused by someone else (not by stop(), which changes the token): carry on once, else move on
        audio.onpause = () => {
          if (my !== token || moved || audio.ended) return;
          setTimeout(() => { if (my === token && !moved && audio.paused && !audio.ended) audio.play().catch(next); }, 350);
        };
        arm(15000);
        audio.src = url;
        audio.play().then(() => { neuralFails = 0; }).catch(() => { if (moved) return; moved = true; clearTimeout(guard); rest(); });
      }).catch(() => { neuralFail(); rest(); });
    };
    playFrom(0);
  });
}
function neuralFail() { if (++neuralFails >= 2) neuralOff = true; }

function speakDevice(dev, rate, finish) {
  if (!synth) return finish();
  synth.cancel();
  const u = new SpeechSynthesisUtterance(dev);
  u.lang = I.deviceLang(); u.rate = rate; u.pitch = 1;
  const v = deviceVoices[u.lang.slice(0, 2)];
  if (v) u.voice = v;
  const t = setTimeout(finish, 1500 + (dev.length * 110) / rate); // Chrome sometimes never fires onend
  u.onend = u.onerror = () => { clearTimeout(t); finish(); };
  synth.speak(u);
}

export const isNeural = () => !neuralOff;
