// Bas Bolo website: smooth scroll (Locomotive v5 on Lenis), GSAP + ScrollTrigger + SplitText for motion,
// Three.js for the phone (scene.js). Content is plain HTML; everything here is enhancement.
import 'locomotive-scroll/locomotive-scroll.css';
import './style.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import LocomotiveScroll from 'locomotive-scroll';
import rects from './rects.json';

gsap.registerPlugin(ScrollTrigger, SplitText);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const html = document.documentElement;

/* =================== smooth scroll =================== */
gsap.ticker.lagSmoothing(0);
const loco = new LocomotiveScroll({
  lenisOptions: { lerp: reduced ? 1 : 0.085, smoothWheel: !reduced, wheelMultiplier: 0.95 },
  scrollCallback: () => ScrollTrigger.update(),
  initCustomTicker: (render) => gsap.ticker.add(render),
  destroyCustomTicker: (render) => gsap.ticker.remove(render),
});
const lenis = () => loco.lenisInstance;
// anchors glide instead of jumping
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const id = a.getAttribute('href');
  const el = id === '#top' ? 0 : $(id);
  if (el === null) return;
  e.preventDefault();
  loco.scrollTo(el, { duration: 1.4, offset: 0 });
});

/* =================== WebGL (optional: the page works without it) =================== */
let gl = null;
const screens = {};
for (const n of ['home', 'listen', 'compare', 'guide', 'stop', 'onb1']) screens[n] = `img/screens/${n}.webp`;
let texturesReady = false;
const pct = $('#loaderPct');
const setPct = (v) => { if (pct) pct.textContent = Math.round(v * 100); };

function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
const glReady = (async () => {
  if (!hasWebGL()) { html.classList.add('no-gl'); return; }
  try {
    const { createScene } = await import('./scene.js');
    await new Promise((resolve) => {
      gl = createScene($('#gl'), { screens, rects, onProgress: setPct, onReady: resolve });
      setTimeout(resolve, 6000); // never hold the page hostage to a slow image
    });
    texturesReady = true;
    gl.setScreen('home', true);
  } catch (err) {
    console.warn('WebGL off:', err);
    html.classList.add('no-gl');
    gl = null;
  }
})();

/* =================== loader -> intro =================== */
const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
const minTime = new Promise(r => setTimeout(r, reduced ? 200 : 1100));
Promise.all([glReady, fontsReady, minTime]).then(() => {
  setPct(1);
  splitAll();
  buildScroll();
  intro();
});

function intro() {
  document.body.classList.remove('is-loading');
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  tl.to('#loader .loader-wave i', { scaleY: 0, duration: .5, stagger: .05, ease: 'power3.in' })
    .to('#loader', { clipPath: 'inset(0 0 100% 0)', duration: 1, ease: 'expo.inOut' }, '-=.15')
    .set('#loader', { display: 'none' });
  const title = $('.hero-title');
  if (title && title._split) tl.from(title._split.chars, { yPercent: 115, rotate: 6, duration: 1.3, stagger: .045 }, '-=.55');
  tl.from('.hero .eyebrow', { y: 20, opacity: 0, duration: 1 }, '<.1')
    .from('.hero [data-reveal]', { y: 34, opacity: 0, duration: 1.1, stagger: .09 }, '<.15')
    .from('.nav > *', { y: -24, opacity: 0, duration: 1, stagger: .06, clearProps: 'transform,opacity' }, '<')
    .from('.bubble', { scale: .6, opacity: 0, duration: 1, stagger: .25, ease: 'back.out(2)' }, '<.4')
    .from('.marquee', { opacity: 0, duration: 1 }, '<');
  if (gl) {
    gl.S.stage = $('#heroStage');
    gl.S.intro = 1;
    tl.to(gl.S, { intro: 0, duration: reduced ? .01 : 2.2, ease: 'expo.out' }, 1.0);
  }
  tl.add(() => ScrollTrigger.refresh());
}

/* =================== text splitting =================== */
function splitAll() {
  $$('[data-split]').forEach((el) => {
    if (el.classList.contains('hero-title') || el.classList.contains('foot-big')) {
      el._split = SplitText.create(el, { type: 'words,chars', mask: 'chars' });
    } else {
      el._split = SplitText.create(el, { type: 'words', mask: 'words' });
    }
  });
}

/* =================== everything on scroll =================== */
function buildScroll() {
  // section headings rise word by word
  $$('[data-split]').forEach((el) => {
    if (el.classList.contains('hero-title')) return;
    const parts = el._split.chars?.length && el.classList.contains('foot-big') ? el._split.chars : el._split.words;
    gsap.from(parts, {
      yPercent: 110, duration: 1.1, ease: 'expo.out', stagger: el.classList.contains('foot-big') ? .05 : .04,
      scrollTrigger: { trigger: el, start: 'top 85%' },
    });
  });
  $$('.kicker').forEach((k) => gsap.from(k, { x: -20, opacity: 0, duration: .9, ease: 'expo.out', scrollTrigger: { trigger: k, start: 'top 90%' } }));
  $$('.source, .onboard-note, .hood-note, .team-line').forEach((n) => gsap.from(n, { y: 24, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: n, start: 'top 92%' } }));

  // hero copy drifts up as you leave; the bubbles float
  gsap.to('.hero-copy', { yPercent: -18, opacity: .2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  if (!reduced) {
    gsap.to('.bubble-a', { y: -14, duration: 2.6, yoyo: true, repeat: -1, ease: 'sine.inOut' });
    gsap.to('.bubble-b', { y: 12, duration: 3.1, yoyo: true, repeat: -1, ease: 'sine.inOut' });
  }

  // nav: hides going down, comes back going up; light text over paper
  const nav = $('#nav');
  let lastY = 0;
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (self) => {
      const y = self.scroll();
      nav.classList.toggle('solid', y > 40);
      nav.classList.toggle('hide', y > 300 && y > lastY && self.direction === 1);
      lastY = y;
    },
  });
  $$('.paper').forEach((sec) => ScrollTrigger.create({
    trigger: sec, start: 'top 40px', end: 'bottom 40px',
    onToggle: (self) => nav.classList.toggle('light', self.isActive),
  }));

  // problem: the chat plays out, then the stats
  const chat = gsap.timeline({ scrollTrigger: { trigger: '.chat', start: 'top 70%' } });
  chat.from('.chat .msg.in:not(.last)', { y: 20, opacity: 0, duration: .6, stagger: .55, ease: 'back.out(1.6)' })
    .from('.chat .typing', { scale: .5, opacity: 0, duration: .35, transformOrigin: 'right center' }, '+=.2')
    .to('.chat .typing', { scale: .5, opacity: 0, height: 0, padding: 0, margin: 0, duration: .3 }, '+=1.1')
    .from('.chat .msg.out', { y: 20, opacity: 0, duration: .6, ease: 'back.out(1.6)' }, '<')
    .from('.chat .msg.last', { y: 20, opacity: 0, scale: .96, duration: .7, ease: 'back.out(1.6)' }, '+=.7');
  $$('.stat').forEach((st, i) => {
    const arc = $('.arc', st), p = parseFloat(arc.style.getPropertyValue('--p'));
    gsap.to(arc, { strokeDashoffset: 100 - p, duration: 1.8, ease: 'expo.out', delay: i * .15, scrollTrigger: { trigger: st, start: 'top 80%' } });
    gsap.from(st, { y: 30, opacity: 0, duration: 1, ease: 'expo.out', delay: i * .15, scrollTrigger: { trigger: st, start: 'top 85%' } });
  });
  gsap.from('.stat-line', { x: -24, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: '.stat-line', start: 'top 90%' } });

  // counters
  $$('[data-count]').forEach((el) => {
    const n = +el.dataset.count, o = { v: 0 };
    gsap.to(o, { v: n, duration: 2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%' }, onUpdate: () => { el.textContent = Math.round(o.v); } });
  });

  // who: circles grow from their centre
  gsap.from('.orb', { scale: .4, opacity: 0, duration: 1.4, ease: 'expo.out', stagger: .14, scrollTrigger: { trigger: '.who-grid', start: 'top 75%' } });
  gsap.from('.who-item p', { y: 20, opacity: 0, duration: 1, ease: 'expo.out', stagger: .14, delay: .3, scrollTrigger: { trigger: '.who-grid', start: 'top 75%' } });

  // rules
  gsap.from('.rule', { y: 70, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: .12, scrollTrigger: { trigger: '.rules-grid', start: 'top 80%' } });
  gsap.from('.rule-badge', { scale: .5, rotate: -20, duration: 1.4, ease: 'elastic.out(1, .6)', stagger: .12, scrollTrigger: { trigger: '.rules-grid', start: 'top 80%' } });

  buildDemo();

  // onboarding phones
  gsap.from('.mock', { y: 120, opacity: 0, rotate: (i) => [-4, 3, -2, 4][i], duration: 1.4, ease: 'expo.out', stagger: .1, scrollTrigger: { trigger: '.phones', start: 'top 85%' } });

  // under the hood: the line draws, the cards drop in along it
  gsap.to('.pipe-line path', { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: '.pipe', start: 'top 75%', end: 'bottom 55%', scrub: 1 } });
  gsap.from('.pipe-card', { y: 50, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: .1, scrollTrigger: { trigger: '.pipe', start: 'top 78%' } });

  // download
  gsap.from('.download .btn-xl, .install li, .lite-note', { y: 34, opacity: 0, duration: 1, ease: 'expo.out', stagger: .08, scrollTrigger: { trigger: '.download-copy', start: 'top 70%' } });

  // team
  gsap.from('.member', { y: 50, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: .12, scrollTrigger: { trigger: '.team-grid', start: 'top 82%' } });
  gsap.from('.avatar', { scale: 0, duration: 1.2, ease: 'elastic.out(1, .55)', stagger: .12, scrollTrigger: { trigger: '.team-grid', start: 'top 82%' } });
  gsap.from('.ask', { y: 60, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.ask', start: 'top 85%' } });
  gsap.from('.road li', { x: 30, opacity: 0, duration: 1, ease: 'expo.out', stagger: .1, scrollTrigger: { trigger: '.ask', start: 'top 80%' } });
  gsap.from('.foot-wave i', { scaleY: 0, duration: 1, ease: 'expo.out', stagger: .04, scrollTrigger: { trigger: '.foot', start: 'top 80%' } });

  watchGLSections();
}

/* =================== the demo: pinned, scroll walks through the five steps =================== */
const STEPS = [
  { screen: 'listen', ring: null, amp: 1.5, pose: { ry: -.2, rx: .05, rz: .02 } },
  { screen: 'compare', ring: 'list', amp: .6, pose: { ry: -.12, rx: .02, rz: 0 } },
  { screen: 'compare', ring: 'cheap', amp: .6, pose: { ry: -.26, rx: .06, rz: -.02 } },
  { screen: 'guide', ring: 'search', amp: .5, pose: { ry: -.08, rx: .03, rz: .01 } },
  { screen: 'stop', ring: null, amp: .35, pose: { ry: -.22, rx: .04, rz: .02 } },
];
let demoStep = -1, active = null; // active = which data-gl section owns the phone
function applyDemo() {
  if (!gl || active !== 'demo' || demoStep < 0) return;
  const s = STEPS[demoStep];
  gl.setScreen(s.screen);
  gl.setRing(s.ring);
  gl.S.amp = s.amp;
  gsap.to(gl.S.pose, { ...s.pose, duration: 1.2, ease: 'expo.out', overwrite: 'auto' });
}
function setDemoStep(i) {
  if (i === demoStep) return;
  demoStep = i;
  $$('.step').forEach((li, k) => { li.classList.toggle('on', k === i); li.classList.toggle('done', k < i); });
  applyDemo();
}
function buildDemo() {
  const mobile = matchMedia('(max-width: 960px)').matches;
  setDemoStep(0);
  ScrollTrigger.create({
    trigger: '.demo', start: 'top top', end: () => `+=${innerHeight * (mobile ? 3.2 : 4)}`,
    pin: '.demo-pin', pinSpacing: true, scrub: true, anticipatePin: 1,
    onUpdate: (self) => {
      setDemoStep(Math.min(4, Math.floor(self.progress * 5)));
      gsap.set('#demoBar', { scaleX: self.progress });
    },
  });
  gsap.from('.demo-quote', { y: 40, opacity: 0, duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: '.demo', start: 'top 70%' } });
}

/* =================== which WebGL stage is on screen =================== */
// The pinned demo is several screens tall, so "most visible pixels" decides, checked on every scroll.
function watchGLSections() {
  if (!gl) return;
  const secs = $$('[data-gl]').map((el) => ({ el, key: el.dataset.gl }));
  const stageOf = { hero: $('#heroStage'), demo: $('#demoStage'), download: $('#downloadStage') };
  const screenOf = { hero: 'home', download: 'onb1' };
  const poseOf = { hero: { ry: -.32, rx: .04, rz: .02 }, download: { ry: .34, rx: .05, rz: -.03 } };
  const check = () => {
    let best = null, bestPx = 0;
    for (const { el, key } of secs) {
      const r = el.getBoundingClientRect();
      const px = Math.min(innerHeight, r.bottom) - Math.max(0, r.top);
      if (px > bestPx) { bestPx = px; best = key; }
    }
    gl.S.visible = bestPx > 0;
    if (!best || best === active) return;
    active = best;
    gl.S.stage = stageOf[best];
    gsap.to(gl.S, { demo: best === 'demo' ? 1 : 0, duration: .35, overwrite: 'auto' });
    if (best === 'demo') applyDemo();
    else {
      gl.setScreen(screenOf[best]); gl.setRing(null); gl.S.amp = best === 'hero' ? .55 : .45;
      gsap.to(gl.S.pose, { ...poseOf[best], duration: 1.4, ease: 'expo.out', overwrite: 'auto' });
    }
  };
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: check, onRefresh: check });
  addEventListener('resize', check);
  check();
}

/* =================== magnetic buttons + the cursor ring that wraps them =================== */
if (finePointer && !reduced) {
  const cur = $('#cursor');
  const qx = gsap.quickTo(cur, 'x', { duration: .45, ease: 'power3.out' });
  const qy = gsap.quickTo(cur, 'y', { duration: .45, ease: 'power3.out' });
  let over = null;
  addEventListener('pointermove', (e) => {
    cur.classList.add('on');
    if (over) {
      const r = over.getBoundingClientRect();
      qx(r.left + r.width / 2); qy(r.top + r.height / 2);
    } else { qx(e.clientX); qy(e.clientY); }
  }, { passive: true });
  document.addEventListener('pointerleave', () => cur.classList.remove('on'));
  $$('[data-magnet]').forEach((el) => {
    const mx = gsap.quickTo(el, 'x', { duration: .6, ease: 'elastic.out(1, .5)' });
    const my = gsap.quickTo(el, 'y', { duration: .6, ease: 'elastic.out(1, .5)' });
    el.addEventListener('pointerenter', () => {
      over = el;
      const r = el.getBoundingClientRect();
      gsap.to(cur, { width: r.width + 14, height: r.height + 14, borderRadius: Math.min(r.height / 2 + 7, 40), duration: .45, ease: 'expo.out' });
    });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      mx((e.clientX - (r.left + r.width / 2)) * .25); my((e.clientY - (r.top + r.height / 2)) * .3);
    });
    el.addEventListener('pointerleave', () => {
      over = null; mx(0); my(0);
      gsap.to(cur, { width: 34, height: 34, borderRadius: 17, duration: .45, ease: 'expo.out' });
    });
  });
}

addEventListener('load', () => ScrollTrigger.refresh());
