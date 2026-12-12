import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isCall, parseCall, toRoman, nameKey, matchContacts, lastDigits } from '../app/calls.js';

test('call sentences are recognised', () => {
  assert.ok(isCall(['Rahul ko video call karo']));
  assert.ok(isCall(['बेटे को फोन लगाओ']));
  assert.ok(!isCall(['ek kilo tamatar chahiye']));
});

test('parseCall: kind, name, relation', () => {
  assert.deepEqual(parseCall(['Rahul ko video call karo']), { kind: 'video', name: 'Rahul', relation: null });
  assert.deepEqual(parseCall(['बेटे को फोन लगाओ']), { kind: 'voice', name: null, relation: 'Beta' });
  assert.deepEqual(parseCall(['प्रिया को वीडियो कॉल करो']), { kind: 'video', name: 'प्रिया', relation: null });
  assert.equal(parseCall(['call karna hai']).name, null);
});

test('Devanagari names sound like their Roman spelling', () => {
  assert.equal(toRoman('राहुल'), 'raahul');
  assert.equal(nameKey('राहुल'), nameKey('Rahul'));
  assert.equal(nameKey('प्रिया'), nameKey('Priya'));
  assert.equal(nameKey('राजू'), nameKey('Raju'));
});

test('matchContacts: best first, one entry per number', () => {
  const list = [
    { name: 'Rahul Sharma', number: '+91 98765 11111' },
    { name: 'Rahul', number: '09876511112' },
    { name: 'Rahul', number: '9876511112' }, // saved twice
    { name: 'Priya', number: '9000000001' },
  ];
  const m = matchContacts('राहुल', list);
  assert.equal(m.length, 2);
  assert.equal(m[0].name, 'Rahul');
  assert.ok(m[0].score > m[1].score);
  assert.equal(matchContacts('प्रिया', list)[0].name, 'Priya');
  assert.deepEqual(matchContacts('Suresh', list), []);
});

test('lastDigits reads back the end of the number', () => {
  assert.equal(lastDigits('+91 98765 44321'), '4321');
});
