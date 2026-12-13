// The WebGL layer: a phone that carries the real app screens, the haldi ring that lands on the exact button,
// and a field of points that moves like a voice. One fixed canvas behind the page; it shows through the sections
// marked data-gl (hero, demo, download) and sleeps while solid sections cover it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const SHOT_W = 390, SHOT_H = 844; // the screenshots are 390 x 844 CSS px
const NAVY = new THREE.Color('#121C3B');
const HALDI = new THREE.Color('#F2A900');

export function createScene(canvas, { screens, rects, onProgress, onReady }) {
  const mobile = matchMedia('(max-width: 960px)').matches;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(NAVY, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(0, 0, 14);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight('#fff4dc', 1.4); key.position.set(4, 6, 8); scene.add(key);
  const rim = new THREE.DirectionalLight('#8aa0ff', 1.2); rim.position.set(-6, 2, -4); scene.add(rim);

  /* ---------- textures ---------- */
  const manager = new THREE.LoadingManager();
  manager.onProgress = (_u, done, total) => onProgress?.(done / total);
  manager.onLoad = () => onReady?.();
  const loader = new THREE.TextureLoader(manager);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const tex = {};
  for (const [name, url] of Object.entries(screens)) {
    tex[name] = loader.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.generateMipmaps = true; });
  }

  /* ---------- the phone ---------- */
  const SW = 1.86, SH = SW * SHOT_H / SHOT_W;           // screen size in world units
  const BW = SW + 0.16, BH = SH + 0.18, BD = 0.24;       // body
  const phone = new THREE.Group();
  const tilt = new THREE.Group(); tilt.add(phone);       // tilt = pose from the page; phone = idle float
  scene.add(tilt);

  const bodyMat = new THREE.MeshPhysicalMaterial({ color: '#0d1430', metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.18 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(BW, BH, BD, 8, 0.3), bodyMat);
  phone.add(body);
  // a thin haldi edge band, the brand colour on the frame
  const band = new THREE.Mesh(new RoundedBoxGeometry(BW + 0.012, BH + 0.012, BD * 0.36, 8, 0.3),
    new THREE.MeshPhysicalMaterial({ color: '#c88a00', metalness: 0.9, roughness: 0.25 }));
  phone.add(band);
  for (const [y, h] of [[1.05, 0.5], [0.4, 0.32]]) { // side buttons
    const b = new THREE.Mesh(new RoundedBoxGeometry(0.05, h, 0.09, 3, 0.02), bodyMat);
    b.position.set(BW / 2 + 0.012, y, 0); phone.add(b);
  }

  const screenMat = new THREE.ShaderMaterial({
    uniforms: {
      uA: { value: null }, uB: { value: null }, uMix: { value: 0 },
      uSize: { value: new THREE.Vector2(SW, SH) }, uRadius: { value: 0.22 }, uTime: { value: 0 }, uOn: { value: 1 },
    },
    vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uA; uniform sampler2D uB; uniform float uMix; uniform vec2 uSize; uniform float uRadius; uniform float uTime; uniform float uOn;
      varying vec2 vUv;
      float rbox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q,0.)) + min(max(q.x,q.y),0.) - r; }
      void main(){
        vec2 p = (vUv - .5) * uSize;
        float d = rbox(p, uSize * .5, uRadius);
        float a = 1. - smoothstep(-.004, .004, d);
        if (a < .01) discard;
        // wipe from B over A, along y, with a soft haldi seam
        float edge = uMix * 1.25 - .125;
        float t = 1. - smoothstep(edge - .06, edge + .06, 1. - vUv.y);
        vec4 ca = texture2D(uA, vUv), cb = texture2D(uB, vUv);
        vec3 col = mix(ca.rgb, cb.rgb, t);
        float seam = (uMix > .001 && uMix < .999) ? exp(-pow((1. - vUv.y - edge) * 28., 2.)) : 0.;
        col = mix(col, vec3(.95,.66,0.), seam * .55);
        // punch-hole camera
        float cam = length(p - vec2(0., uSize.y * .5 - .085)) - .035;
        col = mix(vec3(.01), col, smoothstep(0., .006, cam));
        // glass sheen
        float sheen = smoothstep(.35, 0., abs(vUv.x + vUv.y * .5 - .95)) * .05;
        col += sheen;
        col *= uOn;
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`,
    transparent: true,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), screenMat);
  screen.position.z = BD / 2 + 0.002;
  phone.add(screen);

  // the back: the logo, for the moment it turns around
  const backMat = new THREE.MeshBasicMaterial({ map: logoTexture(), transparent: true });
  backMat.map.colorSpace = THREE.SRGBColorSpace;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), backMat);
  back.position.z = -BD / 2 - 0.003; back.rotation.y = Math.PI; back.position.y = 0.5;
  phone.add(back);

  /* ---------- the ring: a rounded-rect stroke with a glow, sized to the button it points at ---------- */
  const ringMat = new THREE.ShaderMaterial({
    uniforms: { uBox: { value: new THREE.Vector2(1, .3) }, uPad: { value: .14 }, uOpacity: { value: 0 }, uTime: { value: 0 }, uColor: { value: HALDI.clone() } },
    vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: /* glsl */`
      uniform vec2 uBox; uniform float uPad; uniform float uOpacity; uniform float uTime; uniform vec3 uColor; varying vec2 vUv;
      float rbox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q,0.)) + min(max(q.x,q.y),0.) - r; }
      void main(){
        vec2 full = uBox + uPad * 2.;
        vec2 p = (vUv - .5) * full;
        float r = min(.09, min(uBox.x, uBox.y) * .5);
        float d = rbox(p, uBox * .5, r);
        float pulse = .5 + .5 * sin(uTime * 4.);
        float stroke = 1. - smoothstep(.012, .02, abs(d - .006));
        float glow = exp(-max(d, 0.) * (16. - pulse * 6.)) * step(0., d) * .55;
        float a = (stroke + glow) * uOpacity;
        gl_FragColor = vec4(uColor * (1.2 + stroke * .6), a);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), ringMat);
  ring.position.z = BD / 2 + 0.01;
  phone.add(ring);
  const ringAt = (r) => { // CSS px rect on the screenshot -> local phone coords
    const cx = (r.x + r.w / 2) / SHOT_W, cy = (r.y + r.h / 2) / SHOT_H;
    return { x: (cx - .5) * SW, y: (.5 - cy) * SH, w: r.w / SHOT_W * SW, h: r.h / SHOT_H * SH };
  };
  const RING = { list: ringAt(rects.list), cheap: ringAt(rects.compare), search: ringAt(rects.guide) };

  // a soft halo behind the phone
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({
    uniforms: { uColor: { value: HALDI.clone() }, uAmt: { value: .35 } },
    vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: /* glsl */`uniform vec3 uColor; uniform float uAmt; varying vec2 vUv; void main(){ float d = length(vUv - .5) * 2.; float a = pow(max(0., 1. - d), 2.4) * uAmt; gl_FragColor = vec4(uColor, a);
#include <colorspace_fragment>
}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  halo.position.z = -1.2;
  tilt.add(halo);

  /* ---------- the voice field ---------- */
  const COLS = mobile ? 90 : 170, ROWS = mobile ? 34 : 56;
  const pos = new Float32Array(COLS * ROWS * 3), seed = new Float32Array(COLS * ROWS);
  for (let j = 0, k = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++, k++) {
    pos[k * 3] = (i / (COLS - 1) - .5) * 30; pos[k * 3 + 1] = 0; pos[k * 3 + 2] = (j / (ROWS - 1)) * -16 + 2;
    seed[k] = Math.random();
  }
  const fieldGeo = new THREE.BufferGeometry();
  fieldGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  fieldGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const fieldMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAmp: { value: .5 }, uColor: { value: HALDI.clone() }, uMouse: { value: new THREE.Vector2() }, uPx: { value: renderer.getPixelRatio() }, uAlpha: { value: .9 } },
    vertexShader: /* glsl */`
      uniform float uTime; uniform float uAmp; uniform vec2 uMouse; uniform float uPx; attribute float aSeed; varying float vA;
      void main(){
        vec3 p = position;
        float w = sin(p.x * .45 + uTime * 1.3) * .5 + sin(p.x * .9 - uTime * 2.1 + p.z * .4) * .25 + sin(p.z * .7 + uTime) * .25;
        float env = exp(-pow(p.x / 9., 2.));              // louder in the middle, like a voice
        p.y += w * uAmp * (.35 + env * 1.4);
        p.y += exp(-pow(length(p.xz - vec2(uMouse.x * 12., -3.)) / 3.5, 2.)) * .8 * uAmp;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float depth = clamp((-mv.z - 6.) / 22., 0., 1.);
        vA = (1. - depth) * (.35 + aSeed * .65) * smoothstep(15., 9., abs(p.x));
        gl_PointSize = (2.2 + aSeed * 1.6) * uPx * (12. / -mv.z);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; uniform float uAlpha; varying float vA;
      void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(uColor, vA * uAlpha * (1. - d * 1.6));
#include <colorspace_fragment>
}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const field = new THREE.Points(fieldGeo, fieldMat);
  field.position.set(0, -3.6, -2);
  field.rotation.x = 0.12;
  scene.add(field);

  /* ---------- state the page drives ---------- */
  const S = {
    stage: null,        // DOM element the phone sits in
    intro: 1,           // 1 = still turned around (back showing), 0 = facing us
    pose: { ry: -0.32, rx: 0.04, rz: 0.02 },
    demo: 0,            // 0 navy page, 1 haldi page (demo section on screen)
    amp: .55,
    ring: null, ringOn: 0,
    visible: true,
  };
  const mouse = new THREE.Vector2(), mouseS = new THREE.Vector2();
  addEventListener('pointermove', (e) => { mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight * 2 - 1)); }, { passive: true });

  let screenNow = null;
  function setScreen(name, instant = false) {
    if (!tex[name] || name === screenNow) return;
    if (!screenNow || instant) { screenMat.uniforms.uA.value = tex[name]; screenMat.uniforms.uMix.value = 0; screenNow = name; return; }
    screenMat.uniforms.uB.value = tex[name];
    screenNow = name;
    S.mixTarget = 1; S.mixFrom = performance.now();
  }
  function setRing(name) { S.ring = name ? RING[name] : null; }

  /* ---------- layout: put the phone over its stage element ---------- */
  const tmp = new THREE.Vector3();
  function stagePose(el) {
    const r = el.getBoundingClientRect();
    const d = camera.position.z;
    const visH = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), visW = visH * camera.aspect;
    const x = ((r.left + r.width / 2) / innerWidth - .5) * visW;
    const y = -((r.top + r.height / 2) / innerHeight - .5) * visH;
    const s = Math.min((r.height / innerHeight) * visH * .9 / BH, (r.width / innerWidth) * visW * .96 / BW);
    return { x, y, s, r };
  }

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    fieldMat.uniforms.uPx.value = renderer.getPixelRatio();
  }
  addEventListener('resize', resize); resize();

  /* ---------- loop ---------- */
  let last = performance.now(), t = 0;
  const bg = NAVY.clone();
  let first = true;
  function frame() {
    const now = performance.now(), dt = Math.min((now - last) / 1000, 1 / 20); last = now; t += dt;
    if (!S.visible) return;
    mouseS.lerp(mouse, 1 - Math.pow(.001, dt));

    // the page colour behind the phone: navy, or haldi in the demo
    bg.copy(NAVY).lerp(HALDI, S.demo);
    renderer.setClearColor(bg, 1);
    fieldMat.uniforms.uColor.value.copy(HALDI).lerp(NAVY, S.demo);
    fieldMat.uniforms.uAlpha.value = .9 - S.demo * .25;
    halo.material.uniforms.uColor.value.copy(HALDI).lerp(new THREE.Color('#ffffff'), S.demo);
    halo.material.uniforms.uAmt.value = .32 + S.demo * .18;

    if (S.stage) {
      const p = stagePose(S.stage);
      const k = first ? 1 : 1 - Math.pow(.0005, dt);
      tilt.position.x += (p.x - tilt.position.x) * k;
      tilt.position.y += (p.y - tilt.position.y) * Math.max(k, .5); // follow the scroll closely
      const sc = p.s * (1 - S.intro * .25);
      tilt.scale.setScalar(tilt.scale.x + (sc - tilt.scale.x) * k);
      first = false;
    }
    const ryT = S.pose.ry + S.intro * Math.PI * 1.15 + mouseS.x * .16;
    const rxT = S.pose.rx - mouseS.y * .1;
    const kr = 1 - Math.pow(.002, dt);
    tilt.rotation.y += (ryT - tilt.rotation.y) * kr;
    tilt.rotation.x += (rxT - tilt.rotation.x) * kr;
    tilt.rotation.z += (S.pose.rz - tilt.rotation.z) * kr;
    if (!reduced) { phone.position.y = Math.sin(t * .9) * .06; phone.rotation.z = Math.sin(t * .6) * .012; }

    // screen crossfade
    if (S.mixTarget) {
      const m = Math.min(1, (performance.now() - S.mixFrom) / 700);
      screenMat.uniforms.uMix.value = m * m * (3 - 2 * m);
      if (m >= 1) { screenMat.uniforms.uA.value = screenMat.uniforms.uB.value; screenMat.uniforms.uMix.value = 0; S.mixTarget = 0; }
    }
    screenMat.uniforms.uTime.value = t;

    // ring: glide to its button, fade in and out
    const want = S.ring ? 1 : 0;
    S.ringOn += (want - S.ringOn) * (1 - Math.pow(.004, dt));
    if (S.ring) {
      const k = 1 - Math.pow(.0008, dt);
      ring.position.x += (S.ring.x - ring.position.x) * k;
      ring.position.y += (S.ring.y - ring.position.y) * k;
      const u = ringMat.uniforms.uBox.value;
      u.x += (S.ring.w - u.x) * k; u.y += (S.ring.h - u.y) * k;
    }
    const pad = ringMat.uniforms.uPad.value;
    ring.scale.set(ringMat.uniforms.uBox.value.x + pad * 2, ringMat.uniforms.uBox.value.y + pad * 2, 1);
    ringMat.uniforms.uOpacity.value = S.ringOn;
    ringMat.uniforms.uTime.value = t;

    // voice field
    fieldMat.uniforms.uTime.value = reduced ? 0 : t;
    fieldMat.uniforms.uAmp.value += (S.amp - fieldMat.uniforms.uAmp.value) * (1 - Math.pow(.01, dt));
    fieldMat.uniforms.uMouse.value.copy(mouseS);

    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(frame);

  return { S, setScreen, setRing, resize, renderer };
}

// the logo for the back of the phone, drawn on a canvas (same geometry as app/icon.svg)
function logoTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.scale(512 / 76, 512 / 76); g.translate(-16, -16);
  g.fillStyle = '#1F2A6B'; roundRect(g, 16, 16, 76, 76, 18); g.fill();
  g.translate(-1.75, -1.2);
  g.fillStyle = '#F2B705';
  g.fill(new Path2D('M44,31h20a15,15 0 0 1 15,15v8a15,15 0 0 1 -15,15h-12.5c-4.5,4.6 -11,8.6 -19.5,10c2.6,-3 4.3,-6.4 5,-10.4a15,15 0 0 1 -8,-14.6v-8a15,15 0 0 1 15,-15z'));
  g.fillStyle = '#1F2A6B';
  for (const [x, y, h] of [[35.1, 48.5, 3], [43.3, 44.5, 11], [51.5, 40.5, 19], [59.7, 45, 10], [67.9, 48.5, 3]]) { roundRect(g, x, y - 2.5, 5, h + 5, 2.5); g.fill(); }
  return new THREE.CanvasTexture(c);
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
