import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isRoute, parseRoute } from '../app/maps.js';

test('route sentences are recognised, calls and shopping are not', () => {
  assert.ok(isRoute(['India Gate jaana hai']));
  assert.ok(isRoute(['मंदिर कैसे जाएं']));
  assert.ok(isRoute(['AIIMS hospital tak kaise pahunche']));
  assert.ok(!isRoute(['Raju ko video call karo']));
  assert.ok(!isRoute(['ek kilo tamatar chahiye']));
});

test('parseRoute: the place and how to go', () => {
  assert.deepEqual(parseRoute(['India Gate jaana hai']), { place: 'India Gate', mode: 'drive' });
  assert.deepEqual(parseRoute(['mujhe station ka raasta batao']), { place: 'station', mode: 'drive' });
  assert.deepEqual(parseRoute(['मुझे इंडिया गेट जाना है']), { place: 'इंडिया गेट', mode: 'drive' });
  assert.deepEqual(parseRoute(['पैदल मंदिर कैसे जाऊं']), { place: 'मंदिर', mode: 'walk' });
  assert.deepEqual(parseRoute(['bus se Chandni Chowk jaana hai']), { place: 'Chandni Chowk', mode: 'transit' });
  assert.equal(parseRoute(['ghar ka rasta dikhao']).place, 'Home');
  assert.equal(parseRoute(['kahin jaana hai']).place, null);
});
