import test from 'node:test';
import assert from 'node:assert/strict';
import { interpret, parseBudget, withinBudget, pickOption, findCategory, bestOf, CATEGORY_BY_ID } from '../app/brain.js';

const NB = CATEGORY_BY_ID.notebook;
const opts = withinBudget(NB, { min: 50, max: 60 });

test('what they want, Roman and Devanagari', () => {
  for (const s of ['notebook mangwaani thi', 'mujhe copy chahiye', 'नोटबुक मंगवानी थी', 'एक कॉपी चाहिए', 'register lena hai']) {
    const u = interpret([s], 'ask');
    assert.equal(u.type, 'want', s);
    assert.equal(u.category.id, 'notebook', s);
  }
  assert.equal(findCategory('pen chahiye').id, 'pen');
  assert.equal(findCategory('chai patti mangwani hai').id, 'tea');
  assert.equal(interpret(['mujhe saree chahiye'], 'ask').type, 'unknownProduct');
});

test('budget: ranges, "tak", Hindi number words', () => {
  assert.deepEqual(parseBudget('50-60 rs ki'), { min: 50, max: 60 });
  assert.deepEqual(parseBudget('50 60 रुपए की'), { min: 50, max: 60 });
  assert.deepEqual(parseBudget('pachaas saath ki'), { min: 50, max: 60 });
  assert.deepEqual(parseBudget('100 tak'), { max: 100 });
  assert.deepEqual(parseBudget('sau rupaye tak'), { max: 100 });
  assert.equal(parseBudget('koi bhi chalegi').any, true);
  assert.equal(parseBudget('aapke saath'), null, '"saath" alone means "with"');
  assert.equal(interpret(['50-60 rs ki'], 'budget').type, 'budget');
});

test('a budget filters the options', () => {
  assert.deepEqual(opts.map(o => o.id), ['lekhni100', 'sahyadri200']);
  assert.ok(withinBudget(NB, { max: 30 }).every(o => o.price <= 30));
  assert.equal(withinBudget(NB, { max: 5 }).length, 2, 'nothing fits: closest two');
});

test('the quality question is answered, not taken as a choice', () => {
  for (const s of ['quality sayad 100 page wale ki acchi hogi haina', 'क्वालिटी शायद 100 पेज वाले की अच्छी होगी है ना', 'kaunsi achhi hai']) {
    const u = interpret([s], 'options', { options: opts, category: 'notebook' });
    assert.equal(u.type, 'askQuality', s);
  }
  const u = interpret(['quality sayad 100 page wale ki acchi hogi haina'], 'options', { options: opts });
  assert.equal(u.option.id, 'lekhni100');
  assert.equal(bestOf(opts).id, 'lekhni100');
});

test('choosing, with "how do I order"', () => {
  const u = interpret(['accha haan theek hai 50 wali book karna hai kaise karein'], 'options', { options: opts });
  assert.equal(u.type, 'choose'); assert.equal(u.option.id, 'lekhni100'); assert.equal(u.how, true);
  const d = interpret(['अच्छा हाँ ठीक है 50 वाली बुक करना है कैसे करें'], 'options', { options: opts });
  assert.equal(d.type, 'choose'); assert.equal(d.option.id, 'lekhni100'); assert.equal(d.how, true);
  assert.equal(pickOption('doosri wali', opts).id, 'sahyadri200');
  assert.equal(pickOption('200 page wali', opts).id, 'sahyadri200');
  assert.equal(pickOption('sahyadri', opts).id, 'sahyadri200');
  assert.equal(pickOption('sasti wali', opts).id, 'lekhni100');
  assert.equal(pickOption('koi bhi', opts), null);
});

test('inside the other app: stuck, show me, "is it this one?"', () => {
  const g = (s) => interpret([s], 'guide').type;
  assert.equal(g('samajh nahi aa raha'), 'repeat');
  assert.equal(g('समझ नहीं आ रहा'), 'repeat');
  assert.equal(g('kahan hai'), 'stuck');
  assert.equal(g('mujhe dikhao'), 'show');
  assert.equal(g('screen dikhao'), 'show');
  assert.equal(g('achha ye home ke neeche wala na'), 'confirmQ', '"na" here is a question, not "no"');
  assert.equal(g('haan kiya'), 'did');
  assert.equal(g('aap hi kar do'), 'doIt');
  assert.equal(g('wapas jao'), 'back');
  assert.equal(g('haan'), 'yes');
});

test('safety first: secrets and abuse', () => {
  assert.equal(interpret(['mera otp le lo'], 'options', { options: opts }).type, 'secret');
  assert.equal(interpret(['chutiya'], 'ask').type, 'blocked');
  assert.equal(interpret(['ruko'], 'guide').type, 'pause');
});

test('sabzi: item, quantity, and picking a shop', async () => {
  const { SHOPS } = await import('../app/brain.js');
  const u = interpret(['mummy ko tamatar chahiye'], 'ask');
  assert.equal(u.type, 'want'); assert.equal(u.category.id, 'sabzi'); assert.equal(u.item.id, 'tomato'); assert.equal(u.qty, null);
  const d = interpret(['मम्मी को डेढ़ किलो टमाटर चाहिए'], 'ask');
  assert.equal(d.item.id, 'tomato'); assert.equal(d.qty, 1.5);
  assert.equal(interpret(['sabzi mangwani hai'], 'ask').item, null);
  const q = interpret(['aadha kilo'], 'qty');
  assert.equal(q.type, 'qty'); assert.equal(q.loneQty.n, 0.5);
  const shops = SHOPS.map((s, i) => ({ id: s.id, brand: s.name, alias: s.alias, price: [30, 36, 39][i] }));
  assert.equal(pickOption('pados wali dukaan se', shops).id, 'pados');
  assert.equal(pickOption('sabse sasta wala', shops).id, 'jhatpat');
  assert.equal(findCategory('copy chahiye').id, 'notebook', 'copy is not sabzi');
});

test('several things at once, and changing your mind', async () => {
  const { findWants } = await import('../app/brain.js');
  const w = findWants('copy aur doodh chahiye').map(x => x.cat?.id || x.item.id);
  assert.deepEqual(w, ['notebook', 'milk']);
  assert.deepEqual(findWants('कॉपी और दूध चाहिए').map(x => x.cat?.id || x.item.id), ['notebook', 'milk']);
  assert.deepEqual(findWants('do litre doodh aur ek pen').map(x => x.cat?.id || x.item.id), ['milk', 'pen']);
  assert.equal(findWants('Akshar wali copy').length, 1, 'a brand is not a second product');
  const u = interpret(['nahi copy nahi chahiye doodh bas kar do'], 'guide');
  assert.ok(u.quit && u.only); assert.equal(u.wants.length, 2);
  const a = interpret(['pyaaz bhi chahiye'], 'guide');
  assert.ok(a.also && !a.quit); assert.equal(a.wants[0].item.id, 'onion');
  assert.equal(interpret(['achha ye home ke neeche wala na'], 'guide').wants.length, 0);
});
