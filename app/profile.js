// "Meri jaankari": the profile page. Shows what Bas Bolo knows (name, age, language, who to ask for help and their
// WhatsApp number) and lets the person change any of it: tap a row, then type, tap a choice, or press the mic and say
// it. Whatever was heard is shown and read back; nothing is saved until they press 'Save karein'.
// Same storage and parsers as the welcome screens (onboarding.js). Only on this phone.
import * as Ob from './onboarding.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const IC = (id) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#${id}"/></svg>`;
const NO_AGE = 'Nahi batana';

const FIELDS = {
  name: { label: 'Naam', ask: 'Apna naam boliye.', kind: 'text', ph: 'Jaise: Kamla ji' },
  age: { label: 'Umar', ask: 'Apni umar boliye, jaise saath saal.', kind: 'choice' },
  lang: { label: 'Bhasha', ask: 'Hindi, Hinglish, ya English?', kind: 'choice' },
  relation: { label: 'Woh aapke kaun hain', ask: 'Woh aapke kaun hain? Beta, beti, pota, ya koi aur?', kind: 'choice' },
  helperName: { label: 'Unka naam', ask: 'Unka naam boliye.', kind: 'text', ph: 'Jaise: Rahul' },
  helperNumber: { label: 'Unka WhatsApp number', ask: 'Unka number boliye, ek ek ank karke.', kind: 'number' },
};
const DONE = {
  name: (v) => `Ho gaya! Ab main aapko ${v}${/(\bji|जी)$/i.test(v) ? '' : ' ji'} bulaungi.`,
  age: () => 'Ho gaya! Umar badal di.',
  lang: () => 'Ho gaya! Bhasha badal di.',
  relation: () => 'Ho gaya! Rishta badal diya.',
  helperName: (v) => `Ho gaya! Ab atak gaye to main ${v} se madad maangungi.`,
  helperNumber: () => 'Ho gaya! Naya number save ho gaya.',
};

/** The saved value of a field, as the editor holds it. */
function valueOf(p, f) {
  const h = p.helper || {};
  return f === 'name' ? p.name || '' : f === 'age' ? p.age || '' : f === 'lang' ? p.lang || 'hindi'
    : f === 'relation' ? h.relation || '' : f === 'helperName' ? h.name || '' : h.number || '';
}
/** How a value reads on the page. */
function shown(f, v) {
  if (f === 'age') return v ? `${v} saal` : 'Nahi bataya';
  if (f === 'lang') return Ob.LANGS.find(l => l.id === v)?.big || 'हिंदी';
  if (f === 'helperNumber') return v ? `+91 ${Ob.pretty(v)}` : '';
  return v;
}
/** The draft as a change for updateProfile, or { error } with the line to say. Pure (tested). */
export function changeFor(f, raw) {
  const v = String(raw ?? '').trim();
  if (f === 'name') return v ? { name: v } : { error: 'Naam khaali nahi reh sakta. Naam likhiye ya mic dabakar boliye.' };
  if (f === 'age') return { age: v === NO_AGE ? '' : v };
  if (f === 'lang') return Ob.LANGS.some(l => l.id === v) ? { lang: v } : { error: 'Ek bhasha chuniye.' };
  if (f === 'relation') return v ? { helper: { relation: v } } : { error: 'Ek rishta chuniye.' };
  if (f === 'helperName') return v ? { helper: { name: v } } : { error: 'Naam khaali nahi reh sakta.' };
  if (f === 'helperNumber') {
    const d = v.replace(/\D/g, '');
    return d.length === 10 ? { helper: { number: d } } : { error: 'Number mein 10 ank hone chahiye. Ek baar dekh lijiye.' };
  }
  return { error: 'Ye nahi badal sakte.' };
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
  root.setAttribute('aria-label', 'Meri jaankari');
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
      <span class="prof-tx"><small>${FIELDS[f].label}</small><b class="${v ? '' : 'empty'}">${esc(v || 'Abhi nahi bhara')}</b></span>
      <span class="prof-chg">${flash === f ? `${IC('i-check')}Save` : 'Badlein'}</span></button>`;
  }
  function chips(list, cls = '') {
    return `<div class="onb-chips ${cls}" role="radiogroup">${list.map(([id, label]) => `
      <button class="onb-chip tall${draft === id ? ' sel' : ''}" role="radio" aria-checked="${draft === id}" data-pick="${esc(id)}">${esc(label)}</button>`).join('')}</div>`;
  }
  function editor(f) {
    const F = FIELDS[f];
    const mic = `<button class="onb-mic sm" data-mic aria-label="${F.label} boliye">${IC('i-mic')}</button>`;
    let input = '';
    if (F.kind === 'text') input = `<div class="onb-field"><input id="profIn" class="onb-input" value="${esc(draft)}" placeholder="${F.ph}" autocomplete="off">${mic}</div>`;
    else if (F.kind === 'number') input = `<div class="onb-field"><span class="onb-cc">+91</span><input id="profIn" class="onb-input num" inputmode="numeric" maxlength="11" placeholder="98XXX XXXXX" value="${esc(Ob.pretty(draft))}">${mic}</div>`;
    else if (f === 'age') input = chips([...Ob.AGES, NO_AGE].map(a => [a, a]), 'grid') + `<div class="prof-micline">${mic}<span>ya boliye</span></div>`;
    else if (f === 'lang') input = chips(Ob.LANGS.map(l => [l.id, `${l.big}`])) + `<div class="prof-micline">${mic}<span>ya boliye</span></div>`;
    else input = chips(Ob.RELATIONS.map(r => [r, r])) + `<div class="prof-micline">${mic}<span>ya boliye</span></div>`;
    return `<div class="prof-ed" data-field="${f}"><p class="onb-label">${F.label}</p>${input}
      <div class="prof-ed-btns"><button class="prof-cancel" data-cancel>Rehne dein</button><button class="prof-save" data-save>Save karein</button></div></div>`;
  }

  function render() {
    const nm = String(P.name || '').trim();
    const sub = [P.age ? `${P.age} saal` : '', shown('lang', P.lang || 'hindi')].filter(Boolean).join(' · ');
    const n = io.histCount();
    root.innerHTML = `
      <header class="onb-top"><button class="onb-back" data-close aria-label="Peeche jaaiye">${IC('i-back')}</button>
        <b class="prof-title">Meri jaankari</b><span class="prof-sp"></span></header>
      <div class="onb-body">
        <div class="onb-row"><span class="onb-av" aria-hidden="true">${IC('i-mic')}</span><p class="onb-say" aria-live="polite">${esc(sayText)}</p></div>
        <div class="prof-hero"><span class="prof-init" aria-hidden="true">${esc(nm ? [...nm][0].toUpperCase() : '🙏')}</span>
          <span><b>${esc(nm || 'Naam nahi bhara')}</b><small>${esc(sub)}</small></span></div>
        <p class="prof-h">Aapke baare mein</p>
        <div class="prof-list">${row('name')}${row('age')}${row('lang')}</div>
        <p class="prof-h">Atak gaye to madad</p>
        <div class="prof-list">${row('relation')}${row('helperName')}${row('helperNumber')}</div>
        <p class="onb-info">Ye jaankari sirf is phone mein rehti hai. Number sirf tab kaam aata hai jab aap kahein: video call, ya emergency message, jise 'Send' aap khud dabate hain.</p>
        <p class="prof-h">Pichhli baar</p>
        <div class="prof-list"><div class="prof-row static"><span class="prof-tx"><small>Home par dikhne wale kaam</small><b>${n ? `${n} kaam yaad hain` : 'Abhi kuch nahi'}</b></span>
          ${n ? `<button class="prof-clear${clearAsk ? ' ask' : ''}" data-clear>${clearAsk ? 'Pakka mitaayein?' : 'Mitaayein'}</button>` : ''}</div></div>
      </div>`;
  }

  function startEdit(f) {
    stopVoice(); edit = f; draft = valueOf(P, f) || (f === 'age' ? NO_AGE : ''); flash = ''; clearAsk = false;
    render();
    $('.prof-ed')?.scrollIntoView({ block: 'nearest' });
    const g = gen;
    const F = FIELDS[f];
    talk(F.kind === 'choice' ? `${F.label} badalni hai? Neeche se chuniye, ya mic dabakar boliye.` : `${F.label} likhiye, ya mic dabakar boliye.`, g);
  }
  function syncDraft() {
    const i = $('#profIn');
    if (!i) return;
    draft = FIELDS[edit]?.kind === 'number' ? i.value.replace(/\D/g, '').slice(0, 10) : i.value.trim();
  }
  function cancel() { stopVoice(); edit = ''; draft = ''; render(); bubble('Kuch nahi badla.'); }
  function save() {
    syncDraft(); stopVoice();
    const f = edit;
    const ch = changeFor(f, draft);
    const g = gen;
    if (ch.error) { talk(ch.error, g); return; }
    const next = ch.name ?? ch.age ?? ch.lang ?? ch.helper?.relation ?? ch.helper?.name ?? ch.helper?.number;
    if (valueOf(P, f) === next) { edit = ''; draft = ''; render(); talk('Ye pehle se yahi hai. Kuch nahi badla.', g); return; }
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
    const parse = f === 'name' || f === 'helperName' ? Ob.parseName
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
        if (r.error === 'no-speech' && tries === 0) { line = 'Main sun rahi hoon. Aaram se boliye.'; continue; }
        bubble(r.error === 'no-speech' ? 'Jab tayyar hon, mic dabaiye. Ya likh dijiye.' : 'Mic nahi chal raha. Likhkar ya dabakar bhariye.');
        return;
      }
      const v = parse(r.alts);
      if (v == null) { line = tries >= 1 ? 'Theek se samajh nahi paayi. Chahein to likh bhi sakte hain. Ek baar phir boliye.' : 'Maaf kijiye, theek se samajh nahi paayi. Ek baar phir boliye.'; continue; }
      if (f === 'helperNumber') {
        have = (have + v).slice(0, 10); draft = have; render();
        if (have.length < 10) { line = `Abhi ${have.length} ank hue. Aage ke ank boliye.`; continue; }
        await talk(`${Ob.spaced(have)}. Sahi hai to 'Save karein' dabaiye. Galat ho to mic dabakar phir boliye.`, g);
        return;
      }
      draft = v; render();
      const said = f === 'lang' ? Ob.LANGS.find(l => l.id === v).say : f === 'age' ? (v === NO_AGE ? 'Umar nahi batani' : `${v} saal`) : v;
      await talk(`${said}. Sahi hai to 'Save karein' dabaiye.`, g);
      return;
    }
  }

  function clearHist() {
    stopVoice();
    if (!clearAsk) { clearAsk = true; render(); talk("Pichhli baar ki list mitaani hai? Pakka ho to phir se dabaiye.", gen); return; }
    io.clearHist(); clearAsk = false; render(); talk('Mita di.', gen);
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
  sayText = 'Ye aapki jaankari hai. Jo badalna ho, us par dabaiye.';
  render();
  talk(sayText, gen);
}
