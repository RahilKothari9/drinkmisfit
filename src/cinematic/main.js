// Drink Misfit · CINEMATIC variant
// One hero can lives in a fixed full-screen view and is choreographed by scroll.
// Scroll position -> keyframe track -> can transform + backdrop CSS vars, evaluated every
// frame in the Stage loop so 3D and DOM stay perfectly in sync.
import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import * as THREE from 'three';
import { FLAVOURS, ABOUT, CONTACT, BRAND, formatPrice, flavourById } from '../shared/content.js';
import { logoSVG } from '../shared/logo.js';
import { cart } from '../shared/cart.js';
import { mountCartUI, mountVariantSwitcher } from '../shared/ui.js';
import { Stage, prefersReducedMotion } from '../shared/stage.js';

gsap.registerPlugin(ScrollTrigger, SplitText);

const BASE = '../';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const reduced = prefersReducedMotion();
const stackedMQ = window.matchMedia('(max-width: 768px), (prefers-reduced-motion: reduce)');
let stacked = stackedMQ.matches;
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const E = {
  io: gsap.parseEase('power2.inOut'),
  sine: gsap.parseEase('sine.inOut'),
  lin: (t) => t,
};
const docTop = (el) => el.getBoundingClientRect().top + window.scrollY;

// ---------------------------------------------------------------- logos + copy
$$('[data-logo]').forEach((el) => {
  const kind = el.dataset.logo;
  el.innerHTML = logoSVG({ strokeWidth: kind === 'intro' ? 2.4 : 1.6 });
  el.querySelectorAll('path').forEach((p) => p.style.setProperty('--len', Math.ceil(p.getTotalLength()) + 1));
});

// "Real fruit. Zero sugar. Flavours that don't ask for permission."
$('[data-manifesto-sub]').textContent = ABOUT.body[1].split(/(?<=\.)\s+/).slice(0, 3).join(' ');
$('[data-about-title]').textContent = ABOUT.title;
$('[data-about-lead]').textContent = ABOUT.lead;
$('[data-about-body]').innerHTML = ABOUT.body.map((p) => `<p>${p}</p>`).join('');
$('[data-contact-title]').textContent = CONTACT.title;
$('[data-contact-lead]').textContent = CONTACT.lead;
$('[data-year]').textContent = new Date().getFullYear();
$$('[data-email-link]').forEach((a) => {
  a.href = `mailto:${BRAND.email}`;
  a.textContent = BRAND.email;
});

// ---------------------------------------------------------------- flavour panels
const N = FLAVOURS.length;
const pad = (n) => String(n).padStart(2, '0');
$('[data-track]').insertAdjacentHTML(
  'beforeend',
  FLAVOURS.map((f, i) => {
    const [first, ...rest] = f.name.split(' ');
    return `
  <article class="fl-panel" id="${f.id}" style="--accent:${f.accent};--accent-2:${f.accentDeep}" aria-label="${f.name}">
    <div class="fl-slot"><img class="fallback" src="${BASE}${f.image}" alt="${f.name} can" width="400" height="940" loading="lazy" /></div>
    <div class="fl-content">
      <p class="fl-num">${pad(i + 1)}<span> / ${pad(N)}</span></p>
      <h3 class="fl-name"><span>${first}</span> <em>${rest.join(' ')}</em></h3>
      <p class="fl-blurb">${f.blurb}</p>
      <p class="fl-desc">${f.description}</p>
      <dl class="fl-specs">${f.specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <ul class="fl-notes" aria-label="Tasting notes">${f.notes.map((n) => `<li>${n}</li>`).join('')}</ul>
      <div class="fl-buy">
        <p class="fl-price"><strong>${formatPrice(f.price)}</strong><span>per can</span></p>
        <div class="qty" role="group" aria-label="Quantity of ${f.name}">
          <button type="button" data-q="-1" aria-label="Decrease quantity">−</button>
          <output aria-live="polite">1</output>
          <button type="button" data-q="1" aria-label="Increase quantity">+</button>
        </div>
        <button type="button" class="btn btn--accent" data-add="${f.id}"><span>Add to cart</span></button>
      </div>
    </div>
  </article>`;
  }).join('')
);
$('[data-fl-index]').innerHTML = FLAVOURS.map(
  (f, i) => `<li style="--c:${f.accent}"><a href="#${f.id}"><span>${pad(i + 1)}</span>${f.name}<i aria-hidden="true">→</i></a></li>`
).join('');
$('[data-fl-dots]').innerHTML = `${FLAVOURS.map((f) => `<span style="--c:${f.accent}">${f.short}</span>`).join('<i><b></b></i>')}`;
const namesEl = $('[data-names]');
namesEl.innerHTML = `<div class="bd-names-strip">${FLAVOURS.map((f) => `<span style="--c:${f.accent}">${f.name}</span>`).join('')}</div>`;
const namesStrip = $('.bd-names-strip');
const track = $('[data-track]');
const panels = $$('.fl-panel', track);
const panelContents = panels.map((p) => $('.fl-content', p));

// ---------------------------------------------------------------- smooth scroll
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  if (!root.classList.contains('intro-on')) gsap.ticker.lagSmoothing(0);
}
const scrollToY = (y, { immediate = false, duration = 1.6 } = {}) => {
  if (lenis) lenis.scrollTo(y, { immediate, duration, force: true });
  else window.scrollTo({ top: y, behavior: immediate || reduced ? 'auto' : 'smooth' });
};

// ---------------------------------------------------------------- 3D stage
// (created after the GSAP ticker so Lenis updates the scroll before we read it each frame)
const stage = new Stage({ zIndex: 1 });
let view = null;
if (stage.ok) {
  root.classList.add('webgl');
  view = stage.addView($('.can-stage'), { flavour: 'lemon', fixed: true, autoCamera: false, drag: false, droplets: true, rig: { idleSpeed: 0 } });
  view.rig.rotation.order = 'ZXY'; // spin around the can's own axis, then lean
  view.rig.tiltAmt = 0.7;
  window.addEventListener(
    'pointermove',
    (e) => e.pointerType !== 'touch' && view.rig.pointer.set((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1)),
    { passive: true }
  );
} else {
  root.classList.add('no-webgl');
}

// ---------------------------------------------------------------- keyframe track
const DEF = { x: 0, y: 0, s: 1, rx: 0, rz: 0, spin: 0, zoom: 1, camY: 0, idle: 0, mix: 0, hero: 0, names: 0 };
const KEYS = Object.keys(DEF);
const HOLD = { a: 0.07, b: 0.35, c: 0.55, d: 0.86 }; // desktop track: intro | -> lemon | hold | -> guava | hold
const FOV_TAN = Math.tan(THREE.MathUtils.degToRad(13));
let FIT = 0.78;
let frames = [];
const R = {};

function snapshotAnchor(el, fill = 0.9) {
  const r = el.getBoundingClientRect();
  const W = innerWidth;
  const H = innerHeight;
  const canPx = 0.8706 * FIT * H;
  return {
    x: ((r.left + r.width / 2) / W) * 2 - 1,
    docCy: r.top + window.scrollY + r.height / 2,
    s: (r.height * fill) / canPx,
  };
}
function resolve(f, sy, H) {
  if (!f.anchorBox) return f.v;
  const vpCy = f.anchorBox.docCy - sy;
  return { ...f.v, x: f.anchorBox.x, y: -((vpCy / H) * 2 - 1), s: f.anchorBox.s };
}
function evaluate(sy, H) {
  if (!frames.length) return DEF;
  if (sy <= frames[0].at) return resolve(frames[0], sy, H);
  for (let i = 0; i < frames.length - 1; i++) {
    const a = frames[i];
    const b = frames[i + 1];
    if (sy < b.at) {
      const t = b.ease(clamp((sy - a.at) / Math.max(1, b.at - a.at)));
      const A = resolve(a, sy, H);
      const B = resolve(b, sy, H);
      const o = {};
      for (const k of KEYS) o[k] = lerp(A[k], B[k], t);
      return o;
    }
  }
  return resolve(frames[frames.length - 1], sy, H);
}

function measure() {
  stacked = stackedMQ.matches;
  const vh = innerHeight;
  const narrow = innerWidth < 769;
  FIT = narrow ? 0.7 : 0.78;
  const man = $('#manifesto');
  const fl = $('#flavours');
  const cu = $('#detail');
  const ab = $('#about');
  Object.assign(R, {
    M0: docTop(man),
    M1: docTop(man) + man.offsetHeight - vh,
    F0: docTop(fl),
    F1: docTop(fl) + fl.offsetHeight - vh,
    C0: docTop(cu),
    C1: docTop(cu) + cu.offsetHeight - vh,
    A0: docTop(ab) - vh * 0.1,
  });
  const K = [];
  let cur = { ...DEF };
  const key = (at, v = {}, { ease = E.io, anchor = null, fill } = {}) => {
    cur = { ...cur, ...v };
    const prev = K[K.length - 1];
    const anchorBox = anchor ? snapshotAnchor(anchor, fill) : null;
    K.push({ at: Math.max(at, prev ? prev.at : 0), v: { ...cur }, ease, anchorBox });
  };
  const zk = narrow ? 1.35 : 1; // close-up zoom is gentler on portrait screens

  key(0, { x: 0, y: narrow ? 0.02 : 0.0, s: narrow ? 1.05 : 0.9, idle: 1, hero: 1 });
  key(R.M0, narrow ? { x: 0.42, y: -0.42, s: 0.62, rz: -0.22, rx: 0.06, spin: -0.7, idle: 0, hero: 0 } : { x: 0.5, y: 0, s: 0.92, rz: -0.2, rx: 0.06, spin: -0.7, idle: 0, hero: 0 });
  key(R.M1, narrow ? { y: -0.38, rz: -0.12, spin: -1.6 } : { x: 0.48, y: 0.02, s: 0.94, rz: -0.1, spin: -1.6 }, { ease: E.lin });

  if (!stacked) {
    const P = (p) => R.F0 + (R.F1 - R.F0) * p;
    key(R.F0, { x: -0.5, y: -0.02, s: 0.9, rz: 0, rx: 0, spin: -TAU, names: 1 });
    key(P(HOLD.a), {});
    key(P(HOLD.b), { s: 0.98, spin: -TAU });
    key(P(HOLD.c), {});
    key(P(HOLD.d), { spin: 0, mix: 1 }); // one full turn; label swaps when the back faces us
    key(R.F1, {});
  } else {
    const L = $('#lemon .fl-slot');
    const G = $('#guava .fl-slot');
    const centred = (el) => docTop(el) + el.offsetHeight / 2 - vh / 2;
    const aL = centred(L);
    const aG = centred(G);
    key(aL, { rz: 0, rx: 0, spin: -TAU, mix: 0 }, { anchor: L, fill: 0.92 });
    key(aL + vh * 0.15, {}, { anchor: L, fill: 0.92, ease: E.lin });
    key(aG, { spin: 0, mix: 1 }, { anchor: G, fill: 0.92 });
    key(aG + vh * 0.15, {}, { anchor: G, fill: 0.92, ease: E.lin });
  }

  const Q = (q) => R.C0 + (R.C1 - R.C0) * q;
  key(R.C0, { x: 0, y: 0, s: 1, rz: 0, rx: 0, spin: 0, zoom: 1, camY: 0, names: 0, mix: 1 });
  key(Q(0.24), { zoom: 0.46 * zk, camY: 0.9, spin: -0.55 });
  key(Q(0.68), { zoom: 0.42 * zk, camY: -0.9, spin: 0.45 }, { ease: E.sine });
  key(Q(0.86), { zoom: 0.5 * zk, camY: 5.6, rx: 0.5, spin: 0.15 });
  key(R.C1, { zoom: 0.54 * zk, camY: 5.9, rx: 0.55, spin: 0 }, { ease: E.lin });
  // settle into the About slot: a full turn back to Classic Lemonade, idle spin resumes
  key(R.A0, { zoom: 1, camY: 0, rx: 0, rz: 0, spin: TAU, mix: 0, idle: 1 }, { anchor: $('.about-slot'), fill: 0.86 });
  frames = K;
}

// ---------------------------------------------------------------- per-frame update
const LEMON = [245, 217, 10];
const GUAVA = [255, 61, 127];
const accentColor = new THREE.Color();
const bdGlow = $('.bd-glow');
const bdHero = $('.bd-hero');
const progressEl = $('.progress');
const flDotsEl = $('[data-fl-dots]');
let lastAcc = '';
let lastHero = -1;
let lastNames = -1;
let lastProg = -1;
let lastGlow = '';
let maxScrollCached = 1;
const refreshMaxScroll = () => (maxScrollCached = Math.max(1, document.documentElement.scrollHeight - innerHeight));
const enter = { y: 0, s: 1, spin: 0 };
const kick = { a: 0 };
let idleA = 0;
let flavourNow = 'lemon';
let lastTrackU = -1;
let stripW = 0;

function trackU(sy) {
  const p = clamp((sy - R.F0) / Math.max(1, R.F1 - R.F0));
  if (p < HOLD.a) return 0;
  if (p < HOLD.b) return 0.5 * E.io((p - HOLD.a) / (HOLD.b - HOLD.a));
  if (p < HOLD.c) return 0.5;
  if (p < HOLD.d) return 0.5 + 0.5 * E.io((p - HOLD.c) / (HOLD.d - HOLD.c));
  return 1;
}

function update(dt = 0.016) {
  const sy = window.scrollY;
  const W = innerWidth;
  const H = innerHeight;
  const st = evaluate(sy, H);
  const bump = Math.sin(Math.PI * clamp(st.mix)); // physical wobble mid-swap

  // --- horizontal track (desktop)
  if (!stacked) {
    const u = trackU(sy);
    if (u !== lastTrackU) {
      lastTrackU = u;
      const span = N; // panels after the intro
      track.style.transform = `translate3d(${(-u * span * W).toFixed(1)}px,0,0)`;
      panelContents.forEach((c, i) => {
        const d = i - u * span;
        c.style.opacity = clamp(1 - Math.abs(d) * 1.9).toFixed(3);
        c.style.transform = `translate3d(${(d * W * 0.16).toFixed(1)}px,0,0)`;
      });
      if (!stripW) stripW = namesStrip.scrollWidth;
      namesStrip.style.transform = `translate3d(${lerp(W * 0.28, W * 0.96 - stripW, u).toFixed(1)}px,-50%,0)`;
      flDotsEl.style.setProperty('--u', u.toFixed(4));
    }
  }

  // --- accent colour (only write :root when RGB actually changes)
  const m = clamp(st.mix);
  const rgb = LEMON.map((c, i) => Math.round(lerp(c, GUAVA[i], m)));
  const accStr = `${rgb[0]} ${rgb[1]} ${rgb[2]}`;
  if (accStr !== lastAcc) {
    lastAcc = accStr;
    root.style.setProperty('--acc', accStr);
  }

  // --- GPU-composited backdrop & progress updates (zero layout, zero :root churn)
  const heroV = Math.round(st.hero * 1000) / 1000;
  if (heroV !== lastHero) {
    lastHero = heroV;
    bdHero.style.opacity = heroV;
    bdHero.style.transform = `translate3d(0,${((1 - heroV) * -22).toFixed(2)}vh,0) scale(${(0.92 + heroV * 0.08).toFixed(4)})`;
  }
  const namesV = Math.round(st.names * 1000) / 1000;
  if (namesV !== lastNames) {
    lastNames = namesV;
    namesEl.style.opacity = namesV;
  }
  const progV = Math.round(clamp(sy / maxScrollCached) * 1000) / 1000;
  if (progV !== lastProg) {
    lastProg = progV;
    progressEl.style.transform = `scaleX(${progV})`;
  }

  const y = st.y + enter.y + bump * 0.04;
  const s = st.s * enter.s * (1 - bump * 0.05);
  const zoomGlow = 1 / Math.max(0.6, st.zoom);
  const gx = (((st.x + 1) / 2) * W).toFixed(1);
  const gy = (((1 - y) / 2) * H).toFixed(1);
  const gs = (1.15 * s * Math.min(zoomGlow, 1.6)).toFixed(3);
  const glowT = `translate3d(${gx}px,${gy}px,0) translate(-50%,-50%) scale(${gs})`;
  if (glowT !== lastGlow) {
    lastGlow = glowT;
    bdGlow.style.transform = glowT;
  }

  if (!view) return;
  // --- can
  if (st.idle >= 0.999 && !reduced) idleA += dt * 0.42;
  const snap = Math.round(idleA / TAU) * TAU;
  const angle = snap + (idleA - snap) * st.idle + st.spin + enter.spin + kick.a;

  const want = st.mix < 0.5 ? 'lemon' : 'guava';
  if (want !== flavourNow) {
    flavourNow = want;
    view.can.setFlavour(want);
  }
  accentColor.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace);
  view.lights.setAccent(accentColor);

  const baseD = 17 / FIT / (2 * FOV_TAN);
  const halfH = baseD * FOV_TAN;
  const halfW = halfH * (W / H);
  const rig = view.rig;
  rig.position.set(st.x * halfW, y * halfH, 0);
  rig.scale.setScalar(s);
  rig.rotation.set(st.rx, angle, st.rz + bump * 0.14);
  const cam = view.camera;
  cam.position.set(0, st.camY, baseD * st.zoom);
  cam.lookAt(0, st.camY, 0);
  // skip drawing when the can is entirely off-screen
  view.enabled = Math.abs(y) - s * 0.8 < 1.1 && Math.abs(st.x) - s * 0.4 < 1.2;
}

if (stage.ok) stage.onFrame(update);
else gsap.ticker.add(() => update());

// ---------------------------------------------------------------- intro + hero entrance
const intro = $('.intro');
let heroDone = false;
function heroIn(fast) {
  if (heroDone) return;
  heroDone = true;
  root.classList.add('ready');
  if (reduced) return;
  enter.y = -1.3;
  // the can rises in once its label + shaders are ready (Stage hides it until then)
  (stage.ok ? stage.ready(4500) : Promise.resolve()).then(() =>
    gsap.fromTo(enter, { y: -1.3, s: 0.86, spin: -2.6 }, { y: 0, s: 1, spin: 0, duration: fast ? 1.8 : 2.4, ease: 'expo.out' })
  );
  gsap.from('.bd-word span', { yPercent: 105, duration: 1.5, ease: 'expo.out', stagger: 0.12 });
  gsap.from('.nav, .hero-meta, .scroll-cue', { autoAlpha: 0, duration: 1.2, ease: 'power2.out', stagger: 0.06, delay: 0.5 });
}
function endIntro() {
  root.classList.remove('intro-on');
  intro.remove();
  gsap.ticker.lagSmoothing(0);
  lenis?.start();
}
if (root.classList.contains('intro-on')) {
  sessionStorage.setItem('misfit-intro', '1');
  lenis?.stop();
  enter.y = -1.3;
  const paths = $$('.intro-logo path');
  const tl = gsap.timeline({ onComplete: endIntro });
  let canReady = !stage.ok;
  tl.fromTo(paths, { strokeDashoffset: (i, el) => el.style.getPropertyValue('--len') }, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut', stagger: 0.14 })
    .to('.intro-logo', { '--glow': 1, duration: 0.4 }, '-=0.3')
    .call(() => !canReady && tl.pause()) // hold on the logo until the can is ready to be revealed
    .to('.intro-hint', { autoAlpha: 0, duration: 0.3 })
    .to('.intro-logo', { scale: 9, autoAlpha: 0, duration: 1.1, ease: 'expo.in' }, '+=0.1')
    .to(intro, { autoAlpha: 0, duration: 0.7, ease: 'power1.inOut' }, '-=0.45')
    .add(() => heroIn(false), '-=0.75');
  if (stage.ok)
    stage.ready(4500).then(() => {
      canReady = true;
      if (tl.paused() && intro.isConnected) tl.play();
    });
  const skip = () => {
    if (!intro.isConnected) return;
    tl.kill();
    gsap.to(intro, { autoAlpha: 0, duration: 0.4, onComplete: endIntro });
    heroIn(true);
  };
  intro.addEventListener('click', skip);
  window.addEventListener('keydown', skip, { once: true });
} else {
  intro.remove();
  heroIn(true);
}

// ---------------------------------------------------------------- scroll-driven DOM
let split;
function buildScrollFx() {
  // manifesto: words light up as you scroll
  split = new SplitText('[data-manifesto]', { type: 'words', wordsClass: 'mw' });
  split.words[split.words.length - 1]?.classList.add('mw--accent');
  if (!reduced) {
    gsap.fromTo(
      split.words,
      { opacity: 0.1, yPercent: 30 },
      {
        opacity: 1, yPercent: 0, stagger: 0.14, ease: 'power1.out',
        scrollTrigger: { trigger: '#manifesto', start: 'top 55%', end: 'bottom bottom-=38%', scrub: true },
      }
    );
    gsap.fromTo('.manifesto-sub, .manifesto .chapter-tag', { opacity: 0, y: 30 }, {
      opacity: 1, y: 0, stagger: 0.1,
      scrollTrigger: { trigger: '#manifesto', start: 'top 20%', end: 'top top', scrub: true },
    });
  }
  // close-up: letterbox + callouts
  const tl = gsap.timeline({ scrollTrigger: { trigger: '#detail', start: 'top top', end: 'bottom bottom', scrub: true } });
  tl.fromTo('.letterbox', { scaleY: 0 }, { scaleY: 1, duration: 0.14, ease: 'power2.out' }, 0)
    .fromTo('.closeup-tag', { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.08 }, 0.1)
    .fromTo('.callout--1', { autoAlpha: 0, x: -50 }, { autoAlpha: 1, x: 0, duration: 0.08 }, 0.26)
    .fromTo('.callout--2', { autoAlpha: 0, x: 50 }, { autoAlpha: 1, x: 0, duration: 0.08 }, 0.37)
    .fromTo('.callout--3', { autoAlpha: 0, x: -50 }, { autoAlpha: 1, x: 0, duration: 0.08 }, 0.48)
    .to('.callout, .closeup-tag', { autoAlpha: 0, duration: 0.06 }, 0.7)
    .to('.letterbox', { scaleY: 0, duration: 0.12, ease: 'power2.in' }, 0.88)
    .set({}, {}, 1);

  // chapter HUD + active nav link
  const hudNum = $('[data-hud-num]');
  const hudName = $('[data-hud-name]');
  $$('[data-chapter]').forEach((sec) => {
    ScrollTrigger.create({
      trigger: sec, start: 'top center', end: 'bottom center',
      onToggle: (self) => {
        if (!self.isActive) return;
        hudNum.textContent = sec.dataset.chapter;
        hudName.textContent = sec.dataset.chapterName;
        $$('.nav-links a').forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${sec.id}`));
      },
    });
  });
}

// generic reveal
const io = new IntersectionObserver(
  (entries) => entries.forEach((en) => en.isIntersecting && (en.target.classList.add('in'), io.unobserve(en.target))),
  { threshold: 0.15 }
);
$$('.about-copy > *, .contact-head > *, .contact-form, .footer-mark, .fl-panel--stack-reveal').forEach((el) => {
  el.classList.add('rv');
  io.observe(el);
});

// ---------------------------------------------------------------- navigation
function targetY(hash) {
  const el = hash && hash.length > 1 ? document.getElementById(hash.slice(1)) : null;
  if (hash === '#home' || !el) return 0;
  const fIdx = FLAVOURS.findIndex((f) => `#${f.id}` === hash);
  if (fIdx >= 0) {
    if (!stacked) {
      const p = fIdx === 0 ? (HOLD.b + HOLD.c) / 2 : (HOLD.d + 1) / 2;
      return R.F0 + (R.F1 - R.F0) * p;
    }
    return docTop(el) - 40;
  }
  if (hash === '#manifesto') return R.M1 - innerHeight * 0.1;
  if (hash === '#flavours') return stacked ? docTop(el) : R.F0;
  if (hash === '#about') return R.A0 + innerHeight * 0.05;
  return docTop(el);
}
const menu = $('#menu');
const menuBtn = $('.nav-menu');
const setMenu = (open) => {
  menu.hidden = !open;
  root.classList.toggle('menu-open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  if (open) lenis?.stop();
  else lenis?.start();
};
menuBtn.addEventListener('click', () => setMenu(menu.hidden));
document.addEventListener('keydown', (e) => e.key === 'Escape' && !menu.hidden && (setMenu(false), menuBtn.focus()));
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const hash = a.getAttribute('href');
  e.preventDefault();
  if (!menu.hidden) setMenu(false);
  scrollToY(targetY(hash), { duration: 2 });
  history.replaceState(null, '', hash === '#home' ? location.pathname : hash);
});

// keyboard users tabbing into an off-screen flavour panel: bring that panel on stage
track.addEventListener('focusin', (e) => {
  if (stacked) return;
  $('.fl-sticky').scrollLeft = 0;
  const panel = e.target.closest('.fl-panel');
  const i = panels.indexOf(panel);
  const p = i <= 0 ? HOLD.a / 2 : i === 1 ? (HOLD.b + HOLD.c) / 2 : (HOLD.d + 1) / 2;
  const y = R.F0 + (R.F1 - R.F0) * p;
  if (Math.abs(window.scrollY - y) > 4) scrollToY(y, { immediate: reduced, duration: 0.9 });
});

// ---------------------------------------------------------------- cart
let toast = () => {};
track.addEventListener('click', (e) => {
  const q = e.target.closest('[data-q]');
  if (q) {
    const out = q.parentElement.querySelector('output');
    out.textContent = Math.max(1, Math.min(24, Number(out.textContent) + Number(q.dataset.q)));
  }
  const add = e.target.closest('[data-add]');
  if (add && !add.classList.contains('added')) {
    const out = add.closest('.fl-buy').querySelector('output');
    const n = Number(out.textContent);
    const f = flavourById(add.dataset.add);
    cart.add(f.id, n);
    toast(`${n} × ${f.name} added to cart`);
    add.classList.add('added');
    add.firstElementChild.textContent = 'Added ✓';
    $$('[data-cart-count]').forEach((el) => {
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    });
    if (!reduced) gsap.to(kick, { a: kick.a + TAU, duration: 1.4, ease: 'power3.out' });
    setTimeout(() => {
      add.classList.remove('added');
      add.firstElementChild.textContent = 'Add to cart';
      out.textContent = '1';
    }, 1700);
  }
});

// ---------------------------------------------------------------- contact form
$('[data-contact-form]').addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  let ok = true;
  $$('input, textarea', form).forEach((el) => {
    const bad = !el.value.trim() || (el.type === 'email' && !/^\S+@\S+\.\S+$/.test(el.value));
    el.classList.toggle('invalid', bad);
    el.setAttribute('aria-invalid', String(bad));
    ok &&= !bad;
  });
  if (!ok) return toast('Please fill in every field.');
  const d = Object.fromEntries(new FormData(form));
  location.href = `mailto:${BRAND.email}?subject=${encodeURIComponent('Hello from ' + d.name)}&body=${encodeURIComponent(d.message + '\n\n' + d.name + ' · ' + d.email)}`;
  form.outerHTML = `<p class="form-done" role="status">Thanks ${d.name.split(' ')[0]}! Your email app should open. We read everything.</p>`;
});

const ui = mountCartUI({ base: BASE });
toast = ui.toast;
mountVariantSwitcher('cinematic', BASE);

// ---------------------------------------------------------------- boot
ScrollTrigger.addEventListener('refresh', () => {
  stripW = 0;
  lastTrackU = -1;
  if (stacked) {
    track.style.transform = '';
    panelContents.forEach((c) => ((c.style.opacity = ''), (c.style.transform = '')));
  }
  measure();
  refreshMaxScroll();
});
measure();
refreshMaxScroll();
stackedMQ.addEventListener('change', () => ScrollTrigger.refresh());
document.fonts.ready.then(() => {
  buildScrollFx();
  ScrollTrigger.refresh();
  if (location.hash.length > 1) requestAnimationFrame(() => scrollToY(targetY(location.hash), { immediate: true }));
});
// re-measure once the first (slow) shader compile has happened and layout has settled
view?.can.ready?.then(() => setTimeout(() => ScrollTrigger.refresh(), 300));
window.addEventListener('load', () => ScrollTrigger.refresh());
