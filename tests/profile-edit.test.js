import { test } from 'node:test';
import assert from 'node:assert/strict';
import { editIn } from '../app/onboarding.js';

const e = (t, h = 'Shreyank') => editIn([t], h);

test('editIn: what they want to change', () => {
  assert.equal(e('mera naam galat hai'), 'name');
  assert.equal(e('mujhe apna naam edit karna hai'), 'name');
  assert.equal(e('कुछ खरीदना नहीं है मुझे मेरा नाम एडिट करना है'), 'name');
  assert.equal(e('naam badalna hai'), 'name');
  assert.equal(e('meri umar badalni hai'), 'age');
  assert.equal(e('emergency number change karna hai'), 'helperNumber');
  assert.equal(e('Shreyank ka number badlo'), 'helperNumber');
  assert.equal(e('श्रेयांक का नंबर बदलना है'), 'helperNumber');
  assert.equal(e('emergency contact badalna hai'), 'helper');
  assert.equal(e('emergency wale ka naam badalna hai'), 'helperName');
  assert.equal(e('apni jaankari badalni hai'), 'any');
});

test('editIn: never starts on normal talk', () => {
  assert.equal(e('mera naam Kamla hai'), null);
  assert.equal(e('Shreyank ko phone lagao'), null);
  assert.equal(e('mujhe naya phone chahiye'), null);
  assert.equal(e('ek kilo tamatar chahiye'), null);
  assert.equal(e('galat button dab gaya'), null);
  assert.equal(e('Shreyank ko video call karni hai'), null);
});

import { profileIn } from '../app/onboarding.js';
import { changeFor } from '../app/profile.js';

test('profileIn: opens the profile page', () => {
  assert.ok(profileIn(['meri jaankari dikhao']));
  assert.ok(profileIn(['profile kholo']));
  assert.ok(profileIn(['मेरी जानकारी दिखाओ']));
  assert.ok(profileIn(['settings kholo']));
  assert.ok(!profileIn(['paneer ki jaankari do']));
  assert.ok(!profileIn(['ek kilo tamatar chahiye']));
  assert.ok(!profileIn(['Shreyank ko video call karni hai']));
});

test('changeFor: what the profile page saves', () => {
  assert.deepEqual(changeFor('name', ' Kamla '), { name: 'Kamla' });
  assert.ok(changeFor('name', '').error);
  assert.deepEqual(changeFor('age', 'Nahi batana'), { age: '' });
  assert.deepEqual(changeFor('age', '60 – 70'), { age: '60 – 70' });
  assert.deepEqual(changeFor('lang', 'english'), { lang: 'english' });
  assert.ok(changeFor('lang', 'french').error);
  assert.deepEqual(changeFor('relation', 'Beti'), { helper: { relation: 'Beti' } });
  assert.deepEqual(changeFor('helperName', 'Rahul'), { helper: { name: 'Rahul' } });
  assert.deepEqual(changeFor('helperNumber', '98765 43210'), { helper: { number: '9876543210' } });
  assert.ok(changeFor('helperNumber', '98765').error);
});
