import test from 'node:test';
import assert from 'node:assert/strict';
import { recipeIn, stepCommand, musicIn, musicAnswer, deityIn, videoPick, asksToDoIt, isBargeIn, newWords, stripEcho, emergencyIn, goHomeIn, foodIn, dishAnswer } from '../app/media.js';

test('recipe: finds the dish', () => {
  assert.equal(recipeIn(['paneer ki sabzi kaise banate hain']), 'paneer ki sabzi');
  assert.equal(recipeIn(['पनीर की सब्जी कैसे बनाते हैं']), 'पनीर की सब्जी');
  assert.equal(recipeIn(['mujhe aloo paratha banana sikhao']), 'aloo paratha');
  assert.equal(recipeIn(['dal makhani ki recipe batao']), 'dal makhani');
  assert.equal(recipeIn(['recipe batao kheer ki']), 'kheer');
  assert.equal(recipeIn(['ek kilo tamatar chahiye']), null);
  assert.equal(recipeIn(['Raju ko video call karni hai']), null);
});

test('recipe: step commands', () => {
  assert.equal(stepCommand(['aage']), 'next');
  assert.equal(stepCommand(['ho gaya']), 'next');
  assert.equal(stepCommand(['आगे बताओ']), 'next');
  assert.equal(stepCommand(['phir se bolo']), 'again');
  assert.equal(stepCommand(['peeche wala']), 'prev');
  assert.equal(stepCommand(['video dikhao']), 'video');
  assert.equal(stepCommand(['kya kya saman chahiye']), 'stuff');
  assert.equal(stepCommand(['bas band karo']), 'stop');
  assert.equal(stepCommand(['namak kitna daalna hai']), null);
});

test('music: bhajan with and without a deity', () => {
  assert.deepEqual(musicIn(['bhajan sunao']), { kind: 'bhajan', deity: null, query: null });
  const h = musicIn(['hanuman ji ka bhajan sunao']);
  assert.equal(h.kind, 'bhajan'); assert.equal(h.deity.id, 'hanuman');
  assert.equal(musicIn(['भजन सुनाओ']).kind, 'bhajan');
  assert.equal(musicIn(['krishna ji ki aarti chalao']).deity.id, 'krishna');
  assert.equal(musicIn(['ek kilo tamatar chahiye']), null);
});

test('music: songs', () => {
  const s = musicIn(['kishore kumar ke gaane sunao']);
  assert.equal(s.kind, 'song'); assert.equal(s.query, 'kishore kumar ke gaane');
  assert.deepEqual(musicIn(['gaana sunao']), { kind: 'song', deity: null, query: null });
});

test('music: the answer to "kaunse bhagwaan ka?"', () => {
  assert.equal(musicAnswer(['shiv ji ka']).deity.id, 'shiv');
  assert.equal(musicAnswer(['bajrangbali']).deity.id, 'hanuman');
  assert.equal(deityIn(['माता रानी']).id, 'durga');
  assert.equal(musicAnswer(['lata mangeshkar']).query, 'lata mangeshkar');
});

test('videos: which one', () => {
  assert.equal(videoPick(['pehla chalao']), 0);
  assert.equal(videoPick(['doosra wala']), 1);
  assert.equal(videoPick(['chalao']), -1);
  assert.equal(videoPick(['chala do']), -1);
  assert.equal(videoPick(['achha']), null);
});

test('internet: "tu kar de"', () => {
  assert.ok(asksToDoIt(['tu kar de']));
  assert.ok(asksToDoIt(['aap chalu kar do']));
  assert.ok(!asksToDoIt(['nahi']));
});

test('barge-in: our own voice is not the person', () => {
  const spoken = 'टमाटर कितना चाहिए? जैसे एक किलो या आधा किलो।';
  assert.ok(!isBargeIn('टमाटर कितना चाहिए जैसे', spoken));
  assert.ok(!isBargeIn('टमाटर कितना चाहिये', spoken)); // small recognizer differences
  assert.ok(isBargeIn('टमाटर कितना रुको', spoken));
  assert.ok(isBargeIn('दो किलो दे दो', spoken));
  assert.deepEqual(newWords('टमाटर कितना दो किलो', spoken), ['दो']);
  assert.equal(stripEcho('टमाटर कितना चाहिए दो किलो दे दो', spoken), 'दो किलो दे दो');
});

test('emergency words', () => {
  assert.equal(emergencyIn(['mujhe emergency hai']), 'strong');
  assert.equal(emergencyIn(['मेरी तबीयत खराब है']), 'strong');
  assert.equal(emergencyIn(['main gir gayi hoon']), 'strong');
  assert.equal(emergencyIn(['mujhe madad chahiye']), 'soft');
  assert.equal(emergencyIn(['ek kilo tamatar chahiye']), null);
  assert.equal(emergencyIn(['bhajan sunao']), null);
});

test('home by voice', () => {
  assert.equal(goHomeIn(['home screen par chalo']), true);
  assert.equal(goHomeIn(['शुरू से करो']), true);
  assert.equal(goHomeIn(['ghar ka pata home hai']), false);
});

test('food from a restaurant', () => {
  assert.deepEqual(foodIn(['biryani mangwani hai']), { dish: 'biryani', say: 'biryani', app: null });
  assert.deepEqual(foodIn(['zomato se pizza order karo']), { dish: 'pizza', say: 'pizza', app: 'zomato' });
  assert.deepEqual(foodIn(['मुझे बिरयानी मंगवानी है']), { dish: 'biryani', say: 'biryani', app: null });
  assert.equal(foodIn(['swiggy se masala dosa mangwa do']).dish, 'masala dosa');
  assert.deepEqual(foodIn(['khana mangwana hai']), { dish: '', say: '', app: null });
  assert.deepEqual(foodIn(['swiggy kholo']), { dish: '', say: '', app: 'swiggy' });
  assert.equal(foodIn(['pizza khani hai']).dish, 'pizza');
  assert.equal(foodIn(['ek kilo tamatar mangwana hai']), null);
  assert.equal(foodIn(['aloo paratha banana sikhao']), null);
  assert.equal(foodIn(['biryani kaise banate hain']), null);
  assert.equal(foodIn(['instamart se doodh mangwao']), null);
  assert.equal(foodIn(['mangalwar ko pizza']), null);
  assert.deepEqual(dishAnswer(['momos']), { dish: 'momos', say: 'momos' });
  assert.deepEqual(dishAnswer(['kadhai paneer chahiye']), { dish: 'kadhai paneer', say: 'kadhai paneer' });
});
