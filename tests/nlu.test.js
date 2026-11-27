// Run: node --test tests/*.test.js   (no dependencies)
import test from 'node:test';
import assert from 'node:assert/strict';
import { understand, parseOrder, compare, lineText, ITEM_BY_ID } from '../app/nlu.js';

const order = (t) => understand([t]);
const lines = (t) => order(t).lines?.map(l => [l.item.id, l.qty]);

test('the "done when" sentence', () => {
  assert.deepEqual(lines('Mujhe dedh kilo aalu chahiye'), [['potato', 1.5]]);
});

test('Hinglish, Roman and Devanagari items with quantities', () => {
  assert.deepEqual(lines('ek kilo tamatar'), [['tomato', 1]]);
  assert.deepEqual(lines('मुझे एक किलो टमाटर चाहिए'), [['tomato', 1]]);
  assert.deepEqual(lines('aadha kilo pyaaz'), [['onion', 0.5]]);
  assert.deepEqual(lines('500 gram aloo'), [['potato', 0.5]]);
  assert.deepEqual(lines('पांच सौ ग्राम आलू'), [['potato', 0.5]]);
  assert.deepEqual(lines('paav kilo tamatar'), [['tomato', 0.25]]);
  assert.deepEqual(lines('do litre doodh'), [['milk', 2]]);
  assert.deepEqual(lines('ek double roti'), [['bread', 1]]);
  assert.deepEqual(lines('tamatar ek kilo'), [['tomato', 1]]);
  assert.deepEqual(lines('100 gram kapoor'), [['kapoor', 2]]);
  assert.deepEqual(lines('2kg onion'), [['onion', 2]]);
});

test('several items in one sentence', () => {
  assert.deepEqual(lines('ek kilo tamatar aur do litre doodh'), [['tomato', 1], ['milk', 2]]);
  assert.deepEqual(lines('tamatar pyaaz aur aalu'), [['tomato', null], ['onion', null], ['potato', null]]);
});

test('"do" as "give" is not the number two', () => {
  assert.deepEqual(lines('mujhe tamatar do'), [['tomato', null]]);
  assert.deepEqual(lines('tamatar de do'), [['tomato', null]]);
  assert.deepEqual(lines('do kilo tamatar de do'), [['tomato', 2]]);
});

test('"diya" as a verb is not the item', () => {
  assert.equal(order('maine order kar diya').type, 'grocery');
  assert.deepEqual(lines('12 diye chahiye'), [['diya', 12]]);
});

test('yes / no with regional words', () => {
  for (const t of ['haan', 'haa', 'ji', 'theek hai', 'thik ba', 'हाँ', 'haan ji bilkul']) assert.equal(order(t).type, 'yes', t);
  for (const t of ['nahi', 'na', 'nai', 'konya', 'नहीं', 'ji nahi']) assert.equal(order(t).type, 'no', t);
  assert.equal(order('bas itna hi').type, 'enough');
});

test('commands win over yes/no', () => {
  assert.equal(order('samajh nahi aaya').command, 'repeat');
  assert.equal(order('phir se batao').command, 'repeat');
  assert.equal(order('ruko').command, 'pause');
  assert.equal(order('wapas jao').command, 'back');
  assert.equal(order('wahi order dobara').command, 'reorder');
  assert.equal(order('mujhe dikhao').command, 'show');
  assert.equal(order('beta ko bhejo').command, 'sendFamily');
  assert.equal(order('pote se video call karni hai').command, 'videoCall');
});

test('misheard words: checks all alternatives, then the closest word', () => {
  const r = understand(['tum hatar', 'timatar', 'tamatar']);
  assert.equal(r.type, 'order');
  assert.equal(r.lines[0].item.id, 'tomato');
  const g = understand(['timatar chahiye']);
  assert.equal(g.type, 'guess');
  assert.equal(g.item.id, 'tomato');
});

test('noise / nonsense / out of scope / secrets', () => {
  assert.equal(order('hmm').type, 'unknown');
  assert.equal(order('train ka ticket book karna hai').type, 'outOfScope');
  assert.equal(order('mera OTP kya hai').type, 'secret');
  assert.equal(understand([]).type, 'empty');
});

test('abuse is caught before matching and never corrected into an item', () => {
  assert.equal(order('chutiya app').type, 'blocked');
  assert.equal(order('saala tamatar').type, 'blocked');
  assert.equal(order('bakwas app hai').type, 'frustration');
});

test('a lone quantity after a pause', () => {
  const r = order('dedh kilo');
  assert.equal(r.type, 'quantity');
});

test('price compare scales with quantity', () => {
  const l = [{ item: ITEM_BY_ID.potato, qty: 1.5 }];
  const c = compare(l);
  assert.equal(c.best.store, 'Local Store');
  assert.equal(c.best.total, 33);
  assert.equal(lineText(l[0]), 'dedh kilo aalu');
  assert.equal(compare([{ item: ITEM_BY_ID.tomato, qty: 1 }]).best.store, 'Zepto');
});

test('parseOrder ignores filler', () => {
  assert.deepEqual(parseOrder('arey beta mujhe na ek kilo tamatar chahiye tha').lines.map(l => l.qty), [1]);
});

test('nukta forms from Chrome (precomposed vs combining) both work', () => {
  assert.deepEqual(lines('डेढ़ किलो आलू'), [['potato', 1.5]]); // ड़ precomposed
  assert.deepEqual(lines('डेढ़ किलो आलू'), [['potato', 1.5]]);
  assert.deepEqual(lines('1.5 किलो प्याज़'), [['onion', 1.5]]);
});
