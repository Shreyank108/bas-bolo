// Bas Bolo on Android: Android's WebView has no speech recognition and no reliable speechSynthesis.
// This gives the web app the same browser APIs it already uses (SpeechRecognition, speechSynthesis),
// backed by Android's own SpeechRecognizer (hi-IN) and TextToSpeech. app.js and voice.js stay unchanged.
// Loaded before every other script (MainActivity inserts it at the top of <head>).
(function () {
  'use strict';
  var N = window.BasBoloNative;
  if (!N) return;
  window.BASBOLO_NATIVE = true;

  var seq = 0;

  /* ---------- listening ---------- */
  var recs = {};
  function resultList(alts, isFinal) {
    var list = alts.map(function (t) { return { transcript: t, confidence: 0 }; });
    list.isFinal = isFinal;
    list.item = function (i) { return list[i]; };
    return list;
  }
  function NativeSpeechRecognition() {
    this.lang = 'hi-IN'; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1;
    this.onstart = this.onresult = this.onerror = this.onend = null;
    this._id = 0; this._live = false;
  }
  NativeSpeechRecognition.prototype.start = function () {
    if (this._live) throw new DOMException('recognition has already started', 'InvalidStateError');
    this._live = true; this._id = ++seq; recs[this._id] = this;
    // quiet: listening while Bas Bolo speaks (barge-in), see NativeVoice.listenQuiet
    if (this.quiet && N.listenQuiet) N.listenQuiet(this._id, this.lang || 'hi-IN', this.maxAlternatives || 1);
    else N.listen(this._id, this.lang || 'hi-IN', this.maxAlternatives || 1, !!this.interimResults);
  };
  NativeSpeechRecognition.prototype.stop = function () { if (this._live) N.stopListening(this._id); };
  NativeSpeechRecognition.prototype.abort = function () {
    if (!this._live) return;
    N.cancelListening(this._id);
    this._fire('error', { error: 'aborted' });
    this._end();
  };
  NativeSpeechRecognition.prototype.addEventListener = function (type, fn) { this['on' + type] = fn; };
  NativeSpeechRecognition.prototype._fire = function (type, extra) {
    var fn = this['on' + type];
    if (!fn) return;
    var ev = { type: type, target: this };
    for (var k in extra) ev[k] = extra[k];
    try { fn.call(this, ev); } catch (e) { setTimeout(function () { throw e; }); }
  };
  NativeSpeechRecognition.prototype._end = function () {
    if (!this._live) return;
    this._live = false; delete recs[this._id];
    this._fire('end', {});
  };

  /* ---------- speaking (device voice; the neural Swara voice still comes from /api/tts) ---------- */
  var utts = {};
  var hindi = { name: 'Android Hindi', lang: 'hi-IN', voiceURI: 'android-hi-IN', localService: true, default: true };
  function Utterance(text) {
    this.text = text || ''; this.lang = 'hi-IN'; this.rate = 1; this.pitch = 1; this.volume = 1; this.voice = null;
    this.onstart = this.onend = this.onerror = null;
  }
  function fireUtt(u, type, extra) {
    var fn = u['on' + type];
    if (!fn) return;
    var ev = { type: type, utterance: u };
    for (var k in extra) ev[k] = extra[k];
    try { fn.call(u, ev); } catch (e) { setTimeout(function () { throw e; }); }
  }
  var synth = {
    speaking: false, pending: false, paused: false, onvoiceschanged: null,
    getVoices: function () { return [hindi]; },
    speak: function (u) {
      var id = ++seq; utts[id] = u; synth.speaking = true;
      N.speak(id, String(u.text || ''), u.lang || 'hi-IN', +u.rate || 1, +u.pitch || 1);
    },
    cancel: function () {
      var ids = Object.keys(utts);
      if (!ids.length) return;
      N.stopSpeaking();
      ids.forEach(function (id) { var u = utts[id]; delete utts[id]; fireUtt(u, 'end', {}); });
      synth.speaking = false;
    },
    pause: function () {}, resume: function () {},
    addEventListener: function () {}, removeEventListener: function () {},
  };

  /* ---------- events from Android ---------- */
  window.__bbNative = {
    rec: function (id, type, data) {
      var r = recs[id];
      if (!r) return;
      if (type === 'start') r._fire('start', {});
      else if (type === 'partial' || type === 'final') r._fire('result', { resultIndex: 0, results: [resultList(data, type === 'final')] });
      else if (type === 'error') r._fire('error', { error: data });
      else if (type === 'end') r._end();
    },
    tts: function (id, type) {
      var u = utts[id];
      if (!u) return;
      if (type === 'start') return fireUtt(u, 'start', {});
      delete utts[id];
      if (!Object.keys(utts).length) synth.speaking = false;
      fireUtt(u, type === 'error' ? 'error' : 'end', type === 'error' ? { error: 'synthesis-failed' } : {});
    },
    // the shop on screen (Blinkit/Zepto), read by GuideService; app.js listens for these
    shop: function (s) { window.dispatchEvent(new CustomEvent('bb-shop', { detail: s })); },
    shopTap: function (t) { window.dispatchEvent(new CustomEvent('bb-shoptap', { detail: t })); },
    callUp: function (app) { window.dispatchEvent(new CustomEvent('bb-callup', { detail: app })); },
    callDown: function (r) { window.dispatchEvent(new CustomEvent('bb-calldown', { detail: r })); },
    contactsPerm: function (ok) { window.dispatchEvent(new CustomEvent('bb-contacts', { detail: !!ok })); },
    guideChanged: function (on) { window.dispatchEvent(new CustomEvent('bb-guide', { detail: !!on })); },
    showMe: function () { window.dispatchEvent(new CustomEvent('bb-showme')); },
  };

  /* ---------- what Bas Bolo is doing, for the floating bubble when the app is minimized ---------- */
  var last = '';
  function report() {
    var b = document.body;
    if (!b || !N.state) return;
    var inApp = b.dataset.mode === 'app';
    var said = document.getElementById(inApp ? 'floatText' : 'said');
    var heard = document.getElementById(inApp ? 'floatHeard' : 'heard');
    var s = [said ? said.textContent : '', heard && !heard.hidden ? heard.textContent : '',
      b.classList.contains('listening'), b.classList.contains('speaking'), b.classList.contains('thinking'), inApp, b.dataset.guiding === '1'];
    var key = JSON.stringify(s);
    if (key === last) return;
    last = key;
    N.state(s[0], s[1], s[2], s[3], s[4], s[5], s[6]);
  }
  var queued = false;
  function soon() { if (!queued) { queued = true; Promise.resolve().then(function () { queued = false; report(); }); } }
  document.addEventListener('DOMContentLoaded', function () {
    new MutationObserver(soon).observe(document.body, {
      subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'hidden', 'data-mode', 'data-guiding'],
    });
    report();
  });

  window.SpeechRecognition = NativeSpeechRecognition;
  window.webkitSpeechRecognition = NativeSpeechRecognition;
  window.SpeechSynthesisUtterance = Utterance;
  try { Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true, writable: true }); }
  catch (e) { /* keep the WebView's own */ }
})();
