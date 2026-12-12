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
