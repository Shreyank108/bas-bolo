// node --test tests/realshop.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import * as RS from '../app/realshop.js';
import { parseLang, parseName, parseAge, parseRelation, parseDigits } from '../app/onboarding.js';

test('sizes on Blinkit cards', () => {
  assert.deepEqual(RS.sizeOf('500 g'), { amt: 500, unit: 'g' });
  assert.deepEqual(RS.sizeOf('1 kg'), { amt: 1000, unit: 'g' });
  assert.deepEqual(RS.sizeOf('2 x 500 g'), { amt: 1000, unit: 'g' });
  assert.deepEqual(RS.sizeOf('1 pc (approx. 200 - 250 g)'), { amt: 225, unit: 'g' });
  assert.deepEqual(RS.sizeOf('500 ml'), { amt: 500, unit: 'ml' });
  assert.deepEqual(RS.sizeOf('1 l'), { amt: 1000, unit: 'ml' });
  assert.deepEqual(RS.sizeOf('6 pcs'), { amt: 6, unit: 'pc' });
  assert.equal(RS.sizeOf('Pack of'), null);
});

test('packs for the amount asked', () => {
  const kg = RS.needOf({ kind: 'weight' }, 1);
  assert.equal(RS.packsFor(kg, RS.sizeOf('500 g')), 2);
  assert.equal(RS.packsFor(kg, RS.sizeOf('1 kg')), 1);
  assert.equal(RS.packsFor(RS.needOf({ kind: 'weight' }, 1.5), RS.sizeOf('1 kg')), 2);
  assert.equal(RS.packsFor(kg, RS.sizeOf('1 pc (approx. 200 - 250 g)')), 5); // never short: 4 pieces would be ~900 g
  assert.equal(RS.packsFor(RS.needOf({ kind: 'count' }, 2), RS.sizeOf('400 g')), 2);
});

test('only the real thing, cheapest for the whole amount first', () => {
  const p = (key, name, size, price, extra = {}) => ({ key, name, size, price, ...extra });
  const list = RS.rank([
    p('p0', 'Tomato Hybrid', '500 g', 9, { ad: true }),
    p('p1', 'Kissan Tomato Ketchup', '950 g', 99),
    p('p2', 'Desi Tomato (Tamatar)', '500 g', 21),
    p('p3', 'Tomato - Hybrid', '1 kg', 45),
    p('p4', 'Cherry Tomato', '200 g', 40),
    p('p5', 'Onion', '1 kg', 30),
    p('p6', 'Desi Tomato (Tamatar)', '500 g', 21),
  ], { id: 'tomato', need: RS.needOf({ kind: 'weight' }, 1) });
  assert.deepEqual(list.map(o => [o.key, o.total]), [['p2', 42], ['p3', 45]]);
  assert.equal(list[0].packText, '500 gram ke 2 packet');
  assert.equal(list[0].say, 'Desi Tomato');
});

test('budget keeps what fits, if anything does', () => {
  const opts = [{ key: 'p0', name: 'Classmate Notebook', size: '1 unit', price: 60 }, { key: 'p1', name: 'Navneet Notebook', size: '1 unit', price: 120 }];
  assert.deepEqual(RS.rank(opts, { id: 'notebook', need: RS.needOf(null, 1), budget: { max: 60 } }).map(o => o.key), ['p0']);
  assert.equal(RS.rank(opts, { id: 'notebook', need: RS.needOf(null, 1), budget: { max: 20 } }).length, 2);
});

test('sheet: the pack that covers the need for the least money', () => {
  const v = RS.bestVariant([{ key: 'p0', name: 'Pack of 1', size: '500 g', price: 21 }, { key: 'p1', name: 'Pack of 2', size: '2 x 500 g', price: 41 }], RS.needOf({ kind: 'weight' }, 1));
  assert.equal(v.key, 'p1'); assert.equal(v.packs, 1);
});

test('WhatsApp click-to-chat link', () => {
  const t = RS.waText({ list: '1.5 kilo tamatar', total: 30 });
  assert.equal(t, 'Meri list: 1.5 kilo tamatar, Blinkit pe ₹30. Theek hai?');
  assert.equal(RS.waLink('98765 44321', t), `https://wa.me/919876544321?text=${encodeURIComponent(t)}`);
  assert.equal(RS.waLink('+91 98765 44321', 'x'), 'https://wa.me/919876544321?text=x');
  assert.equal(RS.waLink('12345', 'x'), null);
});

test('welcome: language, name, age, relation, digits', () => {
  assert.equal(parseLang(['Hindi']), 'hindi');
  assert.equal(parseLang(['हिंदी']), 'hindi');
  assert.equal(parseLang(['hinglish chalega']), 'hinglish');
  assert.equal(parseLang(['English']), 'english');
  assert.equal(parseName(['Mera naam Kamla hai']), 'Kamla');
  assert.equal(parseName(['मेरा नाम कमला है']), 'कमला');
  assert.equal(parseName(['Kamla ji']), 'Kamla');
  assert.equal(parseAge(['saath saal']), '60 – 70');
  assert.equal(parseAge(['72']), '70 se zyada');
  assert.equal(parseAge(['पचपन']), '50 – 60');
  assert.equal(parseAge(['nahi batana']), 'skip');
  assert.equal(parseRelation(['meri beti']), 'Beti');
  assert.equal(parseRelation(['बेटा']), 'Beta');
  assert.equal(parseRelation(['pota hai']), 'Pota');
  assert.equal(parseRelation(['bahu']), 'Aur koi');
  assert.equal(parseDigits(['nau aath saat chhe paanch chaar chaar teen do ek']), '9876544321');
  assert.equal(parseDigits(['98765 double four 321']), '9876544321');
  assert.equal(parseDigits(['नौ आठ सात छह पांच']), '98765');
  assert.equal(parseDigits(['+91 98765 44321']), '9876544321');
});
