// Drink Misfit · CINEMATIC variant
// Single-loop architecture: Lenis -> sub-pixel scroll -> keyframe track -> DOM + Three.js
// all evaluated in the exact same frame so 3D, horizontal track, and copy stay locked together.
// On mobile (stacked layout), Flavour & About slots use dedicated inline 3D views so cans scroll
// naturally inside their slots and never collide with text!
import './style.css';
import gsap from 'gsap';
import Lenis from 'lenis';
import * as THREE from 'three';
import { FLAVOURS, ABOUT, CONTACT, BRAND, formatPrice, flavourById } from '../shared/content.js';
import { logoSVG } from '../shared/logo.js';
import { cart } from '../shared/cart.js';
import { mountCartUI, mountVariantSwitcher } from '../shared/ui.js';
import { Stage, prefersReducedMotion } from '../shared/stage.js';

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
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / Math.max(0.0001, b - a));
  return t * t * (3 - 2 * t);
};
const E = {
  sine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  lin: (t) => t,
};
const docTop = (el) => el.getBoundingClientRect().top + window.scrollY;

// ---------------------------------------------------------------- logos + copy
$$('[data-logo]').forEach((el) => {
  const kind = el.dataset.logo;
  el.innerHTML = logoSVG({ strokeWidth: kind === 'intro' ? 2.4 : 1.6 });
  el.querySelectorAll('path').forEach((p) => p.style.setProperty('--len', Math.ceil(p.getTotalLength()) + 1));
});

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

// ---------------------------------------------------------------- flavour panels (2 direct panels: Lemon -> Guava)
const N = FLAVOURS.length;
const pad = (n) => String(n).padStart(2, '0');
const track = $('[data-track]');
track.innerHTML = FLAVOURS.map((f, i) => {
  const [first, ...rest] = f.name.split(' ');
  return `
  <article class="fl-panel" id="${f.id}" style="--accent:${f.accent};--accent-2:${f.accentDeep}" aria-label="${f.name}">
    <div class="fl-slot" data-slot-can="${f.id}"><img class="fallback" src="${BASE}${f.image}" alt="${f.name} can" width="400" height="940" loading="lazy" draggable="false" /></div>
    <div class="fl-content">
      <p class="fl-num">${pad(i + 1)}<span> / ${pad(N)}</span></p>
      <h3 class="fl-name"><span>${first}</span> <em>${rest.join(' ')}</em></h3>
      <p class="fl-desc">${f.description}</p>
      <dl class="fl-specs">${f.specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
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
}).join('');

const flDotsEl = $('[data-fl-dots]');
flDotsEl.innerHTML = `${FLAVOURS.map(
  (f) => `<button type="button" data-jump="#${f.id}" style="--c:${f.accent}">${f.short}</button>`
).join('<i><b></b></i>')}`;

const namesEl = $('[data-names]');
namesEl.innerHTML = `<div class="bd-names-strip">${FLAVOURS.map((f) => `<span style="--c:${f.accent}">${f.name}</span>`).join('')}</div>`;
const namesStrip = $('.bd-names-strip');
const panels = $$('.fl-panel', track);
const panelContents = panels.map((p) => $('.fl-content', p));

// ---------------------------------------------------------------- smooth scroll (single rAF owner = Stage)
let lenis = null;
if (!reduced) {
  lenis = new Lenis({
    autoRaf: false,
    lerp: 0.11,
    wheelMultiplier: 1.0,
    smoothWheel: true,
    syncTouch: false,
    prevent: (node) => !!node.closest?.('.cart-drawer, .menu'),
  });
  new MutationObserver(() => {
    const open = root.classList.contains('cart-open') || root.classList.contains('menu-open') || root.classList.contains('intro-on');
    open ? lenis.stop() : lenis.start();
  }).observe(root, { attributes: true, attributeFilter: ['class'] });
}
const scrollToY = (y, { immediate = false, duration = 1.2 } = {}) => {
  if (lenis) {
    if (lenis.isStopped) lenis.start();
    lenis.scrollTo(y, { immediate, duration, force: true });
  } else {
    window.scrollTo({ top: y, behavior: immediate || reduced ? 'auto' : 'smooth' });
  }
};

// ---------------------------------------------------------------- 3D stage
const stage = new Stage({ zIndex: 1 });
let view = null;
const inlineViews = []; // active ONLY in stacked/mobile mode for .fl-slot & .about-slot
if (stage.ok) {
  root.classList.add('webgl');
  view = stage.addView($('.can-stage'), { flavour: 'lemon', fixed: true, autoCamera: false, drag: false, droplets: true, rig: { idleSpeed: 0 } });
  view.rig.rotation.order = 'ZXY';
  view.rig.tiltAmt = 0.65;
  window.addEventListener(
    'pointermove',
    (e) => e.pointerType !== 'touch' && view.rig.pointer.set((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1)),
    { passive: true }
  );
  // Dedicated inline views for mobile/stacked flavour & about slots (zero text collision!)
  $$('[data-slot-can]').forEach((el) => {
    const v = stage.addView(el, { flavour: el.dataset.slotCan, fit: 0.9, rig: { idleSpeed: 0.35 } });
    v.enabled = stacked;
    inlineViews.push(v);
  });
  const abSlot = $('.about-slot');
  if (abSlot) {
    const v = stage.addView(abSlot, { flavour: 'lemon', fit: 0.88, rig: { idleSpeed: 0.35 } });
    v.enabled = stacked;
    inlineViews.push(v);
  }
} else {
  root.classList.add('no-webgl');
}

// ---------------------------------------------------------------- keyframe track
const DEF = { x: 0, y: 0, s: 1, rx: 0, rz: 0, spin: 0, zoom: 1, camY: 0, idle: 0, mix: 0, hero: 0, names: 0, showHero: 1 };
const KEYS = Object.keys(DEF);
const FL_START = 0.16;
const FL_END = 0.84;
const FOV_TAN = Math.tan(THREE.MathUtils.degToRad(13));
let FIT = 0.78;
let frames = [];
const R = {};
let chapterEls = [];
let chapterTops = [];
let maxScrollCached = 1;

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
  inlineViews.forEach((v) => (v.enabled = stacked));
  const vh = innerHeight;
  const narrow = innerWidth < 769;
  FIT = narrow ? 0.66 : 0.78;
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
    A0: docTop(ab) - vh * 0.05,
  });
  maxScrollCached = Math.max(1, document.documentElement.scrollHeight - vh);
  chapterEls = $$('[data-chapter]');
  chapterTops = chapterEls.map((el) => docTop(el));

  const K = [];
  let cur = { ...DEF };
  const key = (at, v = {}, { ease = E.sine, anchor = null, fill } = {}) => {
    cur = { ...cur, ...v };
    const prev = K[K.length - 1];
    const anchorBox = anchor ? snapshotAnchor(anchor, fill) : null;
    K.push({ at: Math.max(at, prev ? prev.at : 0), v: { ...cur }, ease, anchorBox });
  };

  if (!stacked) {
    // ===== DESKTOP: one continuous choreographed hero can =====
    key(0, { x: 0, y: 0.02, s: 0.86, idle: 1, hero: 1, showHero: 1 });
    key(R.M0, { x: 0.46, y: 0, s: 0.88, rz: -0.15, rx: 0.05, spin: -0.6, idle: 0, hero: 0 });
    key(R.M1, { x: 0.45, y: 0.02, s: 0.9, rz: -0.08, spin: -1.3 }, { ease: E.lin });

    const P = (p) => R.F0 + (R.F1 - R.F0) * p;
    key(R.F0, { x: -0.48, y: -0.02, s: 0.9, rz: 0, rx: 0, spin: -TAU, names: 1, mix: 0 });
    key(P(FL_START), { spin: -TAU - 0.15 }, { ease: E.lin });
    key(P(FL_END), { spin: -0.15, mix: 1 }, { ease: E.sine });
    key(R.F1, { spin: 0, mix: 1 }, { ease: E.lin });

    // Close-up: gentler 0.56 macro zoom keeps 330 ML / ZERO SUGAR / REAL FRUIT 100% clear of can edges
    const Q = (q) => R.C0 + (R.C1 - R.C0) * q;
    key(R.C0, { x: 0, y: -0.02, s: 1, rz: 0, rx: 0, spin: 0, zoom: 1, camY: 0, names: 0, mix: 1 });
    key(Q(0.22), { zoom: 0.56, camY: 0.6, spin: -0.35 });
    key(Q(0.64), { zoom: 0.54, camY: -0.5, spin: 0.3 }, { ease: E.lin });
    key(Q(0.88), { zoom: 0.58, camY: 5.5, rx: 0.48, spin: 0.1 });
    key(R.C1, { zoom: 0.62, camY: 5.8, rx: 0.52, spin: 0 }, { ease: E.lin });

    key(R.A0, { zoom: 1, camY: 0, rx: 0, rz: 0, spin: TAU, mix: 0, idle: 1 }, { anchor: $('.about-slot'), fill: 0.86 });
  } else {
    // ===== MOBILE / STACKED: hero can drives Hero, Manifesto (bottom half), and Close-up (upper center);
    // inline 3D views own the Flavour & About slots so cans NEVER drift behind text! =====
    key(0, { x: 0, y: 0.02, s: 0.94, idle: 1, hero: 1, showHero: 1 });
    // Manifesto: can sits cleanly in the lower half below the headline + subtitle
    key(R.M0, { x: 0, y: -0.46, s: 0.54, rz: -0.08, rx: 0.04, spin: -0.6, idle: 0, hero: 0, showHero: 1 });
    key(R.M1, { x: 0, y: -0.44, s: 0.54, rz: -0.04, spin: -1.2, showHero: 1 }, { ease: E.lin });
    // Scroll upward 1:1 with Manifesto unpinning (2.0 NDC per 1.0 vh) before handing off to inline Lemon can
    key(R.M1 + vh * 0.85, { y: 1.26, showHero: 1 }, { ease: E.lin });
    key(R.M1 + vh * 0.92, { y: 1.4, showHero: 0 }, { ease: E.lin });
    // Stay hidden through Flavours (inline slot views handle Lemon & Guava), then enter Close-up 1:1 from below
    key(R.C0 - vh * 0.92, { x: 0, y: -1.48, s: 0.92, rz: 0, rx: 0, spin: -0.25, zoom: 0.84, camY: 0.3, mix: 1, showHero: 0 }, { ease: E.lin });
    key(R.C0 - vh * 0.85, { y: -1.35, showHero: 1 }, { ease: E.lin });
    // Close-up: locked inside sticky container (upper-middle above bottom callout pills)
    const Q = (q) => R.C0 + (R.C1 - R.C0) * q;
    key(R.C0, { y: 0.08, s: 0.92, zoom: 0.84, camY: 0.3, spin: -0.25, showHero: 1 }, { ease: E.lin });
    key(Q(0.55), { y: 0.08, s: 0.92, zoom: 0.8, camY: -0.25, spin: 0.25, showHero: 1 }, { ease: E.lin });
    key(Q(0.88), { y: 0.06, s: 0.92, zoom: 0.82, camY: 2.2, rx: 0.34, spin: 0.1, showHero: 1 });
    key(R.C1, { y: 0.06, s: 0.92, zoom: 0.82, camY: 2.4, rx: 0.36, spin: 0, showHero: 1 }, { ease: E.lin });
    // Scroll upward 1:1 with Close-up unpinning (2.0 * zoom = 1.64 NDC per 1.0 vh — zero black gap!)
    key(R.C1 + vh * 0.88, { y: 1.5, showHero: 1 }, { ease: E.lin });
    key(R.C1 + vh * 0.96, { y: 1.64, showHero: 0 }, { ease: E.lin });
  }
  frames = K;
}

// ---------------------------------------------------------------- per-frame synchronized DOM + 3D update
const LEMON = [245, 217, 10];
const GUAVA = [255, 61, 127];
const accentColor = new THREE.Color();

const bdGlow = $('.bd-glow');
const bdHero = $('.bd-hero');
const progressEl = $('.progress');
const manWords = $$('[data-manifesto] .mw');
const manSub = $('.manifesto-sub');
const manTag = $('.manifesto .chapter-tag');
const letterboxes = $$('.letterbox');
const closeupTag = $('.closeup-tag');
const callouts = $$('.callout');
const hudNum = $('[data-hud-num]');
const hudName = $('[data-hud-name]');
const navLinks = $$('.nav-links a');

let lastAcc = '';
let lastHero = -1;
let lastNames = -1;
let lastProg = -1;
let lastGlow = '';
let lastTrackU = -1;
let lastDotsOp = -1;
let lastChapter = -1;
let stripW = 0;

const enter = { y: 0, s: 1, spin: 0 };
const kick = { a: 0 };
let idleA = 0;
let flavourNow = 'lemon';

function trackU(sy) {
  const p = clamp((sy - R.F0) / Math.max(1, R.F1 - R.F0));
  if (p <= FL_START) return 0;
  if (p >= FL_END) return 1;
  return E.sine((p - FL_START) / (FL_END - FL_START));
}

function syncManifesto(sy, H) {
  if (reduced) return;
  const start = R.M0 - H * 0.55;
  const end = R.M0 + Math.max(1, R.M1 - R.M0) * 0.35;
  const p = clamp((sy - start) / Math.max(1, end - start));
  manWords.forEach((w, i) => {
    const t = smoothstep(i * 0.14, i * 0.14 + 0.5, p);
    w.style.opacity = (0.45 + 0.55 * t).toFixed(3);
    w.style.transform = `translate3d(0,${((1 - t) * 14).toFixed(1)}px,0)`;
  });
  const subT = smoothstep(0.2, 0.8, p);
  const subOp = (0.4 + 0.6 * subT).toFixed(3);
  const subTr = `translate3d(0,${((1 - subT) * 12).toFixed(1)}px,0)`;
  manSub.style.opacity = subOp;
  manSub.style.transform = subTr;
  manTag.style.opacity = subOp;
}

function syncCloseup(sy, H) {
  if (reduced) return;
  // Enter smoothly as #detail scrolls into view (immediately legible at q = 0),
  // hold at full brightness throughout the entire pinned section, fade softly as it unpins
  const enter = smoothstep(R.C0 - H * 0.38, R.C0 + H * 0.04, sy);
  const exit = 1 - smoothstep(R.C1 + H * 0.15, R.C1 + H * 0.52, sy);
  const lb = (enter * exit).toFixed(3);
  letterboxes.forEach((el) => (el.style.transform = `scaleY(${lb})`));

  closeupTag.style.opacity = (enter * exit).toFixed(3);

  const dirs = stacked ? [0, 0, 0] : [-20, 20, -20];
  callouts.forEach((el, i) => {
    const startY = R.C0 - H * (0.34 - i * 0.07);
    const t = smoothstep(startY, startY + H * 0.22, sy);
    el.style.opacity = (t * exit).toFixed(3);
    el.style.transform = stacked
      ? `translate3d(0,${((1 - t) * 10).toFixed(1)}px,0)`
      : `translate3d(${((1 - t) * dirs[i]).toFixed(1)}px,0,0)`;
  });
}

function syncChapter(sy, H) {
  const probe = sy + H * 0.45;
  let active = 0;
  for (let i = 0; i < chapterTops.length; i++) {
    if (probe >= chapterTops[i]) active = i;
  }
  if (active === lastChapter) return;
  lastChapter = active;
  const sec = chapterEls[active];
  if (!sec) return;
  hudNum.textContent = sec.dataset.chapter;
  hudName.textContent = sec.dataset.chapterName;
  navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${sec.id}`));
}

function update(dt = 0.016) {
  if (lenis) lenis.raf(performance.now());
  const sy = lenis ? lenis.animatedScroll : window.scrollY;
  const W = innerWidth;
  const H = innerHeight;
  const st = evaluate(sy, H);
  const bump = Math.sin(Math.PI * clamp(st.mix));

  syncManifesto(sy, H);
  syncCloseup(sy, H);
  syncChapter(sy, H);

  if (!stacked) {
    const u = trackU(sy);
    if (Math.abs(u - lastTrackU) > 0.0001) {
      lastTrackU = u;
      const span = N - 1;
      track.style.transform = `translate3d(${(-u * span * W).toFixed(1)}px,0,0)`;
      panelContents.forEach((c, i) => {
        const d = i - u * span;
        c.style.opacity = clamp(1 - Math.abs(d) * 1.15).toFixed(3);
        c.style.transform = `translate3d(${(d * W * 0.07).toFixed(1)}px,0,0)`;
      });
      if (!stripW) stripW = namesStrip.scrollWidth;
      namesStrip.style.transform = `translate3d(${lerp(W * 0.22, W * 0.9 - stripW, u).toFixed(1)}px,-50%,0)`;
      flDotsEl.style.setProperty('--u', u.toFixed(4));
    }
    // Keep flavour dots 100% crisp throughout #flavours, fading softly only after unpinning into #detail
    const dotsOp = Number((smoothstep(R.F0 - H * 0.2, R.F0, sy) * (1 - smoothstep(R.F1 + H * 0.08, R.F1 + H * 0.3, sy))).toFixed(3));
    if (dotsOp !== lastDotsOp) {
      lastDotsOp = dotsOp;
      flDotsEl.style.opacity = dotsOp;
      flDotsEl.style.pointerEvents = dotsOp > 0.1 ? '' : 'none';
    }
  }

  const m = clamp(st.mix);
  const rgb = LEMON.map((c, i) => Math.round(lerp(c, GUAVA[i], m)));
  const accStr = `${rgb[0]} ${rgb[1]} ${rgb[2]}`;
  if (accStr !== lastAcc) {
    lastAcc = accStr;
    root.style.setProperty('--acc', accStr);
  }

  const heroV = Math.round(st.hero * 1000) / 1000;
  if (heroV !== lastHero) {
    lastHero = heroV;
    bdHero.style.opacity = heroV;
    bdHero.style.transform = `translate3d(0,${((1 - heroV) * -18).toFixed(2)}vh,0) scale(${(0.93 + heroV * 0.07).toFixed(4)})`;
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

  const y = st.y + enter.y + bump * 0.03;
  const s = st.s * enter.s * (1 - bump * 0.04);
  const zoomGlow = 1 / Math.max(0.6, st.zoom);
  const gx = (((st.x + 1) / 2) * W).toFixed(1);
  const gy = (((1 - y) / 2) * H).toFixed(1);
  const gs = (1.1 * s * Math.min(zoomGlow, 1.5)).toFixed(3);
  const glowT = `translate3d(${gx}px,${gy}px,0) translate(-50%,-50%) scale(${gs})`;
  if (glowT !== lastGlow) {
    lastGlow = glowT;
    bdGlow.style.transform = glowT;
  }
  bdGlow.style.opacity = stacked && st.showHero < 0.1 ? '0.2' : '1';

  if (!view) return;
  if (st.idle >= 0.999 && !reduced) idleA += dt * 0.38;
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
  rig.rotation.set(st.rx, angle, st.rz + bump * 0.12);
  const cam = view.camera;
  cam.position.set(0, st.camY, baseD * st.zoom);
  cam.lookAt(0, st.camY, 0);
  view.enabled = st.showHero > 0.05 && Math.abs(y) - s * 0.8 < 1.1 && Math.abs(st.x) - s * 0.4 < 1.2;
}

if (stage.ok) {
  stage.onFrame(update);
} else {
  let prev = performance.now();
  const loop = (now) => {
    update(Math.min((now - prev) / 1000, 0.05));
    prev = now;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------- intro + hero entrance
const intro = $('.intro');
let heroDone = false;
function heroIn(fast) {
  if (heroDone) return;
  heroDone = true;
  root.classList.add('ready');
  if (reduced) return;
  enter.y = -1.2;
  (stage.ok ? stage.ready(4500) : Promise.resolve()).then(() =>
    gsap.fromTo(enter, { y: -1.2, s: 0.88, spin: -2.2 }, { y: 0, s: 1, spin: 0, duration: fast ? 1.5 : 2.0, ease: 'expo.out' })
  );
  gsap.from('.bd-word span', { yPercent: 105, duration: 1.3, ease: 'expo.out', stagger: 0.1 });
  gsap.from('.nav, .hero-meta, .scroll-cue', { autoAlpha: 0, duration: 1.0, ease: 'power2.out', stagger: 0.05, delay: 0.35 });
}
function endIntro() {
  root.classList.remove('intro-on');
  intro.remove();
  lenis?.start();
}
if (root.classList.contains('intro-on')) {
  sessionStorage.setItem('misfit-intro', '1');
  lenis?.stop();
  enter.y = -1.2;
  const paths = $$('.intro-logo path');
  const tl = gsap.timeline({ onComplete: endIntro });
  let canReady = !stage.ok;
  tl.fromTo(paths, { strokeDashoffset: (i, el) => el.style.getPropertyValue('--len') }, { strokeDashoffset: 0, duration: 1.4, ease: 'power2.inOut', stagger: 0.12 })
    .to('.intro-logo', { '--glow': 1, duration: 0.35 }, '-=0.25')
    .call(() => !canReady && tl.pause())
    .to('.intro-hint', { autoAlpha: 0, duration: 0.25 })
    .to('.intro-logo', { scale: 8, autoAlpha: 0, duration: 0.9, ease: 'expo.in' }, '+=0.08')
    .to(intro, { autoAlpha: 0, duration: 0.55, ease: 'power1.inOut' }, '-=0.4')
    .add(() => heroIn(false), '-=0.65');
  if (stage.ok)
    stage.ready(4500).then(() => {
      canReady = true;
      if (tl.paused() && intro.isConnected) tl.play();
    });
  const skip = () => {
    if (!intro.isConnected) return;
    tl.kill();
    gsap.to(intro, { autoAlpha: 0, duration: 0.35, onComplete: endIntro });
    heroIn(true);
  };
  intro.addEventListener('click', skip);
  window.addEventListener('keydown', skip, { once: true });
} else {
  intro.remove();
  heroIn(true);
}

// ---------------------------------------------------------------- fast reveal for About/Contact/Footer
const io = new IntersectionObserver(
  (entries) => entries.forEach((en) => en.isIntersecting && (en.target.classList.add('in'), io.unobserve(en.target))),
  { threshold: 0.01, rootMargin: '0px 0px 80px 0px' }
);
$$('.about-copy > *, .contact-head > *, .contact-form, .footer-mark').forEach((el) => {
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
      const p = fIdx === 0 ? FL_START * 0.5 : (FL_END + 1) / 2;
      return R.F0 + (R.F1 - R.F0) * p;
    }
    return docTop(el) - 70;
  }
  if (hash === '#manifesto') return R.M0 + (R.M1 - R.M0) * 0.45;
  if (hash === '#flavours') return stacked ? docTop(el) - 70 : R.F0 + (R.F1 - R.F0) * (FL_START * 0.5);
  if (hash === '#detail') return R.C0 + (R.C1 - R.C0) * 0.45;
  if (hash === '#about') return stacked ? docTop(el) : R.A0 + innerHeight * 0.04;
  return docTop(el) - 76;
}
const menu = $('#menu');
const menuBtn = $('.nav-menu');
const setMenu = (open) => {
  menu.hidden = !open;
  root.classList.toggle('menu-open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  if (lenis) open ? lenis.stop() : lenis.start();
};
menuBtn.addEventListener('click', () => setMenu(menu.hidden));
document.addEventListener('keydown', (e) => e.key === 'Escape' && !menu.hidden && (setMenu(false), menuBtn.focus()));
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"], [data-jump]');
  if (!a) return;
  const hash = a.dataset.jump || a.getAttribute('href');
  e.preventDefault();
  if (!menu.hidden) setMenu(false);
  scrollToY(targetY(hash), { duration: 1.2 });
  history.replaceState(null, '', hash === '#home' ? location.pathname : hash);
});

// keyboard users tabbing into an off-screen flavour panel: bring it on stage
track.addEventListener('focusin', (e) => {
  if (stacked) return;
  $('.fl-sticky').scrollLeft = 0;
  const panel = e.target.closest('.fl-panel');
  const i = panels.indexOf(panel);
  const p = i <= 0 ? FL_START * 0.5 : (FL_END + 1) / 2;
  const y = R.F0 + (R.F1 - R.F0) * p;
  if (Math.abs(window.scrollY - y) > 4) scrollToY(y, { immediate: reduced, duration: 0.7 });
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
    if (!reduced) {
      gsap.to(kick, { a: kick.a + TAU, duration: 1.2, ease: 'power3.out' });
      inlineViews.forEach((v) => v.can.flavour === f.id && v.rig.kick(14));
    }
    setTimeout(() => {
      add.classList.remove('added');
      add.firstElementChild.textContent = 'Add to cart';
      out.textContent = '1';
    }, 1600);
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

// ---------------------------------------------------------------- boot & resize
function refresh() {
  stripW = 0;
  lastTrackU = -1;
  lastDotsOp = -1;
  if (stacked) {
    track.style.transform = '';
    panelContents.forEach((c) => ((c.style.opacity = ''), (c.style.transform = '')));
  }
  measure();
  update(0);
}
refresh();
window.addEventListener('resize', refresh);
stackedMQ.addEventListener('change', refresh);
document.fonts.ready.then(() => {
  refresh();
  if (location.hash.length > 1) requestAnimationFrame(() => scrollToY(targetY(location.hash), { immediate: true }));
});
window.addEventListener('load', refresh);
