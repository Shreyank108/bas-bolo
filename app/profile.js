// "Meri jaankari": the profile page. Shows what Bas Bolo knows (name, age, language, who to ask for help and their
// WhatsApp number) and lets the person change any of it: tap a row, then type, tap a choice, or press the mic and say
// it. Whatever was heard is shown and read back; nothing is saved until they press 'Save karein'.
// Same storage and parsers as the welcome screens (onboarding.js). Only on this phone.
import * as Ob from './onboarding.js';
import { L } from './i18n.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const IC = (id) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#${id}"/></svg>`;
const NO_AGE = 'Nahi batana'; // stored id; shown through noAge()
const noAge = () => L(NO_AGE, 'Rather not say', 'ಹೇಳುವುದಿಲ್ಲ');
const SAVE = () => L('Save karein', 'Save', 'ಉಳಿಸಿ');

const FIELDS_ = () => ({
  name: { label: L('Naam', 'Name', 'ಹೆಸರು'), ask: L('Apna naam boliye.', 'Say your name.', 'ನಿಮ್ಮ ಹೆಸರು ಹೇಳಿ.'), kind: 'text', ph: L('Jaise: Kamla ji', 'Like: Kamla', 'ಉದಾ: ಕಮಲಾ') },
  age: { label: L('Umar', 'Age', 'ವಯಸ್ಸು'), ask: L('Apni umar boliye, jaise saath saal.', 'Say your age, like sixty.', 'ನಿಮ್ಮ ವಯಸ್ಸು ಹೇಳಿ, ಉದಾ. ಅರವತ್ತು.'), kind: 'choice' },
  lang: { label: L('Bhasha', 'Language', 'ಭಾಷೆ'), ask: L('Hindi, Hinglish, English, ya Kannada?', 'Hindi, Hinglish, English or Kannada?', 'ಹಿಂದಿ, ಹಿಂಗ್ಲಿಷ್, ಇಂಗ್ಲಿಷ್ ಅಥವಾ ಕನ್ನಡ?'), kind: 'choice' },
  relation: { label: L('Woh aapke kaun hain', 'Who they are to you', 'ಅವರು ನಿಮಗೆ ಏನಾಗಬೇಕು'), ask: L('Woh aapke kaun hain? Beta, beti, pota, ya koi aur?', 'Who are they to you? Son, daughter, grandchild, or someone else?', 'ಅವರು ನಿಮಗೆ ಏನಾಗಬೇಕು? ಮಗ, ಮಗಳು, ಮೊಮ್ಮಗು, ಅಥವಾ ಬೇರೆ ಯಾರಾದರೂ?'), kind: 'choice' },
  helperName: { label: L('Unka naam', 'Their name', 'ಅವರ ಹೆಸರು'), ask: L('Unka naam boliye.', 'Say their name.', 'ಅವರ ಹೆಸರು ಹೇಳಿ.'), kind: 'text', ph: L('Jaise: Rahul', 'Like: Rahul', 'ಉದಾ: ರಾಹುಲ್') },
  helperNumber: { label: L('Unka WhatsApp number', 'Their WhatsApp number', 'ಅವರ WhatsApp ನಂಬರ್'), ask: L('Unka number boliye, ek ek ank karke.', 'Say their number, one digit at a time.', 'ಅವರ ನಂಬರ್ ಹೇಳಿ, ಒಂದೊಂದೇ ಅಂಕಿ.'), kind: 'number' },
});
const FIELDS = new Proxy({}, { get: (t, k) => FIELDS_()[k] });
const DONE = {
  name: (v) => L(`Ho gaya! Ab main aapko ${v}${/(\bji|जी)$/i.test(v) ? '' : ' ji'} bulaungi.`, `Done! I will call you ${v} now.`, `ಆಯಿತು! ಇನ್ನು ನಿಮ್ಮನ್ನು ${v} ಎಂದು ಕರೆಯುತ್ತೇನೆ.`),
  age: () => L('Ho gaya! Umar badal di.', 'Done! Age changed.', 'ಆಯಿತು! ವಯಸ್ಸು ಬದಲಾಯಿತು.'),
  lang: () => L('Ho gaya! Bhasha badal di.', 'Done! Language changed. I will speak English now.', 'ಆಯಿತು! ಭಾಷೆ ಬದಲಾಯಿತು. ಇನ್ನು ಕನ್ನಡದಲ್ಲಿ ಮಾತನಾಡುತ್ತೇನೆ.'),
  relation: () => L('Ho gaya! Rishta badal diya.', 'Done! Relation changed.', 'ಆಯಿತು! ಸಂಬಂಧ ಬದಲಾಯಿತು.'),
  helperName: (v) => L(`Ho gaya! Ab atak gaye to main ${v} se madad maangungi.`, `Done! If you get stuck, I will ask ${v} for help.`, `ಆಯಿತು! ನೀವು ಸಿಲುಕಿದರೆ ${v} ಅವರ ಸಹಾಯ ಕೇಳುತ್ತೇನೆ.`),
  helperNumber: () => L('Ho gaya! Naya number save ho gaya.', 'Done! The new number is saved.', 'ಆಯಿತು! ಹೊಸ ನಂಬರ್ ಉಳಿಸಲಾಗಿದೆ.'),
};

/** The saved value of a field, as the editor holds it. */
function valueOf(p, f) {
  const h = p.helper || {};
  return f === 'name' ? p.name || '' : f === 'age' ? p.age || '' : f === 'lang' ? p.lang || 'hindi'
    : f === 'relation' ? h.relation || '' : f === 'helperName' ? h.name || '' : h.number || '';
}
/** How a value reads on the page. */
function shown(f, v) {
  if (f === 'age') return v ? L(`${v} saal`, `${Ob.ageLabel(v)} years`, `${Ob.ageLabel(v)} ವರ್ಷ`) : L('Nahi bataya', 'Not given', 'ಹೇಳಿಲ್ಲ');
  if (f === 'lang') return Ob.LANGS.find(l => l.id === v)?.big || 'हिंदी';
  if (f === 'relation') return Ob.relLabel(v);
  if (f === 'helperNumber') return v ? `+91 ${Ob.pretty(v)}` : '';
  return v;
}
/** The draft as a change for updateProfile, or { error } with the line to say. Pure (tested). */
export function changeFor(f, raw) {
  const v = String(raw ?? '').trim();
  if (f === 'name') return v ? { name: v } : { error: L('Naam khaali nahi reh sakta. Naam likhiye ya mic dabakar boliye.', 'The name cannot be empty. Type it, or tap the mic and say it.', 'ಹೆಸರು ಖಾಲಿ ಇರಬಾರದು. ಬರೆಯಿರಿ ಅಥವಾ ಮೈಕ್ ಒತ್ತಿ ಹೇಳಿ.') };
  if (f === 'age') return { age: v === NO_AGE ? '' : v };
  if (f === 'lang') return Ob.LANGS.some(l => l.id === v) ? { lang: v } : { error: L('Ek bhasha chuniye.', 'Choose a language.', 'ಒಂದು ಭಾಷೆ ಆರಿಸಿ.') };
  if (f === 'relation') return v ? { helper: { relation: v } } : { error: L('Ek rishta chuniye.', 'Choose a relation.', 'ಒಂದು ಸಂಬಂಧ ಆರಿಸಿ.') };
  if (f === 'helperName') return v ? { helper: { name: v } } : { error: L('Naam khaali nahi reh sakta.', 'The name cannot be empty.', 'ಹೆಸರು ಖಾಲಿ ಇರಬಾರದು.') };
  if (f === 'helperNumber') {
    const d = v.replace(/\D/g, '');
    return d.length === 10 ? { helper: { number: d } } : { error: L('Number mein 10 ank hone chahiye. Ek baar dekh lijiye.', 'The number should have 10 digits. Please check it once.', 'ನಂಬರ್‌ನಲ್ಲಿ 10 ಅಂಕಿಗಳಿರಬೇಕು. ಒಮ್ಮೆ ನೋಡಿ.') };
  }
  return { error: L('Ye nahi badal sakte.', 'This cannot be changed.', 'ಇದನ್ನು ಬದಲಿಸಲಾಗುವುದಿಲ್ಲ.') };
}

let cur = null;
export const isOpen = () => !!cur;
export function close() { if (cur) { cur.close(); return true; } return false; }

/**
 * Opens the page over `host`.
 * io: { listen() -> Promise<{alts}|{error}>, speak(text) -> Promise, stop(), saved(profile), closed(),
 *       histCount() -> number, clearHist() }
 */
export function open(host, io) {
  if (cur) return;
  const root = document.createElement('section');
  root.className = 'onb prof'; root.id = 'prof';
  root.setAttribute('aria-label', L('Meri jaankari', 'My details', 'ನನ್ನ ವಿವರ'));
  host.appendChild(root);
  const $ = (s) => root.querySelector(s);

  let P = Ob.savedProfile() || {};
  let edit = '', draft = '', gen = 0, sayText = '', flash = '', clearAsk = false;

  const bubble = (t) => { sayText = t; const b = $('.onb-say'); if (b) b.textContent = t; };
  async function talk(t, g) { bubble(t); await io.speak(t); return g === gen; }
  function stopVoice() { gen++; io.stop(); root.querySelectorAll('[data-mic]').forEach(m => m.classList.remove('on')); }

  function row(f) {
    if (edit === f) return editor(f);
    const v = shown(f, valueOf(P, f));
    return `<button class="prof-row${flash === f ? ' saved' : ''}" data-edit="${f}">
      <span class="prof-tx"><small>${FIELDS[f].label}</small><b class="${v ? '' : 'empty'}">${esc(v || L('Abhi nahi bhara', 'Not filled yet', 'ಇನ್ನೂ ತುಂಬಿಲ್ಲ'))}</b></span>
      <span class="prof-chg">${flash === f ? `${IC('i-check')}${L('Save', 'Saved', 'ಉಳಿಸಲಾಗಿದೆ')}` : L('Badlein', 'Change', 'ಬದಲಿಸಿ')}</span></button>`;
  }
  function chips(list, cls = '') {
    return `<div class="onb-chips ${cls}" role="radiogroup">${list.map(([id, label]) => `
      <button class="onb-chip tall${draft === id ? ' sel' : ''}" role="radio" aria-checked="${draft === id}" data-pick="${esc(id)}">${esc(label)}</button>`).join('')}</div>`;
  }
  function editor(f) {
    const F = FIELDS[f];
    const mic = `<button class="onb-mic sm" data-mic aria-label="${L(`${F.label} boliye`, `Say: ${F.label}`, `${F.label} ಹೇಳಿ`)}">${IC('i-mic')}</button>`;
    const orSay = `<div class="prof-micline">${mic}<span>${L('ya boliye', 'or say it', 'ಅಥವಾ ಹೇಳಿ')}</span></div>`;
    let input = '';
    if (F.kind === 'text') input = `<div class="onb-field"><input id="profIn" class="onb-input" value="${esc(draft)}" placeholder="${F.ph}" autocomplete="off">${mic}</div>`;
    else if (F.kind === 'number') input = `<div class="onb-field"><span class="onb-cc">+91</span><input id="profIn" class="onb-input num" inputmode="numeric" maxlength="11" placeholder="98XXX XXXXX" value="${esc(Ob.pretty(draft))}">${mic}</div>`;
    else if (f === 'age') input = chips([...Ob.AGES.map(a => [a, Ob.ageLabel(a)]), [NO_AGE, noAge()]], 'grid') + orSay;
    else if (f === 'lang') input = chips(Ob.LANGS.map(l => [l.id, `${l.big}`])) + orSay;
    else input = chips(Ob.RELATIONS.map(r => [r, Ob.relLabel(r)])) + orSay;
    return `<div class="prof-ed" data-field="${f}"><p class="onb-label">${F.label}</p>${input}
      <div class="prof-ed-btns"><button class="prof-cancel" data-cancel>${L('Rehne dein', 'Cancel', 'ಬೇಡ')}</button><button class="prof-save" data-save>${SAVE()}</button></div></div>`;
  }

  function render() {
    const nm = String(P.name || '').trim();
    const sub = [P.age ? shown('age', P.age) : '', shown('lang', P.lang || 'hindi')].filter(Boolean).join(' · ');
    const n = io.histCount();
    root.innerHTML = `
      <header class="onb-top"><button class="onb-back" data-close aria-label="${L('Peeche jaaiye', 'Go back', 'ಹಿಂದೆ ಹೋಗಿ')}">${IC('i-back')}</button>
        <b class="prof-title">${L('Meri jaankari', 'My details', 'ನನ್ನ ವಿವರ')}</b><span class="prof-sp"></span></header>
      <div class="onb-body">
        <div class="onb-row"><span class="onb-av" aria-hidden="true">${IC('i-mic')}</span><p class="onb-say" aria-live="polite">${esc(sayText)}</p></div>
        <div class="prof-hero"><span class="prof-init" aria-hidden="true">${esc(nm ? [...nm][0].toUpperCase() : '🙏')}</span>
          <span><b>${esc(nm || L('Naam nahi bhara', 'No name yet', 'ಹೆಸರು ತುಂಬಿಲ್ಲ'))}</b><small>${esc(sub)}</small></span></div>
        <p class="prof-h">${L('Aapke baare mein', 'About you', 'ನಿಮ್ಮ ಬಗ್ಗೆ')}</p>
        <div class="prof-list">${row('name')}${row('age')}${row('lang')}</div>
        <p class="prof-h">${L('Atak gaye to madad', 'Help when you are stuck', 'ಸಿಲುಕಿದಾಗ ಸಹಾಯ')}</p>
        <div class="prof-list">${row('relation')}${row('helperName')}${row('helperNumber')}</div>
        <p class="onb-info">${L("Ye jaankari sirf is phone mein rehti hai. Number sirf tab kaam aata hai jab aap kahein: video call, ya emergency message, jise 'Send' aap khud dabate hain.",
          "This stays only on this phone. The number is used only when you ask: a video call, or an emergency message that you send yourself by pressing 'Send'.",
          "ಈ ಮಾಹಿತಿ ಈ ಫೋನ್‌ನಲ್ಲಿ ಮಾತ್ರ ಇರುತ್ತದೆ. ನಂಬರ್ ನೀವು ಹೇಳಿದಾಗ ಮಾತ್ರ ಬಳಕೆಯಾಗುತ್ತದೆ: ವಿಡಿಯೋ ಕಾಲ್, ಅಥವಾ ನೀವೇ 'Send' ಒತ್ತಿ ಕಳುಹಿಸುವ ತುರ್ತು ಸಂದೇಶ.")}</p>
        <p class="prof-h">${L('Pichhli baar', 'Last time', 'ಕಳೆದ ಬಾರಿ')}</p>
        <div class="prof-list"><div class="prof-row static"><span class="prof-tx"><small>${L('Home par dikhne wale kaam', 'Tasks shown on home', 'ಮುಖಪುಟದಲ್ಲಿ ಕಾಣುವ ಕೆಲಸಗಳು')}</small><b>${n ? L(`${n} kaam yaad hain`, `${n} remembered`, `${n} ನೆನಪಿನಲ್ಲಿವೆ`) : L('Abhi kuch nahi', 'Nothing yet', 'ಇನ್ನೂ ಏನೂ ಇಲ್ಲ')}</b></span>
          ${n ? `<button class="prof-clear${clearAsk ? ' ask' : ''}" data-clear>${clearAsk ? L('Pakka mitaayein?', 'Really clear?', 'ಖಚಿತವಾಗಿ ಅಳಿಸಲೇ?') : L('Mitaayein', 'Clear', 'ಅಳಿಸಿ')}</button>` : ''}</div></div>
      </div>`;
  }

  function startEdit(f) {
    stopVoice(); edit = f; draft = valueOf(P, f) || (f === 'age' ? NO_AGE : ''); flash = ''; clearAsk = false;
    render();
    $('.prof-ed')?.scrollIntoView({ block: 'nearest' });
    const g = gen;
    const F = FIELDS[f];
    talk(F.kind === 'choice' ? L(`${F.label} badalni hai? Neeche se chuniye, ya mic dabakar boliye.`, `Change: ${F.label}? Choose below, or tap the mic and say it.`, `${F.label} ಬದಲಿಸಬೇಕೇ? ಕೆಳಗೆ ಆರಿಸಿ, ಅಥವಾ ಮೈಕ್ ಒತ್ತಿ ಹೇಳಿ.`)
      : L(`${F.label} likhiye, ya mic dabakar boliye.`, `Type: ${F.label}, or tap the mic and say it.`, `${F.label} ಬರೆಯಿರಿ, ಅಥವಾ ಮೈಕ್ ಒತ್ತಿ ಹೇಳಿ.`), g);
  }
  function syncDraft() {
    const i = $('#profIn');
    if (!i) return;
    draft = FIELDS[edit]?.kind === 'number' ? i.value.replace(/\D/g, '').slice(0, 10) : i.value.trim();
  }
  function cancel() { stopVoice(); edit = ''; draft = ''; render(); bubble(L('Kuch nahi badla.', 'Nothing changed.', 'ಏನೂ ಬದಲಾಗಿಲ್ಲ.')); }
  function save() {
    syncDraft(); stopVoice();
    const f = edit;
    const ch = changeFor(f, draft);
    const g = gen;
    if (ch.error) { talk(ch.error, g); return; }
    const next = ch.name ?? ch.age ?? ch.lang ?? ch.helper?.relation ?? ch.helper?.name ?? ch.helper?.number;
    if (valueOf(P, f) === next) { edit = ''; draft = ''; render(); talk(L('Ye pehle se yahi hai. Kuch nahi badla.', 'It is already this. Nothing changed.', 'ಇದು ಈಗಾಗಲೇ ಇದೇ ಇದೆ. ಏನೂ ಬದಲಾಗಿಲ್ಲ.'), g); return; }
    P = Ob.updateProfile(ch);
    io.saved(P);
    edit = ''; draft = ''; flash = f;
    render();
    talk(DONE[f](ch.name || ch.helper?.name || ''), g);
    setTimeout(() => { if (flash === f && !edit) { flash = ''; render(); } }, 2500);
  }

  // mic: ask, listen, put what was heard in the box, read it back. They press Save.
  async function micFor(f) {
    stopVoice(); syncDraft();
    const g = gen, F = FIELDS[f];
    const isName = f === 'name' || f === 'helperName';
    const parse = isName ? Ob.parseName
      : f === 'age' ? (a) => { const x = Ob.parseAge(a); return x === 'skip' ? NO_AGE : x; }
        : f === 'lang' ? Ob.parseLang : f === 'relation' ? Ob.parseRelation : Ob.parseDigits;
    let have = ''; // a mic press = the whole number again; the digits add up across the rounds of this press
    let line = F.ask;
    for (let tries = 0; tries < 4; tries++) {
      if (!(await talk(line, g))) return;
      const m = $('[data-mic]'); m?.classList.add('on');
      const r = await io.listen();
      m?.classList.remove('on');
      if (g !== gen) return;
      if (r.error) {
        if (r.error === 'no-speech' && tries === 0) { line = L('Main sun rahi hoon. Aaram se boliye.', 'I am listening. Take your time.', 'ನಾನು ಕೇಳುತ್ತಿದ್ದೇನೆ. ನಿಧಾನವಾಗಿ ಹೇಳಿ.'); continue; }
        bubble(r.error === 'no-speech' ? L('Jab tayyar hon, mic dabaiye. Ya likh dijiye.', 'When you are ready, tap the mic. Or type it.', 'ಸಿದ್ಧವಾದಾಗ ಮೈಕ್ ಒತ್ತಿ. ಅಥವಾ ಬರೆಯಿರಿ.')
          : L('Mic nahi chal raha. Likhkar ya dabakar bhariye.', 'The mic is not working. Fill it in by typing or tapping.', 'ಮೈಕ್ ಕೆಲಸ ಮಾಡುತ್ತಿಲ್ಲ. ಬರೆದು ಅಥವಾ ಒತ್ತಿ ತುಂಬಿ.'));
        return;
      }
      const v = parse(isName ? (r.raw || r.alts) : r.alts); // a name as they said it, not turned into Hinglish words
      if (v == null) { line = tries >= 1 ? L('Theek se samajh nahi paayi. Chahein to likh bhi sakte hain. Ek baar phir boliye.', 'I did not quite understand. You can also type it. Please say it once more.', 'ಸರಿಯಾಗಿ ಅರ್ಥವಾಗಲಿಲ್ಲ. ಬೇಕಿದ್ದರೆ ಬರೆಯಲೂಬಹುದು. ಇನ್ನೊಮ್ಮೆ ಹೇಳಿ.')
        : L('Maaf kijiye, theek se samajh nahi paayi. Ek baar phir boliye.', 'Sorry, I did not quite understand. Please say it once more.', 'ಕ್ಷಮಿಸಿ, ಸರಿಯಾಗಿ ಅರ್ಥವಾಗಲಿಲ್ಲ. ಇನ್ನೊಮ್ಮೆ ಹೇಳಿ.'); continue; }
      if (f === 'helperNumber') {
        have = (have + v).slice(0, 10); draft = have; render();
        if (have.length < 10) { line = L(`Abhi ${have.length} ank hue. Aage ke ank boliye.`, `That is ${have.length} digits so far. Say the next digits.`, `ಈಗ ${have.length} ಅಂಕಿಗಳಾದವು. ಮುಂದಿನ ಅಂಕಿಗಳನ್ನು ಹೇಳಿ.`); continue; }
        await talk(L(`${Ob.spaced(have)}. Sahi hai to 'Save karein' dabaiye. Galat ho to mic dabakar phir boliye.`, `${Ob.spaced(have)}. If that is right, tap '${SAVE()}'. If not, tap the mic and say it again.`,
          `${Ob.spaced(have)}. ಸರಿಯಾಗಿದ್ದರೆ '${SAVE()}' ಒತ್ತಿ. ತಪ್ಪಾಗಿದ್ದರೆ ಮೈಕ್ ಒತ್ತಿ ಮತ್ತೆ ಹೇಳಿ.`), g);
        return;
      }
      draft = v; render();
      const said = f === 'lang' ? Ob.LANGS.find(l => l.id === v).say : f === 'age' ? (v === NO_AGE ? L('Umar nahi batani', 'Rather not say the age', 'ವಯಸ್ಸು ಹೇಳುವುದಿಲ್ಲ') : shown('age', v)) : f === 'relation' ? Ob.relLabel(v) : v;
      await talk(L(`${said}. Sahi hai to 'Save karein' dabaiye.`, `${said}. If that is right, tap '${SAVE()}'.`, `${said}. ಸರಿಯಾಗಿದ್ದರೆ '${SAVE()}' ಒತ್ತಿ.`), g);
      return;
    }
  }

  function clearHist() {
    stopVoice();
    if (!clearAsk) { clearAsk = true; render(); talk(L('Pichhli baar ki list mitaani hai? Pakka ho to phir se dabaiye.', 'Clear the last-time list? If you are sure, tap again.', 'ಕಳೆದ ಬಾರಿಯ ಪಟ್ಟಿ ಅಳಿಸಬೇಕೇ? ಖಚಿತವಾದರೆ ಮತ್ತೆ ಒತ್ತಿ.'), gen); return; }
    io.clearHist(); clearAsk = false; render(); talk(L('Mita di.', 'Cleared.', 'ಅಳಿಸಲಾಗಿದೆ.'), gen);
  }

  root.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.hasAttribute('data-close')) return cur.close();
    if (t.dataset.edit) return startEdit(t.dataset.edit);
    if (t.dataset.pick != null) { stopVoice(); draft = t.dataset.pick; render(); return; }
    if (t.hasAttribute('data-cancel')) return cancel();
    if (t.hasAttribute('data-save')) return save();
    if (t.hasAttribute('data-mic')) return micFor(edit);
    if (t.hasAttribute('data-clear')) return clearHist();
  });
  root.addEventListener('input', (e) => {
    if (e.target.id !== 'profIn') return;
    if (FIELDS[edit]?.kind === 'number') { const d = e.target.value.replace(/\D/g, '').slice(0, 10); e.target.value = Ob.pretty(d); }
    stopVoice();
  });
  root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'profIn') { e.preventDefault(); save(); } });

  cur = {
    close() {
      stopVoice(); cur = null;
      root.classList.add('out');
      setTimeout(() => root.remove(), 300);
      io.closed();
    },
  };
  sayText = L('Ye aapki jaankari hai. Jo badalna ho, us par dabaiye.', 'These are your details. Tap whatever you want to change.', 'ಇವು ನಿಮ್ಮ ವಿವರಗಳು. ಬದಲಿಸಬೇಕಾದದ್ದರ ಮೇಲೆ ಒತ್ತಿ.');
  render();
  talk(sayText, gen);
}
