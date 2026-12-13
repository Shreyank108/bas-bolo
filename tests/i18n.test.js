// English and Kannada: what they say is turned into the Hinglish our tested parsers know, and the lines they hear
// come in their language. Hindi / Hinglish must stay exactly as before.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as I from '../app/i18n.js';
import { interpret } from '../app/brain.js';
import { parseCall, isCall } from '../app/calls.js';
import { parseRoute } from '../app/maps.js';
import { recipeIn, musicIn, foodIn, emergencyIn, goHomeIn, stepCommand } from '../app/media.js';
import { parseLang, parseName, parseAge, parseRelation, parseDigits, relLabel, ageLabel } from '../app/onboarding.js';

const as = (lang, text) => { I.setLang(lang); return I.convertAlts([text]); };
test.afterEach(() => I.setLang('hindi'));

test('L(): Hinglish for Hindi and Hinglish, English, Kannada; fallbacks', () => {
  I.setLang('hindi'); assert.equal(I.L('Haan', 'Yes', 'ಹೌದು'), 'Haan');
  I.setLang('hinglish'); assert.equal(I.L('Haan', 'Yes', 'ಹೌದು'), 'Haan');
  I.setLang('english'); assert.equal(I.L('Haan', 'Yes', 'ಹೌದು'), 'Yes');
  I.setLang('kannada'); assert.equal(I.L('Haan', 'Yes', 'ಹೌದು'), 'ಹೌದು');
  assert.equal(I.L('Haan', 'Yes'), 'Yes'); // no Kannada line: English
  assert.equal(I.L('हाँ', null, null), null); // a Hindi-only line: nothing
  I.setLang('tamil'); assert.equal(I.lang(), 'hindi'); // unknown: Hindi
});

test('recognizer and voice follow the language', () => {
  I.setLang('hindi'); assert.equal(I.recogLang(), 'hi-IN'); assert.equal(I.ttsVoice(), 'swara');
  I.setLang('english'); assert.equal(I.recogLang(), 'en-IN'); assert.equal(I.ttsVoice(), 'neerja');
  I.setLang('kannada'); assert.equal(I.recogLang(), 'kn-IN'); assert.equal(I.ttsVoice(), 'sapna');
});

test('Hindi and Hinglish words are never changed', () => {
  for (const l of ['hindi', 'hinglish']) {
    assert.deepEqual(as(l, 'ek kilo tamatar chahiye'), ['ek kilo tamatar chahiye']);
    assert.deepEqual(as(l, 'राजू को वीडियो कॉल करो'), ['राजू को वीडियो कॉल करो']);
  }
});

test('English: shopping, yes / no, guide words', () => {
  let u = interpret(as('english', 'I want two kilo tomatoes'), 'ask');
  assert.equal(u.type, 'want'); assert.equal(u.item.id, 'tomato'); assert.equal(u.qty, 2);
  u = interpret(as('english', 'I need half a kilo of onions'), 'ask');
  assert.equal(u.item.id, 'onion'); assert.equal(u.qty, 0.5);
  assert.equal(interpret(as('english', 'one and a half kilo potatoes'), 'ask').qty, 1.5);
  assert.equal(interpret(as('english', 'yes'), 'confirm').type, 'yes');
  assert.equal(interpret(as('english', 'no thanks'), 'confirm').type, 'no');
  assert.equal(interpret(as('english', 'repeat that please'), 'ask').type, 'repeat');
  assert.equal(interpret(as('english', 'go back'), 'guide').type, 'back');
  assert.equal(interpret(as('english', 'up to fifty'), 'budget').budget.max, 50);
  assert.equal(stepCommand(as('english', 'next')), 'next');
});

test('English: calls, maps, recipes, music, food, emergency, home', () => {
  assert.deepEqual(parseCall(as('english', 'call Raju')), { kind: 'voice', name: 'raju', relation: null });
  assert.deepEqual(parseCall(as('english', 'video call my son')), { kind: 'video', name: null, relation: 'Beta' });
  assert.equal(parseCall(as('english', 'can you call my daughter')).relation, 'Beti');
  assert.ok(isCall(as('english', 'talk to Meena')));
  assert.equal(parseRoute(as('english', 'directions to India Gate')).place, 'india gate');
  assert.equal(parseRoute(as('english', 'take me home')).place, 'Home');
  assert.equal(parseRoute(as('english', 'how do I get to the railway station by bus')).mode, 'transit');
  assert.equal(recipeIn(as('english', 'how do I make paneer butter masala')), 'paneer butter masala');
  assert.match(musicIn(as('english', 'play Kishore Kumar songs')).query, /kishore kumar/i);
  assert.equal(musicIn(as('english', 'play hanuman bhajan')).kind, 'bhajan');
  assert.equal(foodIn(as('english', 'I want to eat biryani')).dish, 'biryani');
  assert.deepEqual(foodIn(as('english', 'order pizza from zomato')), { dish: 'pizza', say: 'pizza', app: 'zomato' });
  assert.equal(emergencyIn(as('english', 'I fell down')), 'strong');
  assert.equal(emergencyIn(as('english', 'I am not feeling well')), 'strong');
  assert.ok(goHomeIn(as('english', 'go home')));
});

test('Kannada: script is understood the same way', () => {
  let u = interpret(as('kannada', 'ಎರಡು ಕಿಲೋ ಟೊಮೆಟೊ ಬೇಕು'), 'ask');
  assert.equal(u.type, 'want'); assert.equal(u.item.id, 'tomato'); assert.equal(u.qty, 2);
  assert.equal(interpret(as('kannada', 'ಅರ್ಧ ಕಿಲೋ ಈರುಳ್ಳಿ'), 'ask').item.id, 'onion');
  assert.equal(interpret(as('kannada', 'ಹೌದು'), 'confirm').type, 'yes');
  assert.equal(interpret(as('kannada', 'ಇಲ್ಲ'), 'confirm').type, 'no');
  assert.equal(interpret(as('kannada', 'ಮತ್ತೆ ಹೇಳಿ'), 'ask').type, 'repeat');
  assert.equal(interpret(as('kannada', 'ಒಂದು ನಿಮಿಷ'), 'ask').type, 'pause');
  assert.equal(interpret(as('kannada', 'ನೂರು ರೂಪಾಯಿ ಒಳಗೆ'), 'budget').budget.max, 100);
  assert.equal(parseCall(as('kannada', 'ರಾಜುಗೆ ಕರೆ ಮಾಡಿ')).name, 'raaju');
  assert.deepEqual(parseCall(as('kannada', 'ಮಗಳಿಗೆ ವಿಡಿಯೋ ಕಾಲ್ ಮಾಡಿ')), { kind: 'video', name: null, relation: 'Beti' });
  assert.equal(parseCall(as('kannada', 'ಮಗನಿಗೆ ಕರೆ ಮಾಡಿ')).relation, 'Beta');
  assert.equal(parseRoute(as('kannada', 'ಮೈಸೂರಿಗೆ ದಾರಿ ತೋರಿಸಿ')).place, 'maisoor');
  assert.equal(parseRoute(as('kannada', 'ಮನೆಗೆ ಹೋಗಬೇಕು')).place, 'Home');
  assert.equal(recipeIn(as('kannada', 'ಪನೀರ್ ಹೇಗೆ ಮಾಡೋದು')), 'paneer');
  assert.equal(musicIn(as('kannada', 'ಹನುಮಾನ್ ಭಜನೆ ಹಾಕಿ')).kind, 'bhajan');
  assert.equal(foodIn(as('kannada', 'ಬಿರಿಯಾನಿ ತರಿಸಿ')).dish, 'biryani');
  assert.equal(emergencyIn(as('kannada', 'ನಾನು ಬಿದ್ದುಬಿಟ್ಟೆ')), 'strong');
  assert.equal(stepCommand(as('kannada', 'ಮುಂದೆ')), 'next');
});

test('welcome: Kannada is a language; names, ages, relations, digits in English and Kannada', () => {
  assert.equal(parseLang(['ಕನ್ನಡ']), 'kannada');
  assert.equal(parseLang(['कन्नड़']), 'kannada');
  assert.equal(parseLang(['English please']), 'english');
  assert.equal(parseLang(['हिंदी']), 'hindi');
  assert.equal(parseName(['my name is Kamla']), 'Kamla');
  assert.equal(parseName(['ನನ್ನ ಹೆಸರು ಕಮಲಾ']), 'ಕಮಲಾ');
  assert.equal(parseAge(['I am 72']), '70 se zyada');
  assert.equal(parseAge(['ಎಪ್ಪತ್ತು']), '70 se zyada');
  assert.equal(parseAge(['skip']), 'skip');
  assert.equal(parseRelation(['my grandson']), 'Pota');
  assert.equal(parseRelation(['ಮಗಳು']), 'Beti');
  assert.equal(parseRelation(['ಮಗ']), 'Beta');
  assert.equal(parseDigits(['ಒಂಬತ್ತು ಎಂಟು ಏಳು ಆರು ಐದು ನಾಲ್ಕು ಮೂರು ಎರಡು ಒಂದು ಸೊನ್ನೆ']), '9876543210');
  assert.equal(parseDigits(['nine eight double seven six five four three two one']), '9877654321');
  I.setLang('english'); assert.equal(relLabel('Pota'), 'Grandchild'); assert.equal(ageLabel('70 se zyada'), 'Over 70');
  I.setLang('kannada'); assert.equal(relLabel('Beti'), 'ಮಗಳು');
  I.setLang('hindi'); assert.equal(relLabel('Pota'), 'Pota'); assert.equal(ageLabel('50 se kam'), '50 se kam');
});
